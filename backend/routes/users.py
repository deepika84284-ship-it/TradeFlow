from fastapi import Depends
from auth_deps import require_roles
from models.user import UserCreate, UserUpdate
from routes import create_crud_router

router = create_crud_router(
    prefix="/users",
    tag="Users",
    collection_name="users",
    create_model=UserCreate,
    update_model=UserUpdate,
    dependencies=[Depends(require_roles("Admin"))],
)
