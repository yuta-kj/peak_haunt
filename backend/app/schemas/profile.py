from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


GenderType = Literal["male", "female", "other"]


class ProfileCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    gender: GenderType
    age: int = Field(..., ge=0, le=150)
    height: float = Field(..., ge=0, le=300)
    weight: float = Field(..., ge=0, le=500)


class ProfileResponse(ProfileCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ProfileUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    gender: GenderType | None = None
    age: int | None = Field(None, ge=0, le=150)
    height: float | None = Field(None, ge=0, le=300)
    weight: float | None = Field(None, ge=0, le=500)
