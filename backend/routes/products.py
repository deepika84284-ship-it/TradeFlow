from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from auth_deps import get_current_user, require_roles
from database import db, parse_object_id, serialize_doc

router = APIRouter(prefix="/products", tags=["Products"])
products_collection = db["products"]


class Product(BaseModel):
    """Schema for creating a product."""

    name: str
    sku: str
    category: str
    price: float
    stock: int
    description: str = ""
    maxStock: Optional[int] = None
    status: Optional[str] = None
    warehouse: Optional[str] = None
    imageUrl: Optional[str] = None


class ProductUpdate(BaseModel):
    """Schema for updating a product."""

    name: Optional[str] = None
    sku: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    stock: Optional[int] = None
    description: Optional[str] = None
    maxStock: Optional[int] = None
    status: Optional[str] = None
    warehouse: Optional[str] = None
    imageUrl: Optional[str] = None


@router.post("/", status_code=201)
def add_product(
    product: Product,
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """Add a new product if SKU is unique."""
    existing = products_collection.find_one({"sku": product.sku})
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Product SKU already exists",
        )
    result = products_collection.insert_one(product.model_dump())
    created = products_collection.find_one({"_id": result.inserted_id})
    return serialize_doc(created)


@router.get("/")
def list_products(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
):
    """List products with optional search and category filter."""
    query: dict = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
            {"category": {"$regex": search, "$options": "i"}},
        ]
    if category and category.lower() != "all":
        query["category"] = category
    return [serialize_doc(doc) for doc in products_collection.find(query)]


@router.get("/{product_id}")
def get_product(
    product_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a single product by ID."""
    doc = products_collection.find_one({"_id": parse_object_id(product_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize_doc(doc)


@router.put("/{product_id}")
def update_product(
    product_id: str,
    product: ProductUpdate,
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """Update an existing product by ID."""
    updates = {k: v for k, v in product.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")
    oid = parse_object_id(product_id)
    if "sku" in updates:
        duplicate = products_collection.find_one(
            {"sku": updates["sku"], "_id": {"$ne": oid}}
        )
        if duplicate:
            raise HTTPException(status_code=400, detail="Product SKU already exists")
    result = products_collection.update_one({"_id": oid}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize_doc(products_collection.find_one({"_id": oid}))


@router.delete("/{product_id}")
def delete_product(
    product_id: str,
    current_user: dict = Depends(require_roles("Admin")),
):
    """Delete a product by ID."""
    result = products_collection.delete_one({"_id": parse_object_id(product_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"deleted": True, "id": product_id}
