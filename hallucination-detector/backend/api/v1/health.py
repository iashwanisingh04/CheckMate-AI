"""
/api/v1/health — System health check endpoint
"""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.config import settings
from backend.database.engine import get_db
from backend.models.schemas import HealthResponse
from backend.services.rag_service import get_rag_service

router = APIRouter(prefix="/health", tags=["Health"])


@router.get(
    "/",
    response_model=HealthResponse,
    summary="System health check",
)
async def health_check(db: AsyncSession = Depends(get_db)):
    # Check database
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"error: {exc}"

    # Check FAISS index
    rag = get_rag_service()
    index_size = rag.index_size()
    faiss_status = f"ok ({index_size} vectors)" if index_size >= 0 else "unavailable"

    # LLM provider
    if settings.USE_LOCAL_LLM:
        llm_provider = f"llama ({settings.LLAMA_MODEL_PATH})"
    elif settings.OPENAI_API_KEY:
        llm_provider = f"openai ({settings.OPENAI_MODEL})"
    else:
        llm_provider = "not configured"

    return HealthResponse(
        status="healthy" if db_status == "ok" else "degraded",
        version=settings.APP_VERSION,
        environment=settings.APP_ENV,
        database=db_status,
        faiss_index=faiss_status,
        llm_provider=llm_provider,
    )
