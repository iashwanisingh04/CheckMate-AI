"""
/api/v1/analyze — Hallucination analysis endpoint
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from loguru import logger
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database.engine import get_db
from backend.models.orm import AnalysisResult
from backend.models.schemas import AnalyzeRequest, AnalyzeResponse
from backend.services.hallucination_detector import get_detector

router = APIRouter(prefix="/analyze", tags=["Analysis"])


@router.post(
    "/",
    response_model=AnalyzeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Analyze an LLM response for hallucinations",
    description=(
        "Accepts a user query and the LLM-generated response. "
        "Returns a full hallucination risk assessment including confidence score, "
        "RAG verification evidence, detected claims, and a verdict explanation."
    ),
)
async def analyze_response(
    request: AnalyzeRequest,
    db: AsyncSession = Depends(get_db),
):
    """Run the full hallucination detection pipeline and persist the result."""
    analysis_id = str(uuid.uuid4())
    logger.info(f"New analysis request | id={analysis_id[:8]} | query='{request.user_query[:50]}'")

    detector = get_detector()
    try:
        result_data = await detector.analyze(request, analysis_id)
    except RuntimeError as exc:
        # OpenAI key not set, etc.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )
    except Exception as exc:
        logger.exception(f"Analysis pipeline failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Analysis failed. Check server logs for details.",
        )

    # Persist to database
    orm_obj = AnalysisResult(
        id=result_data["id"],
        user_query=result_data["user_query"],
        llm_response=result_data["llm_response"],
        context_provided=result_data.get("context_provided"),
        confidence_score=result_data["confidence_score"],
        confidence_label=result_data["confidence_label"],
        entropy_score=result_data.get("entropy_score"),
        sample_responses=result_data.get("sample_responses"),
        rag_verified=result_data.get("rag_verified"),
        rag_similarity_score=result_data.get("rag_similarity_score"),
        supporting_evidence=result_data.get("supporting_evidence"),
        is_hallucination=result_data["is_hallucination"],
        hallucination_risk=result_data["hallucination_risk"],
        explanation=result_data["explanation"],
        detected_claims=result_data.get("detected_claims"),
        model_used=result_data.get("model_used"),
        processing_time_ms=result_data.get("processing_time_ms"),
        tags=result_data.get("tags"),
    )
    db.add(orm_obj)
    await db.commit()
    await db.refresh(orm_obj)

    # Map evidence items back to schema
    from backend.models.schemas import EvidenceItem, ClaimItem
    evidence_items = [
        EvidenceItem(**e) for e in (result_data.get("supporting_evidence") or [])
    ]
    claim_items = [
        ClaimItem(**c) for c in (result_data.get("detected_claims") or [])
    ]

    return AnalyzeResponse(
        id=orm_obj.id,
        created_at=orm_obj.created_at,
        user_query=orm_obj.user_query,
        llm_response=orm_obj.llm_response,
        confidence_score=orm_obj.confidence_score,
        confidence_label=orm_obj.confidence_label,
        entropy_score=orm_obj.entropy_score,
        rag_verified=orm_obj.rag_verified,
        rag_similarity_score=orm_obj.rag_similarity_score,
        supporting_evidence=evidence_items,
        is_hallucination=orm_obj.is_hallucination,
        hallucination_risk=orm_obj.hallucination_risk,
        explanation=orm_obj.explanation,
        detected_claims=claim_items,
        model_used=orm_obj.model_used,
        processing_time_ms=orm_obj.processing_time_ms,
        tags=orm_obj.tags,
    )


@router.get(
    "/{analysis_id}",
    response_model=AnalyzeResponse,
    summary="Retrieve a specific analysis result",
)
async def get_analysis(
    analysis_id: str,
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from backend.models.schemas import EvidenceItem, ClaimItem

    result = await db.execute(
        select(AnalysisResult).where(AnalysisResult.id == analysis_id)
    )
    analysis = result.scalar_one_or_none()

    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found.",
        )

    evidence_items = [EvidenceItem(**e) for e in (analysis.supporting_evidence or [])]
    claim_items = [ClaimItem(**c) for c in (analysis.detected_claims or [])]

    return AnalyzeResponse(
        id=analysis.id,
        created_at=analysis.created_at,
        user_query=analysis.user_query,
        llm_response=analysis.llm_response,
        confidence_score=analysis.confidence_score,
        confidence_label=analysis.confidence_label,
        entropy_score=analysis.entropy_score,
        rag_verified=analysis.rag_verified,
        rag_similarity_score=analysis.rag_similarity_score,
        supporting_evidence=evidence_items,
        is_hallucination=analysis.is_hallucination,
        hallucination_risk=analysis.hallucination_risk,
        explanation=analysis.explanation,
        detected_claims=claim_items,
        model_used=analysis.model_used,
        processing_time_ms=analysis.processing_time_ms,
        tags=analysis.tags,
    )
