"""
Unit tests for the Hallucination Detector service.
"""
import pytest

from backend.services.hallucination_detector import HallucinationDetector
from backend.services.llm_service import LLMService


class TestLLMService:
    def test_lexical_similarity_identical(self):
        svc = LLMService()
        assert svc._lexical_similarity("hello world", "hello world") == 1.0

    def test_lexical_similarity_empty(self):
        svc = LLMService()
        assert svc._lexical_similarity("", "") == 1.0

    def test_lexical_similarity_partial(self):
        svc = LLMService()
        score = svc._lexical_similarity("the moon is large", "the moon is small")
        assert 0.0 < score < 1.0

    def test_label_confidence_high(self):
        assert LLMService.label_confidence(0.9) == "HIGH"

    def test_label_confidence_medium(self):
        assert LLMService.label_confidence(0.55) == "MEDIUM"

    def test_label_confidence_low(self):
        assert LLMService.label_confidence(0.2) == "LOW"


class TestHallucinationDetector:
    def setup_method(self):
        self.detector = HallucinationDetector()

    def test_verdict_high_confidence_rag_verified(self):
        is_hall, risk, explanation = self.detector._compute_verdict(
            confidence_score=0.85,
            confidence_label="HIGH",
            rag_verified=True,
            rag_similarity_score=0.82,
            detected_claims=[],
            enable_rag=True,
        )
        assert risk == "LOW"
        assert is_hall is False
        assert "LOW" in explanation

    def test_verdict_low_confidence_rag_failed(self):
        is_hall, risk, explanation = self.detector._compute_verdict(
            confidence_score=0.25,
            confidence_label="LOW",
            rag_verified=False,
            rag_similarity_score=0.3,
            detected_claims=[],
            enable_rag=True,
        )
        assert risk == "HIGH"
        assert is_hall is True

    def test_verdict_medium_no_rag(self):
        is_hall, risk, explanation = self.detector._compute_verdict(
            confidence_score=0.6,
            confidence_label="MEDIUM",
            rag_verified=None,
            rag_similarity_score=None,
            detected_claims=[],
            enable_rag=False,
        )
        assert risk == "MEDIUM"
        assert is_hall is False

    def test_contradicted_claims_escalate_risk(self):
        from backend.models.schemas import ClaimItem

        claims = [
            ClaimItem(claim="c1", is_verifiable=True, verification_status="CONTRADICTED"),
            ClaimItem(claim="c2", is_verifiable=True, verification_status="CONTRADICTED"),
        ]
        is_hall, risk, _ = self.detector._compute_verdict(
            confidence_score=0.8,
            confidence_label="HIGH",
            rag_verified=True,
            rag_similarity_score=0.75,
            detected_claims=claims,
            enable_rag=True,
        )
        assert risk == "HIGH"
        assert is_hall is True

    def test_explanation_contains_confidence(self):
        _, _, explanation = self.detector._build_explanation(
            confidence_score=0.75,
            confidence_label="HIGH",
            rag_verified=True,
            rag_similarity_score=0.8,
            base_risk="LOW",
            contradicted_count=0,
            enable_rag=True,
        )
        assert "75%" in explanation or "Confidence" in explanation
