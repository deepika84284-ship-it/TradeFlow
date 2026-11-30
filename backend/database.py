import os
from bson import ObjectId
from dotenv import load_dotenv
from fastapi import HTTPException
from pymongo import MongoClient
from pymongo.collection import Collection

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL") or os.getenv("MONGODB_URI")
DATABASE_NAME = os.getenv("DATABASE_NAME", "tradeflow")

client = MongoClient(MONGODB_URL)
db = client[DATABASE_NAME]

try:
    client.admin.command("ping")
    print("MongoDB Connected Successfully!")
except Exception as e:
    print("MongoDB Connection Failed:", e)


def get_collection(name: str) -> Collection:
    """Return a MongoDB collection by name."""
    return db[name]


def serialize_doc(doc: dict) -> dict:
    """Convert a MongoDB document's ObjectId to a string `id` field."""
    if not doc:
        return doc
    result = dict(doc)
    result["id"] = str(result.pop("_id"))
    return result


def parse_object_id(item_id: str) -> ObjectId:
    """Parse a string into a BSON ObjectId or raise 400."""
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="Invalid ID format")
    return ObjectId(item_id)
