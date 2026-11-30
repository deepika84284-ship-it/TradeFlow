from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth_deps import get_current_user, require_roles
from database import db, parse_object_id

router = APIRouter(prefix="/inventory", tags=["Inventory"])

products_collection = db["products"]


class StockUpdate(BaseModel):
    """Schema for updating product stock quantity."""

    quantity: int


def _serialize_products(query: dict) -> list[dict]:
    products = []
    for product in products_collection.find(query):
        product["_id"] = str(product["_id"])
        product["id"] = product["_id"]
        products.append(product)
    return products


@router.get("/")
def get_inventory(current_user: dict = Depends(get_current_user)):
    """Return all inventory products."""
    return _serialize_products({})


@router.get("/low-stock")
def get_low_stock(current_user: dict = Depends(get_current_user)):
    """Return products with stock <= 5."""
    return _serialize_products({"stock": {"$lte": 5}})


@router.patch("/{product_id}/stock")
def update_stock(
    product_id: str,
    data: StockUpdate,
    current_user: dict = Depends(require_roles("Admin", "Manager", "Staff")),
):
    """Update stock quantity for a product without changing price or other details."""
    oid = parse_object_id(product_id)

    if data.quantity < 0:
        raise HTTPException(status_code=400, detail="Stock cannot be negative")

    # Determine status based on stock level if status is used
    existing = products_collection.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")

    max_stock = existing.get("maxStock") or max(data.quantity, 100)
    computed_status = (
        "out-of-stock"
        if data.quantity <= 0
        else "low-stock"
        if data.quantity / max_stock <= 0.2 or data.quantity <= 5
        else "in-stock"
    )

    result = products_collection.update_one(
        {"_id": oid},
        {"$set": {"stock": data.quantity, "status": computed_status}},
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")

    return {
        "message": "Stock updated successfully",
        "new_stock": data.quantity,
        "product_id": product_id,
        "status": computed_status,
    }
