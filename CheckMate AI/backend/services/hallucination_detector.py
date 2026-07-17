"""
Hallucination Detector — Orchestrates LLM confidence scoring and RAG
verification to produce a final hallucination verdict.
"""
import time
from typing import Optional

from loguru import logger

from backend.core.config import settings
from backend.models.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    EvidenceItem,
    ClaimItem,
)
from backend.services.llm_service import get_llm_service
from backend.services.rag_service import get_rag_service


class HallucinationDetector:
    """
    Main orchestrator that combines:
    1. Confidence Scoring (entropy-based LLM sampling)
    2. RAG Verification (FAISS semantic retrieval)
    to produce a calibrated hallucination risk assessment.
    """

    async def analyze(
        self,
        request: AnalyzeRequest,
        analysis_id: str,
    ) -> dict:
        """
        Run the full hallucination detection pipeline.

        Pipeline:
        ┌─────────────────────────────────────────────────┐
        │  1. Extract factual claims from LLM response    │
        │  2. Compute confidence score (if enabled)        │
        │  3. Verify via RAG retrieval (if enabled)        │
        │  4. Compute final hallucination verdict           │
        │  5. Build explanation                            │
        └─────────────────────────────────────────────────┘
        """
        start_time = time.time()
        llm = get_llm_service()
        rag = get_rag_service()

        # ── Step 1: Extract claims ─────────────────────────────────────────────
        claims_raw: list[str] = []
        detected_claims: list[ClaimItem] = []

        try:
            claims_raw = await llm.extract_claims(request.llm_response)
            logger.info(f"Extracted {len(claims_raw)} claims from response")
        except Exception as exc:
            logger.warning(f"Claim extraction skipped: {exc}")

        # ── Step 2: Confidence Scoring ─────────────────────────────────────────
        confidence_score = 0.5
        entropy_score = 0.5
        sample_responses: list[str] = []
        confidence_label = "MEDIUM"

        if request.enable_confidence:
            try:
                confidence_score, entropy_score, sample_responses = (
                    await llm.compute_confidence_score(
                        request.user_query,
                        request.llm_response,
                    )
                )
                confidence_label = llm.label_confidence(confidence_score)
                logger.info(
                    f"Confidence: {confidence_score:.3f} ({confidence_label}) | "
                    f"Entropy: {entropy_score:.3f}"
                )
            except Exception as exc:
                logger.warning(f"Confidence scoring failed: {exc}")

        # ── Step 3: RAG Verification ───────────────────────────────────────────
        rag_verified: Optional[bool] = None
        rag_similarity_score: Optional[float] = None
        supporting_evidence: list[EvidenceItem] = []

        if request.enable_rag:
            try:
                rag_verified, rag_similarity_score, raw_evidence = (
                    await rag.verify_response(
                        request.user_query,
                        request.llm_response,
                    )
                )
                # Convert raw evidence to schema objects
                for ev in raw_evidence[:settings.RAG_TOP_K]:
                    supporting_evidence.append(
                        EvidenceItem(
                            document_id=ev["doc_id"],
                            document_title=ev.get("title", "Unknown"),
                            snippet=ev["chunk"][:500],
                            similarity_score=min(1.0, ev["similarity_score"]),
                            supports_response=ev["similarity_score"]
                            >= settings.RAG_SIMILARITY_THRESHOLD,
                        )
                    )
                logger.info(
                    f"RAG: verified={rag_verified} | "
                    f"avg_sim={rag_similarity_score:.3f} | "
                    f"evidence_count={len(supporting_evidence)}"
                )
            except Exception as exc:
                logger.warning(f"RAG verification failed: {exc}")

        # ── Step 4: Verify claims against evidence ─────────────────────────────
        if claims_raw and supporting_evidence:
            context_text = "\n\n".join(e.snippet for e in supporting_evidence[:3])
            for claim_text in claims_raw[:5]:  # verify top 5 claims
                try:
                    is_supported, explanation_text = await llm.verify_claim_with_context(
                        claim_text, context_text
                    )
                    detected_claims.append(
                        ClaimItem(
                            claim=claim_text,
                            is_verifiable=True,
                            verification_status="SUPPORTED" if is_supported else "CONTRADICTED",
                        )
                    )
                except Exception:
                    detected_claims.append(
                        ClaimItem(
                            claim=claim_text,
                            is_verifiable=False,
                            verification_status="UNVERIFIED",
                        )
                    )
        else:
            # No evidence to cross-reference
            for claim_text in claims_raw[:5]:
                detected_claims.append(
                    ClaimItem(
                        claim=claim_text,
                        is_verifiable=False,
                        verification_status="UNVERIFIED",
                    )
                )

        # ── Step 5: Compute final verdict ──────────────────────────────────────
        is_hallucination, hallucination_risk, explanation = self._compute_verdict(
            confidence_score=confidence_score,
            confidence_label=confidence_label,
            rag_verified=rag_verified,
            rag_similarity_score=rag_similarity_score,
            detected_claims=detected_claims,
            enable_rag=request.enable_rag,
        )

        processing_time_ms = int((time.time() - start_time) * 1000)
        logger.info(
            f"Analysis complete | id={analysis_id[:8]} | "
            f"hallucination={is_hallucination} | risk={hallucination_risk} | "
            f"time={processing_time_ms}ms"
        )

        return {
            "id": analysis_id,
            "user_query": request.user_query,
            "llm_response": request.llm_response,
            "context_provided": request.context,
            "confidence_score": confidence_score,
            "confidence_label": confidence_label,
            "entropy_score": entropy_score,
            "sample_responses": sample_responses,
            "rag_verified": rag_verified,
            "rag_similarity_score": rag_similarity_score,
            "supporting_evidence": [e.model_dump() for e in supporting_evidence],
            "is_hallucination": is_hallucination,
            "hallucination_risk": hallucination_risk,
            "explanation": explanation,
            "detected_claims": [c.model_dump() for c in detected_claims],
            "model_used": settings.OPENAI_MODEL,
            "processing_time_ms": processing_time_ms,
            "tags": request.tags,
        }

    def _compute_verdict(
        self,
        confidence_score: float,
        confidence_label: str,
        rag_verified: Optional[bool],
        rag_similarity_score: Optional[float],
        detected_claims: list[ClaimItem],
        enable_rag: bool,
    ) -> tuple[bool, str, str]:
        """
        Fuse confidence and RAG signals into a final hallucination verdict.

        Decision Matrix:
        ┌──────────────┬──────────────┬──────────────┐
        │  Confidence  │  RAG Signal  │    Verdict   │
        ├──────────────┼──────────────┼──────────────┤
        │  HIGH        │  Verified    │  LOW risk    │
        │  HIGH        │  Not found   │  MEDIUM risk │
        │  MEDIUM      │  Verified    │  MEDIUM risk │
        │  MEDIUM      │  Not found   │  HIGH risk   │
        │  LOW         │  Any         │  HIGH risk   │
        └──────────────┴──────────────┴──────────────┘
        """
        # Count contradicted claims
        contradicted = sum(
            1 for c in detected_claims if c.verification_status == "CONTRADICTED"
        )

        # Base risk from confidence
        if confidence_label == "HIGH":
            base_risk = "LOW"
        elif confidence_label == "MEDIUM":
            base_risk = "MEDIUM"
        else:
            base_risk = "HIGH"

        # Adjust based on RAG signal
        if enable_rag and rag_verified is not None:
            if not rag_verified and base_risk == "LOW":
                base_risk = "MEDIUM"
            elif not rag_verified and base_risk == "MEDIUM":
                base_risk = "HIGH"
        elif enable_rag and rag_verified is None:
            # No evidence found → escalate one level
            if base_risk == "LOW":
                base_risk = "MEDIUM"

        # Escalate for contradicted claims
        if contradicted >= 2 and base_risk != "HIGH":
            base_risk = "HIGH"

        is_hallucination = base_risk == "HIGH"

        # Generate human-readable explanation
        explanation = self._build_explanation(
            confidence_score=confidence_score,
            confidence_label=confidence_label,
            rag_verified=rag_verified,
            rag_similarity_score=rag_similarity_score,
            base_risk=base_risk,
            contradicted_count=contradicted,
            enable_rag=enable_rag,
        )

        return is_hallucination, base_risk, explanation

    @staticmethod
    def _build_explanation(
        confidence_score: float,
        confidence_label: str,
        rag_verified: Optional[bool],
        rag_similarity_score: Optional[float],
        base_risk: str,
        contradicted_count: int,
        enable_rag: bool,
    ) -> str:
        parts = [
            f"Confidence score is {confidence_score:.0%} ({confidence_label})."
        ]

        if enable_rag and rag_similarity_score is not None:
            sim_pct = f"{rag_similarity_score:.0%}"
            if rag_verified:
                parts.append(
                    f"Knowledge base verification succeeded with {sim_pct} similarity—"
                    "the response aligns with stored factual documents."
                )
            else:
                parts.append(
                    f"Knowledge base similarity is {sim_pct}, below the verification "
                    "threshold—limited supporting evidence was found."
                )
        elif enable_rag:
            parts.append("No relevant documents were found in the knowledge base.")

        if contradicted_count > 0:
            parts.append(
                f"{contradicted_count} claim(s) appear to be contradicted by retrieved evidence."
            )

        risk_map = {
            "LOW": "Overall hallucination risk is LOW—the response appears factual.",
            "MEDIUM": "Overall hallucination risk is MEDIUM—manual verification is recommended.",
            "HIGH": "Overall hallucination risk is HIGH—this response likely contains fabricated information.",
        }
        parts.append(risk_map[base_risk])

        return " ".join(parts)


# ── Module-level singleton ─────────────────────────────────────────────────────
_detector: Optional[HallucinationDetector] = None


def get_detector() -> HallucinationDetector:
    global _detector
    if _detector is None:
        _detector = HallucinationDetector()
    return _detector
