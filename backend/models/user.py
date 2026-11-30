from typing import Literal, Optional
from pydantic import BaseModel, Field

UserRole = Literal["Admin", "Manager", "Staff"]


class UserBase(BaseModel):
    """Shared fields for a TradeFlow user."""

    name: str
    email: str
    role: str = "Staff"
    active: bool = True
    full_name: Optional[str] = None
    phone_number: Optional[str] = ""
    company_name: Optional[str] = ""


class UserCreate(UserBase):
    """Payload to create a user."""

    pass


class UserUpdate(BaseModel):
    """Payload to update a user."""

    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    active: Optional[bool] = None
    full_name: Optional[str] = None
    phone_number: Optional[str] = None
    company_name: Optional[str] = None


class UserSyncRequest(BaseModel):
    """Payload sent by frontend after Firebase Authentication to sync profile in MongoDB."""

    full_name: Optional[str] = Field(default=None, max_length=120)
    email: Optional[str] = Field(default=None, max_length=160)
    phone_number: Optional[str] = Field(default=None, max_length=40)
    company_name: Optional[str] = Field(default=None, max_length=160)
    auth_provider: Optional[str] = Field(default=None, max_length=40)
    email_verified: Optional[bool] = None


class RoleUpdateRequest(BaseModel):
    """Payload for Admin role management."""

    role: UserRole
    active: Optional[bool] = None
