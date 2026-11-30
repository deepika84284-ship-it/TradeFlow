from typing import Literal, Optional
from pydantic import BaseModel

CustomerStatus = Literal["Active", "Pending", "Inactive"]
CustomerTier = Literal["enterprise", "standard", "at-risk"]


class CustomerBase(BaseModel):
    """Shared fields for a TradeFlow customer."""

    initials: str
    company: str
    contact: str
    email: str
    totalSpent: float = 0.0
    ordersCount: int = 0
    status: CustomerStatus = "Active"
    tier: CustomerTier = "standard"
    region: str


class CustomerCreate(CustomerBase):
    """Payload to create a customer."""

    pass


class CustomerUpdate(BaseModel):
    """Payload to update a customer."""

    initials: Optional[str] = None
    company: Optional[str] = None
    contact: Optional[str] = None
    email: Optional[str] = None
    totalSpent: Optional[float] = None
    ordersCount: Optional[int] = None
    status: Optional[CustomerStatus] = None
    tier: Optional[CustomerTier] = None
    region: Optional[str] = None
