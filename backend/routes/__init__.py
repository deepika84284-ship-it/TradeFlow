from typing import Optional, Sequence, Type
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from database import get_collection, parse_object_id, serialize_doc


def create_crud_router(
    prefix: str,
    tag: str,
    collection_name: str,
    create_model: Type[BaseModel],
    update_model: Type[BaseModel],
    dependencies: Optional[Sequence] = None,
) -> APIRouter:
    """Build a standard MongoDB CRUD router for a resource."""
    router = APIRouter(
        prefix=prefix,
        tags=[tag],
        dependencies=list(dependencies) if dependencies else [],
    )
    collection = get_collection(collection_name)

    @router.get("/")
    def list_items():
        return [serialize_doc(doc) for doc in collection.find()]

    @router.get("/{item_id}")
    def get_item(item_id: str):
        doc = collection.find_one({"_id": parse_object_id(item_id)})
        if not doc:
            raise HTTPException(status_code=404, detail=f"{tag} not found")
        return serialize_doc(doc)

    @router.post("/", status_code=201)
    def create_item(payload: create_model):  # type: ignore[valid-type]
        result = collection.insert_one(payload.model_dump())
        created = collection.find_one({"_id": result.inserted_id})
        return serialize_doc(created)

    @router.put("/{item_id}")
    def update_item(item_id: str, payload: update_model):  # type: ignore[valid-type]
        updates = {k: v for k, v in payload.model_dump().items() if v is not None}
        if not updates:
            raise HTTPException(status_code=400, detail="No fields provided to update")
        oid = parse_object_id(item_id)
        result = collection.update_one({"_id": oid}, {"$set": updates})
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail=f"{tag} not found")
        return serialize_doc(collection.find_one({"_id": oid}))

    @router.delete("/{item_id}")
    def delete_item(item_id: str):
        result = collection.delete_one({"_id": parse_object_id(item_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail=f"{tag} not found")
        return {"deleted": True, "id": item_id}

    return router
