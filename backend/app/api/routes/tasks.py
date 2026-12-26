import csv
import io

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user
from app.db.database import get_db
from app.db.models import ProfileOwnership, TrainingLog, User
from app.schemas.training import (
    TrainingLogCreate,
    TrainingLogImportResponse,
    TrainingLogResponse,
    TrainingLogUpdate,
)
from app.config import get_embedding_provider

router = APIRouter()
CSV_MAX_BYTES = 2 * 1024 * 1024
CSV_MAX_ROWS = 1000
CSV_HEADERS = ["exercise", "sets", "reps", "weight_kg", "memo"]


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


async def generate_training_embedding(payload: TrainingLogCreate) -> list[float] | None:
    embed_text = (
        f"{payload.exercise} {payload.sets}セット {payload.reps}回 "
        f"{payload.weight_kg}kg {payload.memo or ''}"
    )
    try:
        embedding = await get_embedding_provider().embed(embed_text)
        return embedding or None
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"埋め込み生成エラー: {exc}") from exc


@router.post("/training-logs", response_model=TrainingLogResponse, status_code=201)
async def create_training_log(
    payload: TrainingLogCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TrainingLog:
    await ensure_profile_owned(payload.profile_id, db, current_user)

    log = TrainingLog(**payload.model_dump())
    log.embedding = await generate_training_embedding(payload)
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


@router.post(
    "/training-logs/import",
    response_model=TrainingLogImportResponse,
    status_code=201,
)
async def import_training_logs(
    profile_id: int = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    await ensure_profile_owned(profile_id, db, current_user)

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="CSVファイルを選択してください")

    contents = await file.read(CSV_MAX_BYTES + 1)
    if len(contents) > CSV_MAX_BYTES:
        raise HTTPException(status_code=422, detail="CSVファイルは2MB以下にしてください")

    try:
        text = contents.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=422,
            detail="CSVファイルはUTF-8で保存してください",
        ) from exc

    reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
    if reader.fieldnames is None:
        raise HTTPException(status_code=422, detail="CSVヘッダーがありません")
    reader.fieldnames = [name.strip() for name in reader.fieldnames]
    if len(reader.fieldnames) != len(CSV_HEADERS) or reader.fieldnames != CSV_HEADERS:
        raise HTTPException(
            status_code=422,
            detail=f"CSVヘッダーは {','.join(CSV_HEADERS)} の順で指定してください",
        )

    payloads: list[TrainingLogCreate] = []
    errors: list[str] = []
    try:
        for row_number, row in enumerate(reader, start=2):
            if len(payloads) + len(errors) >= CSV_MAX_ROWS:
                raise HTTPException(
                    status_code=422,
                    detail=f"CSVは{CSV_MAX_ROWS}行以内にしてください",
                )
            if None in row:
                errors.append(f"{row_number}行目: 列数がヘッダーと一致しません")
                continue
            values = {key: value for key, value in row.items()}
            if not any(str(value or "").strip() for value in values.values()):
                continue
            try:
                payloads.append(
                    TrainingLogCreate.model_validate(
                        {
                            "profile_id": profile_id,
                            "exercise": (values["exercise"] or "").strip(),
                            "sets": (values["sets"] or "").strip(),
                            "reps": (values["reps"] or "").strip(),
                            "weight_kg": (values["weight_kg"] or "").strip(),
                            "memo": (values["memo"] or "").strip() or None,
                        }
                    )
                )
            except ValidationError as exc:
                messages = ", ".join(error["msg"] for error in exc.errors())
                errors.append(f"{row_number}行目: {messages}")
    except csv.Error as exc:
        raise HTTPException(status_code=422, detail=f"CSVの解析に失敗しました: {exc}") from exc

    if errors:
        raise HTTPException(status_code=422, detail="、".join(errors))
    if not payloads:
        raise HTTPException(status_code=422, detail="インポートできる記録がありません")

    logs = [
        TrainingLog(**payload.model_dump(), embedding=await generate_training_embedding(payload))
        for payload in payloads
    ]
    db.add_all(logs)
    await db.commit()
    for log in logs:
        await db.refresh(log)
    return {"imported": len(logs), "logs": logs}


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
    payload = TrainingLogCreate(
        profile_id=log.profile_id,
        exercise=log.exercise,
        sets=log.sets,
        reps=log.reps,
        weight_kg=log.weight_kg,
        memo=log.memo,
    )
    log.embedding = await generate_training_embedding(payload)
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
