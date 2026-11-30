from datetime import datetime, timezone
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from auth_deps import get_current_user, require_roles
from database import db, parse_object_id

router = APIRouter(prefix="/orders", tags=["Orders"])

orders_collection = db["orders"]
products_collection = db["products"]
customers_collection = db["customers"]

ALLOWED_ORDER_STATUSES = [
    "Pending",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
]


class OrderItem(BaseModel):
    """Line item in an order creation request."""

    product_id: Optional[str] = None
    name: Optional[str] = None
    quantity: int = Field(default=1, gt=0)
    price: Optional[float] = None
    subtotal: Optional[float] = None


class OrderCreate(BaseModel):
    """Payload to create a new order."""

    customer_id: Optional[str] = None
    customer: Optional[str] = None
    customer_name: Optional[str] = None
    items: Optional[list[OrderItem]] = None
    itemsCount: Optional[int] = None
    amount: Optional[float] = None
    total_amount: Optional[float] = None
    destination: Optional[str] = "Rotterdam Hub, NL"
    carrier: Optional[str] = "Maersk Express"
    status: Optional[str] = "Processing"
    payment_status: Optional[str] = "Pending"
    paymentStatus: Optional[str] = None
    notes: Optional[str] = None


def _format_order(doc: dict) -> dict:
    """Format and normalize order document for response."""
    oid_str = str(doc.get("_id", ""))
    order_id = doc.get("order_number") or oid_str

    cust_name = (
        doc.get("customer_name")
        or doc.get("customer")
        or "Apex Logistics"
    )
    total = float(doc.get("total_amount") or doc.get("amount") or 0.0)
    status = doc.get("status") or "Processing"
    payment = (
        doc.get("paymentStatus")
        or doc.get("payment_status")
        or ("Paid" if status == "Delivered" else "Pending")
    )
    items = doc.get("items") or []
    items_count = doc.get("itemsCount") or sum(
        it.get("quantity", 1) for it in items
    ) or 1

    created_at = doc.get("created_at")
    if isinstance(created_at, datetime):
        date_str = created_at.strftime("%b %d, %Y")
    else:
        date_str = doc.get("date") or "Nov 30, 2026"

    return {
        "id": oid_str,
        "_id": oid_str,
        "order_number": order_id,
        "customer": cust_name,
        "customer_name": cust_name,
        "customer_id": doc.get("customer_id"),
        "amount": total,
        "total_amount": total,
        "status": status,
        "paymentStatus": payment,
        "payment_status": payment,
        "date": date_str,
        "relativeTime": doc.get("relativeTime") or "Just now",
        "itemsCount": items_count,
        "destination": doc.get("destination") or "Rotterdam Hub, NL",
        "carrier": doc.get("carrier") or "Maersk Express",
        "notes": doc.get("notes"),
        "items": items,
    }


@router.post("/", status_code=201)
def create_order(
    order: OrderCreate,
    current_user: dict = Depends(require_roles("Admin", "Manager", "Staff")),
):
    """Create an order with validation, stock adjustment, and customer linking."""
    customer_name = order.customer or order.customer_name
    customer_id = order.customer_id

    # Lookup customer if customer_id provided or by company name
    if customer_id and ObjectId.is_valid(customer_id):
        cust = customers_collection.find_one({"_id": ObjectId(customer_id)})
        if cust:
            customer_name = cust.get("company") or cust.get("name")
    elif customer_name:
        cust = customers_collection.find_one(
            {"$or": [{"company": customer_name}, {"name": customer_name}]}
        )
        if cust:
            customer_id = str(cust["_id"])

    if not customer_name:
        customer_name = "Apex Logistics"

    total_amount = float(order.amount or order.total_amount or 0.0)
    order_items = []

    # If items are provided, validate products & stock
    if order.items:
        computed_total = 0.0
        for item in order.items:
            item_prod_name = item.name or "TradeFlow Product"
            item_price = item.price or 100.0

            if item.product_id and ObjectId.is_valid(item.product_id):
                prod = products_collection.find_one({"_id": ObjectId(item.product_id)})
                if prod:
                    item_prod_name = prod.get("name", item_prod_name)
                    item_price = float(prod.get("price", item_price))
                    # Stock check
                    if prod.get("stock", 0) < item.quantity:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Insufficient stock for {prod.get('name')}",
                        )
                    # Deduct stock
                    products_collection.update_one(
                        {"_id": ObjectId(item.product_id)},
                        {"$inc": {"stock": -item.quantity}},
                    )

            subtotal = item.subtotal or (item_price * item.quantity)
            computed_total += subtotal
            order_items.append(
                {
                    "product_id": item.product_id,
                    "name": item_prod_name,
                    "quantity": item.quantity,
                    "price": item_price,
                    "subtotal": subtotal,
                }
            )
        if total_amount <= 0:
            total_amount = computed_total

    if total_amount <= 0:
        total_amount = 2450.0

    items_count = order.itemsCount or (
        sum(it["quantity"] for it in order_items) if order_items else 1
    )

    status = order.status or "Processing"
    payment = order.paymentStatus or order.payment_status or (
        "Refunded" if status == "Cancelled" else "Paid" if status == "Delivered" else "Pending"
    )

    new_order = {
        "customer_id": customer_id,
        "customer_name": customer_name,
        "customer": customer_name,
        "items": order_items,
        "itemsCount": items_count,
        "total_amount": total_amount,
        "amount": total_amount,
        "status": status,
        "payment_status": payment,
        "paymentStatus": payment,
        "destination": order.destination or "Rotterdam Hub, NL",
        "carrier": order.carrier or "Maersk Express",
        "notes": order.notes,
        "created_at": datetime.now(timezone.utc),
    }

    result = orders_collection.insert_one(new_order)
    new_order["_id"] = result.inserted_id

    return {
        "message": "Order created successfully",
        "order_id": str(result.inserted_id),
        "id": str(result.inserted_id),
        "total_amount": total_amount,
        "order": _format_order(new_order),
    }


@router.get("/")
def get_orders(current_user: dict = Depends(get_current_user)):
    """List all orders sorted by latest."""
    orders = []
    for doc in orders_collection.find().sort("created_at", -1):
        orders.append(_format_order(doc))
    return orders


@router.get("/{order_id}")
def get_order(
    order_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a single order by ID."""
    oid = parse_object_id(order_id)
    doc = orders_collection.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return _format_order(doc)


@router.patch("/{order_id}/status")
def update_order_status(
    order_id: str,
    status: str,
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """Update order status."""
    oid = parse_object_id(order_id)
    if status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid order status")

    update_fields = {"status": status}
    if status == "Delivered":
        update_fields["payment_status"] = "Paid"
        update_fields["paymentStatus"] = "Paid"
    elif status == "Cancelled":
        update_fields["payment_status"] = "Refunded"
        update_fields["paymentStatus"] = "Refunded"

    result = orders_collection.update_one(
        {"_id": oid},
        {"$set": update_fields},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "message": "Order status updated successfully",
        "order_id": order_id,
        "status": status,
    }
