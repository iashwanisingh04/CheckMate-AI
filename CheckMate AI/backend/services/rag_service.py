"""
RAG Service — Manages the FAISS vector index and performs retrieval-augmented
verification of LLM responses against the knowledge base.
"""
import asyncio
import json
import os
from pathlib import Path
from typing import Optional

import numpy as np
from loguru import logger
from sentence_transformers import SentenceTransformer

from backend.core.config import settings

try:
    import faiss
    FAISS_AVAILABLE = True
except ImportError:
    FAISS_AVAILABLE = False
    logger.warning("FAISS not available – RAG verification will be disabled.")


class RAGService:
    """
    Manages a FAISS flat-L2 index for semantic retrieval.

    Architecture:
    - Documents are chunked, embedded, and stored in a FAISS index
    - A companion JSON metadata store maps embedding indices to document content
    - At query time, the user's text is embedded and top-K similar chunks retrieved
    - Cosine similarity determines whether evidence supports or contradicts the response
    """

    def __init__(self):
        self._model: Optional[SentenceTransformer] = None
        self._index: Optional["faiss.Index"] = None
        self._metadata: list[dict] = []          # [{doc_id, title, chunk, source}]
        self._index_path = Path(settings.FAISS_INDEX_PATH)
        self._meta_path = self._index_path / "metadata.json"
        self._loaded = False

    # ── Lazy initialization ────────────────────────────────────────────────────

    @property
    def model(self) -> SentenceTransformer:
        if self._model is None:
            logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
            self._model = SentenceTransformer(settings.EMBEDDING_MODEL)
        return self._model

    def _embedding_dim(self) -> int:
        dummy = self.model.encode(["test"])
        return dummy.shape[1]

    # ── Index management ──────────────────────────────────────────────────────

    def _ensure_index(self) -> None:
        """Initialize or load the FAISS index."""
        if self._index is not None:
            return
        if not FAISS_AVAILABLE:
            return

        self._index_path.mkdir(parents=True, exist_ok=True)
        index_file = self._index_path / "index.faiss"

        if index_file.exists() and self._meta_path.exists():
            logger.info("Loading existing FAISS index from disk")
            self._index = faiss.read_index(str(index_file))
            with open(self._meta_path, "r", encoding="utf-8") as f:
                self._metadata = json.load(f)
            logger.info(f"FAISS index loaded: {self._index.ntotal} vectors")
        else:
            logger.info("Creating new FAISS flat-L2 index")
            dim = self._embedding_dim()
            self._index = faiss.IndexFlatIP(dim)   # Inner-product = cosine on normalized vecs
            self._metadata = []

    def _save_index(self) -> None:
        """Persist the FAISS index and metadata to disk."""
        if self._index is None or not FAISS_AVAILABLE:
            return
        self._index_path.mkdir(parents=True, exist_ok=True)
        faiss.write_index(self._index, str(self._index_path / "index.faiss"))
        with open(self._meta_path, "w", encoding="utf-8") as f:
            json.dump(self._metadata, f, ensure_ascii=False, indent=2)
        logger.debug(f"FAISS index saved: {self._index.ntotal} vectors")

    # ── Document ingestion ────────────────────────────────────────────────────

    def chunk_text(self, text: str) -> list[str]:
        """Split text into overlapping chunks."""
        words = text.split()
        chunks = []
        step = settings.CHUNK_SIZE - settings.CHUNK_OVERLAP
        for i in range(0, len(words), step):
            chunk = " ".join(words[i : i + settings.CHUNK_SIZE])
            if chunk.strip():
                chunks.append(chunk)
        return chunks or [text]

    async def add_document(
        self,
        doc_id: str,
        title: str,
        content: str,
        source: str = "",
        category: str = "",
    ) -> int:
        """
        Chunk, embed, and index a document. Returns the number of chunks added.
        """
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None, self._add_document_sync, doc_id, title, content, source, category
        )

    def _add_document_sync(
        self,
        doc_id: str,
        title: str,
        content: str,
        source: str,
        category: str,
    ) -> int:
        self._ensure_index()
        if not FAISS_AVAILABLE or self._index is None:
            return 0

        chunks = self.chunk_text(content)
        embeddings = self.model.encode(chunks, normalize_embeddings=True)
        embeddings = np.array(embeddings, dtype=np.float32)

        self._index.add(embeddings)

        for chunk in chunks:
            self._metadata.append({
                "doc_id": doc_id,
                "title": title,
                "chunk": chunk,
                "source": source,
                "category": category,
            })

        self._save_index()
        logger.info(f"Indexed document '{title}' → {len(chunks)} chunks")
        return len(chunks)

    # ── Retrieval ─────────────────────────────────────────────────────────────

    async def retrieve(
        self,
        query: str,
        top_k: int = None,
    ) -> list[dict]:
        """
        Retrieve top-K most similar chunks for the given query.
        Returns list of {doc_id, title, chunk, source, similarity_score}.
        """
        top_k = top_k or settings.RAG_TOP_K
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self._retrieve_sync, query, top_k)

    def _retrieve_sync(self, query: str, top_k: int) -> list[dict]:
        self._ensure_index()
        if not FAISS_AVAILABLE or self._index is None or self._index.ntotal == 0:
            logger.warning("FAISS index empty or unavailable; returning no evidence")
            return []

        query_embedding = self.model.encode([query], normalize_embeddings=True)
        query_embedding = np.array(query_embedding, dtype=np.float32)

        k = min(top_k, self._index.ntotal)
        scores, indices = self._index.search(query_embedding, k)

        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self._metadata):
                continue
            if float(score) < settings.RAG_SIMILARITY_THRESHOLD:
                continue
            meta = self._metadata[idx]
            results.append({
                **meta,
                "similarity_score": float(score),
            })

        logger.debug(f"RAG retrieved {len(results)} chunks above threshold")
        return results

    # ── Verification ──────────────────────────────────────────────────────────

    async def verify_response(
        self,
        query: str,
        llm_response: str,
    ) -> tuple[bool, float, list[dict]]:
        """
        Verify an LLM response against the knowledge base.

        Returns:
            - rag_verified: True if evidence supports the response
            - avg_similarity: average similarity of top evidence
            - evidence: list of supporting/contradicting evidence items
        """
        # Retrieve relevant chunks for both query and response
        query_evidence = await self.retrieve(query)
        response_evidence = await self.retrieve(llm_response[:512])  # first 512 chars

        # Deduplicate by chunk content
        seen = set()
        all_evidence = []
        for item in query_evidence + response_evidence:
            if item["chunk"] not in seen:
                seen.add(item["chunk"])
                all_evidence.append(item)

        if not all_evidence:
            return False, 0.0, []

        avg_similarity = sum(e["similarity_score"] for e in all_evidence) / len(all_evidence)

        # Determine support: high similarity → response is likely grounded
        rag_verified = avg_similarity >= settings.RAG_SIMILARITY_THRESHOLD

        return rag_verified, avg_similarity, all_evidence

    def index_size(self) -> int:
        self._ensure_index()
        return self._index.ntotal if self._index and FAISS_AVAILABLE else 0


# ── Module-level singleton ─────────────────────────────────────────────────────
_rag_service: Optional[RAGService] = None


def get_rag_service() -> RAGService:
    global _rag_service
    if _rag_service is None:
        _rag_service = RAGService()
    return _rag_service
