from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user
from app.db.database import get_db
from app.db.models import Profile, ProfileOwnership, User
from app.schemas.profile import ProfileCreate, ProfileResponse

router = APIRouter()


@router.post("/profiles", response_model=ProfileResponse, status_code=201)
async def create_profile(
    data: ProfileCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileResponse:
    profile = Profile(**data.model_dump())
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    db.add(ProfileOwnership(profile_id=profile.id, user_id=current_user.id))
    await db.commit()
    return profile
