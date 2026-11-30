from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr

from auth_deps import get_current_user, require_roles
from database import db, parse_object_id

router = APIRouter(prefix="/customers", tags=["Customers"])

customers_collection = db["customers"]


class Customer(BaseModel):
    """Schema for customer management."""

    name: Optional[str] = None
    contact: Optional[str] = None
    email: EmailStr
    phone: Optional[str] = ""
    company: str
    address: Optional[str] = ""
    status: Optional[str] = "Active"
    tier: Optional[str] = "enterprise"
    region: Optional[str] = "North America"
    totalSpent: Optional[float] = 0.0
    ordersCount: Optional[int] = 0


@router.post("/", status_code=201)
def add_customer(
    customer: Customer,
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """Add a new customer if email is unique."""
    existing = customers_collection.find_one({"email": customer.email})
    if existing:
        raise HTTPException(status_code=400, detail="Customer already exists")

    payload = customer.model_dump()
    if not payload.get("name") and payload.get("contact"):
        payload["name"] = payload["contact"]
    if not payload.get("contact") and payload.get("name"):
        payload["contact"] = payload["name"]

    result = customers_collection.insert_one(payload)
    return {
        "message": "Customer added successfully",
        "customer_id": str(result.inserted_id),
        "id": str(result.inserted_id),
    }


@router.get("/")
def get_customers(current_user: dict = Depends(get_current_user)):
    """List all customers."""
    customers = []
    for doc in customers_collection.find():
        doc["_id"] = str(doc["_id"])
        doc["id"] = doc["_id"]
        if "name" in doc and "contact" not in doc:
            doc["contact"] = doc["name"]
        if "contact" in doc and "name" not in doc:
            doc["name"] = doc["contact"]
        customers.append(doc)
    return customers


@router.get("/{customer_id}")
def get_customer(
    customer_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a single customer by ID."""
    oid = parse_object_id(customer_id)
    doc = customers_collection.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Customer not found")
    doc["_id"] = str(doc["_id"])
    doc["id"] = doc["_id"]
    return doc


@router.put("/{customer_id}")
def update_customer(
    customer_id: str,
    customer: Customer,
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """Update an existing customer by ID."""
    oid = parse_object_id(customer_id)

    # Check for duplicate email among other customers
    existing = customers_collection.find_one(
        {"email": customer.email, "_id": {"$ne": oid}}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Customer already exists")

    payload = customer.model_dump()
    if not payload.get("name") and payload.get("contact"):
        payload["name"] = payload["contact"]
    if not payload.get("contact") and payload.get("name"):
        payload["contact"] = payload["name"]

    result = customers_collection.update_one(
        {"_id": oid},
        {"$set": payload},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")

    return {"message": "Customer updated successfully"}


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: str,
    current_user: dict = Depends(require_roles("Admin")),
):
    """Delete a customer by ID."""
    oid = parse_object_id(customer_id)
    result = customers_collection.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")

    return {"message": "Customer deleted successfully"}
