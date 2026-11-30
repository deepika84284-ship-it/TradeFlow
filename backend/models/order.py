from typing import Literal, Optional
from pydantic import BaseModel

OrderStatus = Literal["Processing", "Shipped", "Delivered", "Cancelled"]
PaymentStatus = Literal["Paid", "Pending", "Refunded"]


class OrderBase(BaseModel):
    """Shared fields for a TradeFlow order."""

    customer: str
    amount: float
    status: OrderStatus = "Processing"
    paymentStatus: PaymentStatus = "Pending"
    date: str
    relativeTime: str = "Just now"
    itemsCount: int = 1
    destination: str
    carrier: str
    notes: Optional[str] = None


class OrderCreate(OrderBase):
    """Payload to create an order."""

    pass


class OrderUpdate(BaseModel):
    """Payload to update an order."""

    customer: Optional[str] = None
    amount: Optional[float] = None
    status: Optional[OrderStatus] = None
    paymentStatus: Optional[PaymentStatus] = None
    date: Optional[str] = None
    relativeTime: Optional[str] = None
    itemsCount: Optional[int] = None
    destination: Optional[str] = None
    carrier: Optional[str] = None
    notes: Optional[str] = None
