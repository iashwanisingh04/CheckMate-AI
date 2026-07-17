"""
Master API router — aggregates all v1 sub-routers.
"""
from fastapi import APIRouter

from backend.api.v1.analyze import router as analyze_router
from backend.api.v1.history import router as history_router
from backend.api.v1.knowledge_base import router as kb_router
from backend.api.v1.health import router as health_router

api_router = APIRouter()

api_router.include_router(health_router, prefix="/v1")
api_router.include_router(analyze_router, prefix="/v1")
api_router.include_router(history_router, prefix="/v1")
api_router.include_router(kb_router, prefix="/v1")
