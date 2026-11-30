import json
import os
from datetime import datetime, timezone
from typing import Optional

import firebase_admin
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import _token_gen, auth, credentials

from database import db, serialize_doc

load_dotenv()

FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "tradeflow-6a1e5")
FIREBASE_SERVICE_ACCOUNT_PATH = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH") or os.getenv(
    "GOOGLE_APPLICATION_CREDENTIALS"
)
FIREBASE_CREDENTIALS_JSON = os.getenv("FIREBASE_CREDENTIALS_JSON")

VALID_ROLES = ("Admin", "Manager", "Staff")
ROLE_ALIASES = {
    "admin": "Admin",
    "manager": "Manager",
    "staff": "Staff",
    "operator": "Staff",
}

_bearer_scheme = HTTPBearer(auto_error=False)
_has_admin_credentials = False


def _init_firebase_admin() -> firebase_admin.App:
    """Initialize Firebase Admin SDK singleton without exposing private keys."""
    global _has_admin_credentials

    if firebase_admin._apps:
        return firebase_admin.get_app()

    if FIREBASE_CREDENTIALS_JSON:
        cred_info = json.loads(FIREBASE_CREDENTIALS_JSON)
        cred = credentials.Certificate(cred_info)
        _has_admin_credentials = True
        return firebase_admin.initialize_app(cred, options={"projectId": FIREBASE_PROJECT_ID})

    if FIREBASE_SERVICE_ACCOUNT_PATH and os.path.isfile(FIREBASE_SERVICE_ACCOUNT_PATH):
        cred = credentials.Certificate(FIREBASE_SERVICE_ACCOUNT_PATH)
        _has_admin_credentials = True
        return firebase_admin.initialize_app(cred, options={"projectId": FIREBASE_PROJECT_ID})

    # Public X.509 certificate verification mode (no private service account file required for JWT verification)
    _has_admin_credentials = False
    return firebase_admin.initialize_app(options={"projectId": FIREBASE_PROJECT_ID})


_firebase_app = _init_firebase_admin()
_token_verifier = _token_gen.TokenVerifier(_firebase_app)
users_collection = db["users"]


def normalize_role(raw_role: Optional[str]) -> str:
    """Normalize role values to Admin, Manager, or Staff."""
    if not raw_role:
        return "Staff"
    return ROLE_ALIASES.get(raw_role.strip().lower(), "Staff")


def build_role_permissions(role: str) -> dict:
    """Return UI and API capability flags for a role."""
    normalized = normalize_role(role)
    return {
        "can_view_workspace": normalized in ("Admin", "Manager", "Staff"),
        "can_create_orders": normalized in ("Admin", "Manager", "Staff"),
        "can_adjust_stock": normalized in ("Admin", "Manager", "Staff"),
        "can_manage_catalog": normalized in ("Admin", "Manager"),
        "can_manage_customers": normalized in ("Admin", "Manager"),
        "can_manage_invoices": normalized in ("Admin", "Manager"),
        "can_update_order_status": normalized in ("Admin", "Manager"),
        "can_view_team": normalized in ("Admin", "Manager"),
        "can_delete_records": normalized == "Admin",
        "can_manage_roles": normalized == "Admin",
    }


def verify_firebase_id_token(id_token: str) -> dict:
    """Verify a Firebase ID token using the Firebase Admin SDK."""
    if not id_token or not isinstance(id_token, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Firebase authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        if _has_admin_credentials:
            decoded = auth.verify_id_token(id_token, app=_firebase_app)
        else:
            decoded = _token_verifier.verify_id_token(id_token)
            if "uid" not in decoded and "sub" in decoded:
                decoded["uid"] = decoded["sub"]
        return decoded
    except auth.ExpiredIdTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except (
        auth.RevokedIdTokenError,
        auth.UserDisabledError,
        auth.InvalidIdTokenError,
        ValueError,
    ) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Firebase authentication token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Unable to verify Firebase authentication token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_firebase_claims(
    credentials_obj: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> dict:
    """FastAPI dependency extracting and verifying the Bearer Firebase ID token."""
    if not credentials_obj or credentials_obj.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer Firebase ID token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_firebase_id_token(credentials_obj.credentials)


def determine_initial_role() -> str:
    """Assign Admin to the first Firebase user in the database, else Staff."""
    existing_admin = users_collection.find_one({"role": "Admin", "firebase_uid": {"$exists": True}})
    return "Staff" if existing_admin else "Admin"


def get_current_user(claims: dict = Depends(get_firebase_claims)) -> dict:
    """Resolve authenticated user profile and role from MongoDB."""
    uid = claims.get("uid") or claims.get("sub")
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Firebase token payload: missing uid.",
        )

    doc = users_collection.find_one({"firebase_uid": uid})
    now = datetime.now(timezone.utc)

    if not doc:
        email = claims.get("email")
        phone = claims.get("phone_number")
        full_name = claims.get("name") or email or phone or "TradeFlow User"
        provider = claims.get("firebase", {}).get("sign_in_provider", "firebase")
        initial_role = determine_initial_role()

        new_doc = {
            "firebase_uid": uid,
            "full_name": full_name,
            "name": full_name,
            "email": email or "",
            "phone_number": phone or "",
            "company_name": "",
            "role": initial_role,
            "active": True,
            "email_verified": bool(claims.get("email_verified", False)),
            "auth_provider": provider,
            "created_at": now,
            "updated_at": now,
        }
        res = users_collection.insert_one(new_doc)
        doc = users_collection.find_one({"_id": res.inserted_id})

    if not doc.get("active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact an administrator.",
        )

    serialized = serialize_doc(doc)
    role = normalize_role(serialized.get("role"))
    serialized["role"] = role
    serialized["permissions"] = build_role_permissions(role)
    return serialized


def require_roles(*allowed_roles: str):
    """Dependency factory enforcing role-based access control."""

    def _role_dependency(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = normalize_role(current_user.get("role"))
        if user_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Permission denied. Required role: {', '.join(allowed_roles)}. "
                    f"Your role: {user_role}."
                ),
            )
        return current_user

    return _role_dependency
