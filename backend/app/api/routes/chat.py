from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_llm_provider
from app.db.database import get_db
from app.api.routes.auth import get_current_user
from app.db.models import ProfileOwnership, RecommendationHistory, TrainingLog, User
from app.providers.base import LLMProvider

router = APIRouter()


class RecommendRequest(BaseModel):
    profile_id: int


class RecommendResponse(BaseModel):
    recommendation: str
    history_id: int


class RecommendationHistoryResponse(BaseModel):
    id: int
    profile_id: int
    recommendation: str
    provider: str
    model: str
    created_at: datetime

    model_config = {"from_attributes": True}


@router.post("/recommend", response_model=RecommendResponse)
async def recommend(
    payload: RecommendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RecommendResponse:
    ownership = await db.execute(
        select(ProfileOwnership).where(
            ProfileOwnership.profile_id == payload.profile_id,
            ProfileOwnership.user_id == current_user.id,
        )
    )
    if ownership.scalar_one_or_none() is None:
        raise HTTPException(status_code=403, detail="このプロフィールへのアクセス権限がありません")

    result = await db.execute(
        select(TrainingLog)
        .where(TrainingLog.profile_id == payload.profile_id)
        .order_by(TrainingLog.logged_at.desc())
        .limit(5)
    )
    logs = list(result.scalars().all())

    if not logs:
        raise HTTPException(status_code=404, detail="トレーニング記録が見つかりません")

    log_text = "\n".join(
        f"- {log.exercise}: {log.sets}セット×{log.reps}回 {log.weight_kg}kg"
        + (f"（{log.memo}）" if log.memo else "")
        for log in logs
    )

    prompt = (
        "あなたは経験豊富な筋トレコーチです。\n"
        "以下は直近のトレーニング記録です：\n"
        f"{log_text}\n\n"
        "この記録をもとに、次回のトレーニングに向けた具体的なアドバイスを日本語で200字以内で提案してください。"
    )

    provider: LLMProvider = get_llm_provider()
    try:
        recommendation = await provider.generate(prompt)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"LLM接続エラー: {exc}") from exc

    history = RecommendationHistory(
        profile_id=payload.profile_id,
        prompt=prompt,
        recommendation=recommendation,
        provider="ollama",
        model=getattr(provider, "model", "unknown"),
    )
    db.add(history)
    await db.commit()
    await db.refresh(history)
    return RecommendResponse(
        recommendation=recommendation,
        history_id=history.id,
    )


@router.get("/recommendations/{profile_id}", response_model=list[RecommendationHistoryResponse])
async def get_recommendations(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[RecommendationHistory]:
    ownership = await db.execute(
        select(ProfileOwnership).where(
            ProfileOwnership.profile_id == profile_id,
            ProfileOwnership.user_id == current_user.id,
        )
    )
    if ownership.scalar_one_or_none() is None:
        raise HTTPException(status_code=403, detail="このプロフィールへのアクセス権限がありません")

    result = await db.execute(
        select(RecommendationHistory)
        .where(RecommendationHistory.profile_id == profile_id)
        .order_by(RecommendationHistory.created_at.desc())
        .limit(20)
    )
    return list(result.scalars().all())
