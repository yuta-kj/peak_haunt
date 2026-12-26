from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user
from app.db.database import get_db
from app.db.models import ProfileOwnership, TrainingLog, User
from app.schemas.training import (
    TrainingLogCreate,
    TrainingLogResponse,
    TrainingLogUpdate,
)
from app.config import get_embedding_provider

router = APIRouter()


async def ensure_profile_owned(
    profile_id: int,
    db: AsyncSession,
    current_user: User,
) -> None:
    ownership = await db.execute(
        select(ProfileOwnership).where(
            ProfileOwnership.profile_id == profile_id,
            ProfileOwnership.user_id == current_user.id,
        )
    )
    if ownership.scalar_one_or_none() is None:
        raise HTTPException(status_code=403, detail="このプロフィールへのアクセス権限がありません")


@router.post("/training-logs", response_model=TrainingLogResponse, status_code=201)
async def create_training_log(
    payload: TrainingLogCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TrainingLog:
    await ensure_profile_owned(payload.profile_id, db, current_user)

    log = TrainingLog(**payload.model_dump())
    embed_text = (
        f"{payload.exercise} {payload.sets}セット {payload.reps}回 "
        f"{payload.weight_kg}kg {payload.memo or ''}"
    )
    try:
        embedding = await get_embedding_provider().embed(embed_text)
        log.embedding = embedding or None
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"埋め込み生成エラー: {exc}") from exc
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


@router.get("/training-logs/{profile_id}", response_model=list[TrainingLogResponse])
async def get_training_logs(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[TrainingLog]:
    await ensure_profile_owned(profile_id, db, current_user)

    result = await db.execute(
        select(TrainingLog)
        .where(TrainingLog.profile_id == profile_id)
        .order_by(TrainingLog.logged_at.desc())
        .limit(20)
    )
    return list(result.scalars().all())


@router.put("/training-logs/{log_id}", response_model=TrainingLogResponse)
async def update_training_log(
    log_id: int,
    payload: TrainingLogUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TrainingLog:
    result = await db.execute(select(TrainingLog).where(TrainingLog.id == log_id))
    log = result.scalar_one_or_none()
    if log is None:
        raise HTTPException(status_code=404, detail="トレーニング記録が見つかりません")
    await ensure_profile_owned(log.profile_id, db, current_user)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(log, key, value)
    embed_text = (
        f"{log.exercise} {log.sets}セット {log.reps}回 "
        f"{log.weight_kg}kg {log.memo or ''}"
    )
    try:
        embedding = await get_embedding_provider().embed(embed_text)
        log.embedding = embedding or None
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"埋め込み生成エラー: {exc}") from exc
    await db.commit()
    await db.refresh(log)
    return log


@router.delete("/training-logs/{log_id}", status_code=204)
async def delete_training_log(
    log_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    result = await db.execute(select(TrainingLog).where(TrainingLog.id == log_id))
    log = result.scalar_one_or_none()
    if log is None:
        raise HTTPException(status_code=404, detail="トレーニング記録が見つかりません")
    await ensure_profile_owned(log.profile_id, db, current_user)
    await db.delete(log)
    await db.commit()
