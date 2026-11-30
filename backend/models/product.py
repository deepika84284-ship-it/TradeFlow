from typing import Literal, Optional
from pydantic import BaseModel

ProductStatus = Literal["in-stock", "low-stock", "out-of-stock"]


class ProductBase(BaseModel):
    """Shared fields for a TradeFlow product."""

    sku: str
    name: str
    category: str
    price: float
    stock: int
    maxStock: int
    status: ProductStatus = "in-stock"
    imageUrl: Optional[str] = None
    warehouse: str


class ProductCreate(ProductBase):
    """Payload to create a product."""

    pass


class ProductUpdate(BaseModel):
    """Payload to update a product."""

    sku: Optional[str] = None
    name: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    stock: Optional[int] = None
    maxStock: Optional[int] = None
    status: Optional[ProductStatus] = None
    imageUrl: Optional[str] = None
    warehouse: Optional[str] = None
