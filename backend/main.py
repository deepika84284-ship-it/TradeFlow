from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.products import router as products_router
from routes.customers import router as customers_router
from routes.inventory import router as inventory_router
from routes.orders import router as orders_router
from routes.invoices import router as invoices_router
from routes.users import router as users_router
from routes.auth import router as auth_router

app = FastAPI(
    title="TradeFlow API",
    description="Business Management Platform API",
    version="1.0.0",
)

# React Frontend Connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$|^https://[a-zA-Z0-9-]+\.(vercel|netlify)\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(products_router)
app.include_router(customers_router)
app.include_router(inventory_router)
app.include_router(orders_router)
app.include_router(invoices_router)
app.include_router(users_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to TradeFlow Backend!",
        "status": "Running",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "application": "TradeFlow",
    }
