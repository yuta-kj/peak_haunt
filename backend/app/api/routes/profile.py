from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user
from app.db.database import get_db
from app.db.models import Profile, ProfileOwnership, User
from app.schemas.profile import ProfileCreate, ProfileResponse, ProfileUpdate

router = APIRouter()


async def get_owned_profile(
    profile_id: int,
    db: AsyncSession,
    current_user: User,
) -> Profile:
    result = await db.execute(
        select(Profile)
        .join(ProfileOwnership, ProfileOwnership.profile_id == Profile.id)
        .where(
            Profile.id == profile_id,
            ProfileOwnership.user_id == current_user.id,
        )
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        raise HTTPException(status_code=404, detail="プロフィールが見つかりません")
    return profile


@router.post("/profiles", response_model=ProfileResponse, status_code=201)
async def create_profile(
    data: ProfileCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileResponse:
    profile = Profile(**data.model_dump())
    db.add(profile)
    await db.flush()
    db.add(ProfileOwnership(profile_id=profile.id, user_id=current_user.id))
    await db.commit()
    await db.refresh(profile)
    return profile


@router.get("/profiles", response_model=list[ProfileResponse])
async def list_profiles(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Profile]:
    result = await db.execute(
        select(Profile)
        .join(ProfileOwnership, ProfileOwnership.profile_id == Profile.id)
        .where(ProfileOwnership.user_id == current_user.id)
        .order_by(Profile.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/profiles/{profile_id}", response_model=ProfileResponse)
async def get_profile(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Profile:
    return await get_owned_profile(profile_id, db, current_user)


@router.put("/profiles/{profile_id}", response_model=ProfileResponse)
async def update_profile(
    profile_id: int,
    data: ProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Profile:
    profile = await get_owned_profile(profile_id, db, current_user)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(profile, key, value)
    await db.commit()
    await db.refresh(profile)
    return profile


@router.delete("/profiles/{profile_id}", status_code=204)
async def delete_profile(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    profile = await get_owned_profile(profile_id, db, current_user)
    await db.delete(profile)
    await db.commit()
