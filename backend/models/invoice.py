from typing import Literal, Optional
from pydantic import BaseModel

InvoiceStatus = Literal["Draft", "Issued", "Paid", "Overdue"]


class InvoiceBase(BaseModel):
    """Shared fields for a TradeFlow invoice."""

    invoiceNumber: str
    orderId: str
    customer: str
    amount: float
    status: InvoiceStatus = "Issued"
    issuedDate: str
    dueDate: str


class InvoiceCreate(InvoiceBase):
    """Payload to create an invoice."""

    pass


class InvoiceUpdate(BaseModel):
    """Payload to update an invoice."""

    invoiceNumber: Optional[str] = None
    orderId: Optional[str] = None
    customer: Optional[str] = None
    amount: Optional[float] = None
    status: Optional[InvoiceStatus] = None
    issuedDate: Optional[str] = None
    dueDate: Optional[str] = None
