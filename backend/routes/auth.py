from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status

from auth_deps import (
    build_role_permissions,
    determine_initial_role,
    get_current_user,
    get_firebase_claims,
    normalize_role,
    require_roles,
)
from database import db, parse_object_id, serialize_doc
from models.user import RoleUpdateRequest, UserSyncRequest

router = APIRouter(prefix="/auth", tags=["Authentication"])
users_collection = db["users"]


@router.post("/sync")
def sync_authenticated_user(
    payload: UserSyncRequest,
    claims: dict = Depends(get_firebase_claims),
):
    """
    Verify Firebase ID token and create/update the user's extended profile in MongoDB.
    Roles are assigned/preserved server-side to prevent client-side privilege escalation.
    """
    uid = claims.get("uid") or claims.get("sub")
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload: missing Firebase UID.",
        )

    now = datetime.now(timezone.utc)
    token_email = claims.get("email") or ""
    token_phone = claims.get("phone_number") or ""
    token_verified = bool(claims.get("email_verified", False))
    token_name = claims.get("name") or ""
    provider = (
        payload.auth_provider
        or claims.get("firebase", {}).get("sign_in_provider")
        or "firebase"
    )

    existing = users_collection.find_one({"firebase_uid": uid})
    if existing:
        if not existing.get("active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account has been deactivated. Contact an administrator.",
            )

        updates: dict = {"updated_at": now}
        resolved_name = (
            (payload.full_name or "").strip()
            or existing.get("full_name")
            or token_name
        )
        if resolved_name:
            updates["full_name"] = resolved_name
            updates["name"] = resolved_name

        resolved_email = (
            token_email
            or (payload.email or "").strip()
            or existing.get("email")
        )
        if resolved_email is not None:
            updates["email"] = resolved_email

        resolved_phone = (
            token_phone
            or (payload.phone_number or "").strip()
            or existing.get("phone_number")
        )
        if resolved_phone is not None:
            updates["phone_number"] = resolved_phone

        if payload.company_name is not None and payload.company_name.strip():
            updates["company_name"] = payload.company_name.strip()

        updates["email_verified"] = token_verified or bool(
            existing.get("email_verified", False)
        )
        if provider:
            updates["auth_provider"] = provider

        role = normalize_role(existing.get("role"))
        updates["role"] = role

        users_collection.update_one({"_id": existing["_id"]}, {"$set": updates})
        updated_doc = users_collection.find_one({"_id": existing["_id"]})
        serialized = serialize_doc(updated_doc)
        serialized["permissions"] = build_role_permissions(role)
        return serialized

    initial_role = determine_initial_role()
    resolved_name = (
        (payload.full_name or "").strip()
        or token_name
        or token_email
        or token_phone
        or "TradeFlow User"
    )
    new_user = {
        "firebase_uid": uid,
        "full_name": resolved_name,
        "name": resolved_name,
        "email": token_email or (payload.email or "").strip(),
        "phone_number": token_phone or (payload.phone_number or "").strip(),
        "company_name": (payload.company_name or "").strip(),
        "role": initial_role,
        "active": True,
        "email_verified": token_verified,
        "auth_provider": provider,
        "created_at": now,
        "updated_at": now,
    }
    res = users_collection.insert_one(new_user)
    created_doc = users_collection.find_one({"_id": res.inserted_id})
    serialized = serialize_doc(created_doc)
    serialized["permissions"] = build_role_permissions(initial_role)
    return serialized


@router.get("/me")
def get_my_profile(current_user: dict = Depends(get_current_user)):
    """Return the authenticated user's verified MongoDB profile and permissions."""
    return current_user


@router.get("/users")
def list_team_users(
    current_user: dict = Depends(require_roles("Admin", "Manager")),
):
    """List workspace users (Admin and Manager only)."""
    users = []
    for doc in users_collection.find().sort("created_at", -1):
        item = serialize_doc(doc)
        item["role"] = normalize_role(item.get("role"))
        item["permissions"] = build_role_permissions(item["role"])
        users.append(item)
    return users


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: str,
    payload: RoleUpdateRequest,
    current_user: dict = Depends(require_roles("Admin")),
):
    """Update a user's role or active status (Admin only)."""
    oid = parse_object_id(user_id)
    target = users_collection.find_one({"_id": oid})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    if target.get("role") == "Admin" and payload.role != "Admin":
        admin_count = users_collection.count_documents(
            {"role": "Admin", "active": True}
        )
        if admin_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot demote the only remaining active Admin.",
            )

    updates: dict = {"role": payload.role, "updated_at": datetime.now(timezone.utc)}
    if payload.active is not None:
        if str(target["_id"]) == current_user["id"] and not payload.active:
            raise HTTPException(
                status_code=400,
                detail="You cannot deactivate your own active Admin account.",
            )
        updates["active"] = payload.active

    users_collection.update_one({"_id": oid}, {"$set": updates})
    updated = serialize_doc(users_collection.find_one({"_id": oid}))
    updated["permissions"] = build_role_permissions(updated["role"])
    return updated
