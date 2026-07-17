"""
LLM Service — Wraps OpenAI (and optionally Llama) for inference and
confidence scoring via entropy-based uncertainty estimation.
"""
import asyncio
import math
from typing import Optional

from loguru import logger
from openai import AsyncOpenAI
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
)

from backend.core.config import settings


class LLMService:
    """
    Handles all LLM interactions:
    1. Single inference for response generation / verification
    2. Multi-sample inference for confidence scoring (entropy estimation)
    """

    def __init__(self):
        self._client: Optional[AsyncOpenAI] = None

    @property
    def client(self) -> AsyncOpenAI:
        if self._client is None:
            if not settings.OPENAI_API_KEY:
                raise RuntimeError(
                    "OPENAI_API_KEY is not set. Add it to your .env file."
                )
            self._client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        return self._client

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type(Exception),
    )
    async def complete(
        self,
        prompt: str,
        system_prompt: str = "You are a helpful, factual assistant.",
        temperature: float = 0.0,
        max_tokens: int = 2048,
    ) -> str:
        """Single LLM completion with retry logic."""
        logger.debug(f"LLM request | model={settings.OPENAI_MODEL} | temp={temperature}")
        response = await self.client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content.strip()

    async def sample_responses(
        self,
        prompt: str,
        n_samples: int = None,
        temperature: float = None,
    ) -> list[str]:
        """
        Generate multiple diverse responses to estimate uncertainty.
        Higher temperature → more diverse → higher entropy → lower confidence.
        """
        n_samples = n_samples or settings.CONFIDENCE_SAMPLE_COUNT
        temperature = temperature or settings.CONFIDENCE_TEMPERATURE_HIGH

        logger.debug(f"Sampling {n_samples} responses for confidence estimation")

        tasks = [
            self.complete(prompt, temperature=temperature)
            for _ in range(n_samples)
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        # Filter out exceptions
        valid = [r for r in results if isinstance(r, str) and r.strip()]
        if not valid:
            logger.warning("All LLM sample responses failed; returning empty list")
        return valid

    async def compute_confidence_score(
        self,
        query: str,
        reference_response: str,
    ) -> tuple[float, float, list[str]]:
        """
        Compute confidence score using semantic entropy estimation.

        Algorithm:
        1. Generate N diverse responses at high temperature
        2. Compute pairwise semantic similarity between samples
        3. Entropy ≈ average dissimilarity → high entropy = low confidence
        4. Map entropy to [0, 1] confidence score

        Returns: (confidence_score, entropy_score, sample_responses)
        """
        samples = await self.sample_responses(query)
        if not samples:
            return 0.5, 0.5, []

        # Compare each sample against the reference response
        similarities = []
        ref_lower = reference_response.lower()

        for sample in samples:
            sim = self._lexical_similarity(ref_lower, sample.lower())
            similarities.append(sim)

        avg_similarity = sum(similarities) / len(similarities) if similarities else 0.5

        # Shannon-entropy proxy: variance in similarity → uncertainty
        if len(similarities) > 1:
            variance = sum((s - avg_similarity) ** 2 for s in similarities) / len(similarities)
            entropy = math.sqrt(variance)  # normalized spread
        else:
            entropy = 0.0

        # Confidence = weighted combination of avg similarity and low entropy
        # High similarity + low entropy → high confidence
        confidence = avg_similarity * (1.0 - min(entropy * 2, 0.5))
        confidence = max(0.0, min(1.0, confidence))

        logger.info(
            f"Confidence scoring | avg_sim={avg_similarity:.3f} "
            f"entropy={entropy:.3f} confidence={confidence:.3f}"
        )
        return confidence, entropy, samples

    @staticmethod
    def _lexical_similarity(text_a: str, text_b: str) -> float:
        """
        Jaccard similarity over word tokens as a lightweight proxy.
        For production, replace with a sentence-transformer cosine similarity.
        """
        words_a = set(text_a.split())
        words_b = set(text_b.split())
        if not words_a and not words_b:
            return 1.0
        intersection = words_a & words_b
        union = words_a | words_b
        return len(intersection) / len(union) if union else 0.0

    @staticmethod
    def label_confidence(score: float) -> str:
        """Map a numeric confidence score to a human-readable label."""
        if score >= settings.CONFIDENCE_THRESHOLD_HIGH:
            return "HIGH"
        elif score >= settings.CONFIDENCE_THRESHOLD_LOW:
            return "MEDIUM"
        return "LOW"

    async def verify_claim_with_context(
        self,
        claim: str,
        context: str,
    ) -> tuple[bool, str]:
        """
        Use the LLM to verify a claim given supporting context.
        Returns (is_supported, explanation).
        """
        prompt = f"""You are a fact-checking assistant. Given the following context, determine whether the claim is supported, contradicted, or cannot be verified.

CONTEXT:
{context}

CLAIM:
{claim}

Respond in exactly this JSON format:
{{
  "verdict": "SUPPORTED" | "CONTRADICTED" | "UNVERIFIED",
  "explanation": "brief one-sentence explanation"
}}"""
        try:
            import json
            raw = await self.complete(prompt, temperature=0.0)
            # Strip markdown code fences if present
            raw = raw.replace("```json", "").replace("```", "").strip()
            data = json.loads(raw)
            is_supported = data.get("verdict") == "SUPPORTED"
            explanation = data.get("explanation", "")
            return is_supported, explanation
        except Exception as exc:
            logger.warning(f"Claim verification failed: {exc}")
            return False, "Verification failed due to parsing error."

    async def extract_claims(self, llm_response: str) -> list[str]:
        """Extract verifiable factual claims from an LLM response."""
        prompt = f"""Extract all verifiable factual claims from the following text. Return ONLY a JSON array of claim strings (no markdown).

TEXT:
{llm_response}

Example output: ["The Moon is 384,400 km from Earth", "Apollo 11 landed in 1969"]"""
        try:
            import json
            raw = await self.complete(prompt, temperature=0.0, max_tokens=1024)
            raw = raw.replace("```json", "").replace("```", "").strip()
            claims = json.loads(raw)
            return [c for c in claims if isinstance(c, str)][:10]  # cap at 10
        except Exception as exc:
            logger.warning(f"Claim extraction failed: {exc}")
            return []


# ── Module-level singleton ─────────────────────────────────────────────────────
_llm_service: Optional[LLMService] = None


def get_llm_service() -> LLMService:
    global _llm_service
    if _llm_service is None:
        _llm_service = LLMService()
    return _llm_service
