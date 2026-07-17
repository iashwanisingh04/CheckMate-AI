"""
Knowledge Base Service — Handles document uploads, processing, and FAISS indexing.
"""
import io
from pathlib import Path
from typing import Optional

import aiofiles
from loguru import logger
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from backend.models.orm import KnowledgeDocument
from backend.services.rag_service import get_rag_service


class KnowledgeBaseService:
    """Manages the lifecycle of knowledge-base documents."""

    async def add_document_from_text(
        self,
        db: AsyncSession,
        title: str,
        content: str,
        source: str = "",
        category: str = "",
    ) -> KnowledgeDocument:
        """Add a manually entered document to the KB and index it."""
        rag = get_rag_service()

        doc = KnowledgeDocument(
            title=title,
            content=content,
            source=source,
            category=category,
            file_type="manual",
        )
        db.add(doc)
        await db.flush()  # get the generated ID

        chunk_count = await rag.add_document(
            doc_id=doc.id,
            title=title,
            content=content,
            source=source,
            category=category,
        )

        doc.is_indexed = True
        doc.chunk_count = chunk_count
        doc.embedding_model = "all-MiniLM-L6-v2"
        await db.commit()
        await db.refresh(doc)

        logger.info(f"Added document '{title}' → id={doc.id} | {chunk_count} chunks")
        return doc

    async def add_document_from_file(
        self,
        db: AsyncSession,
        filename: str,
        file_bytes: bytes,
        category: str = "",
    ) -> KnowledgeDocument:
        """Parse and index a file (PDF/DOCX/TXT) into the knowledge base."""
        ext = Path(filename).suffix.lower()

        if ext == ".pdf":
            content = self._parse_pdf(file_bytes)
        elif ext in (".docx", ".doc"):
            content = self._parse_docx(file_bytes)
        else:
            content = file_bytes.decode("utf-8", errors="replace")

        title = Path(filename).stem.replace("_", " ").replace("-", " ").title()
        return await self.add_document_from_text(
            db=db,
            title=title,
            content=content,
            source=filename,
            category=category or "Uploaded",
        )

    @staticmethod
    def _parse_pdf(file_bytes: bytes) -> str:
        """Extract text from a PDF using pypdf."""
        try:
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(file_bytes))
            return "\n\n".join(
                page.extract_text() or "" for page in reader.pages
            )
        except ImportError:
            raise RuntimeError("pypdf is required for PDF parsing: pip install pypdf")

    @staticmethod
    def _parse_docx(file_bytes: bytes) -> str:
        """Extract text from a DOCX using python-docx."""
        try:
            from docx import Document
            doc = Document(io.BytesIO(file_bytes))
            return "\n\n".join(para.text for para in doc.paragraphs if para.text.strip())
        except ImportError:
            raise RuntimeError(
                "python-docx is required for DOCX parsing: pip install python-docx"
            )

    async def get_all_documents(
        self,
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[KnowledgeDocument], int]:
        """Paginated list of all KB documents."""
        offset = (page - 1) * page_size
        result = await db.execute(
            select(KnowledgeDocument)
            .order_by(KnowledgeDocument.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        docs = result.scalars().all()

        count_result = await db.execute(
            select(func.count()).select_from(KnowledgeDocument)
        )
        total = count_result.scalar_one()
        return list(docs), total

    async def get_document(
        self, db: AsyncSession, doc_id: str
    ) -> Optional[KnowledgeDocument]:
        result = await db.execute(
            select(KnowledgeDocument).where(KnowledgeDocument.id == doc_id)
        )
        return result.scalar_one_or_none()

    async def delete_document(self, db: AsyncSession, doc_id: str) -> bool:
        doc = await self.get_document(db, doc_id)
        if not doc:
            return False
        await db.delete(doc)
        await db.commit()
        # Note: does not remove from FAISS index (requires full rebuild)
        logger.info(f"Deleted document {doc_id}")
        return True

    async def reindex_all(self, db: AsyncSession) -> int:
        """Rebuild the FAISS index from all documents in the DB."""
        rag = get_rag_service()
        result = await db.execute(select(KnowledgeDocument))
        docs = result.scalars().all()

        total_chunks = 0
        for doc in docs:
            chunks = await rag.add_document(
                doc_id=doc.id,
                title=doc.title,
                content=doc.content,
                source=doc.source or "",
                category=doc.category or "",
            )
            doc.is_indexed = True
            doc.chunk_count = chunks
            total_chunks += chunks

        await db.commit()
        logger.info(f"Reindexed {len(docs)} documents → {total_chunks} total chunks")
        return total_chunks


def get_kb_service() -> KnowledgeBaseService:
    return KnowledgeBaseService()
