"""
/api/v1/history — Query history and statistics endpoints
"""
import math

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database.engine import get_db
from backend.models.orm import AnalysisResult
from backend.models.schemas import (
    AnalysisListResponse,
    AnalysisSummary,
    StatsResponse,
    FeedbackCreate,
    FeedbackResponse,
)

router = APIRouter(prefix="/history", tags=["History"])


@router.get(
    "/",
    response_model=AnalysisListResponse,
    summary="List all past analysis results (paginated)",
)
async def list_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    risk: str | None = Query(None, description="Filter by risk: LOW | MEDIUM | HIGH"),
    db: AsyncSession = Depends(get_db),
):
    offset = (page - 1) * page_size
    query = select(AnalysisResult).order_by(desc(AnalysisResult.created_at))

    if risk:
        query = query.where(AnalysisResult.hallucination_risk == risk.upper())

    count_q = select(func.count()).select_from(AnalysisResult)
    if risk:
        count_q = count_q.where(AnalysisResult.hallucination_risk == risk.upper())

    total_result = await db.execute(count_q)
    total = total_result.scalar_one()

    result = await db.execute(query.offset(offset).limit(page_size))
    items = result.scalars().all()

    return AnalysisListResponse(
        items=[AnalysisSummary.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total > 0 else 1,
    )


@router.delete("/{analysis_id}", status_code=204, summary="Delete an analysis record")
async def delete_analysis(analysis_id: str, db: AsyncSession = Depends(get_db)):
    from fastapi import HTTPException, status

    result = await db.execute(
        select(AnalysisResult).where(AnalysisResult.id == analysis_id)
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    await db.delete(analysis)
    await db.commit()


@router.get(
    "/stats/summary",
    response_model=StatsResponse,
    summary="Aggregated statistics over all analyses",
)
async def get_stats(db: AsyncSession = Depends(get_db)):
    from backend.models.orm import KnowledgeDocument

    total_q = await db.execute(select(func.count()).select_from(AnalysisResult))
    total = total_q.scalar_one()

    hall_q = await db.execute(
        select(func.count()).select_from(AnalysisResult).where(
            AnalysisResult.is_hallucination == True  # noqa: E712
        )
    )
    hallucinations = hall_q.scalar_one()

    avg_conf_q = await db.execute(select(func.avg(AnalysisResult.confidence_score)))
    avg_conf = float(avg_conf_q.scalar_one() or 0.0)

    avg_time_q = await db.execute(select(func.avg(AnalysisResult.processing_time_ms)))
    avg_time = float(avg_time_q.scalar_one() or 0.0)

    kb_q = await db.execute(select(func.count()).select_from(KnowledgeDocument))
    kb_count = kb_q.scalar_one()

    # Risk distribution
    dist_q = await db.execute(
        select(AnalysisResult.hallucination_risk, func.count())
        .group_by(AnalysisResult.hallucination_risk)
    )
    risk_dist = {row[0]: row[1] for row in dist_q.all()}

    return StatsResponse(
        total_analyses=total,
        hallucinations_detected=hallucinations,
        hallucination_rate=hallucinations / total if total > 0 else 0.0,
        avg_confidence_score=round(avg_conf, 4),
        avg_processing_time_ms=round(avg_time, 1),
        knowledge_base_documents=kb_count,
        risk_distribution=risk_dist,
    )


@router.post(
    "/feedback",
    response_model=FeedbackResponse,
    status_code=201,
    summary="Submit feedback on an analysis result",
)
async def submit_feedback(
    feedback: FeedbackCreate,
    db: AsyncSession = Depends(get_db),
):
    from backend.models.orm import QueryFeedback
    from fastapi import HTTPException, status as http_status

    # Verify analysis exists
    result = await db.execute(
        select(AnalysisResult).where(AnalysisResult.id == feedback.analysis_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Analysis not found.",
        )

    fb = QueryFeedback(
        analysis_id=feedback.analysis_id,
        is_correct=feedback.is_correct,
        user_comment=feedback.user_comment,
    )
    db.add(fb)
    await db.commit()
    await db.refresh(fb)
    return FeedbackResponse.model_validate(fb)
