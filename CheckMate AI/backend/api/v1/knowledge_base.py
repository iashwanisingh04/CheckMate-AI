"""
/api/v1/knowledge-base — Knowledge base management endpoints
"""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database.engine import get_db
from backend.models.schemas import (
    KnowledgeDocumentCreate,
    KnowledgeDocumentList,
    KnowledgeDocumentResponse,
)
from backend.services.knowledge_base_service import get_kb_service

router = APIRouter(prefix="/knowledge-base", tags=["Knowledge Base"])


@router.get(
    "/",
    response_model=KnowledgeDocumentList,
    summary="List all knowledge base documents",
)
async def list_documents(
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
):
    kb = get_kb_service()
    docs, total = await kb.get_all_documents(db, page=page, page_size=page_size)
    return KnowledgeDocumentList(
        items=[KnowledgeDocumentResponse.model_validate(d) for d in docs],
        total=total,
    )


@router.post(
    "/",
    response_model=KnowledgeDocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a text document to the knowledge base",
)
async def add_document(
    payload: KnowledgeDocumentCreate,
    db: AsyncSession = Depends(get_db),
):
    kb = get_kb_service()
    doc = await kb.add_document_from_text(
        db=db,
        title=payload.title,
        content=payload.content,
        source=payload.source or "",
        category=payload.category or "",
    )
    return KnowledgeDocumentResponse.model_validate(doc)


@router.post(
    "/upload",
    response_model=KnowledgeDocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a file (PDF, DOCX, TXT) to the knowledge base",
)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form("Uploaded"),
    db: AsyncSession = Depends(get_db),
):
    allowed_types = {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
    }
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type: {file.content_type}. Use PDF, DOCX, or TXT.",
        )

    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size must not exceed 10 MB.",
        )

    kb = get_kb_service()
    doc = await kb.add_document_from_file(
        db=db,
        filename=file.filename,
        file_bytes=file_bytes,
        category=category,
    )
    return KnowledgeDocumentResponse.model_validate(doc)


@router.get(
    "/{doc_id}",
    response_model=KnowledgeDocumentResponse,
    summary="Get a specific knowledge base document",
)
async def get_document(doc_id: str, db: AsyncSession = Depends(get_db)):
    kb = get_kb_service()
    doc = await kb.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return KnowledgeDocumentResponse.model_validate(doc)


@router.delete(
    "/{doc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a knowledge base document",
)
async def delete_document(doc_id: str, db: AsyncSession = Depends(get_db)):
    kb = get_kb_service()
    deleted = await kb.delete_document(db, doc_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found.")


@router.post(
    "/reindex",
    summary="Rebuild the FAISS index from all documents in the DB",
)
async def reindex(db: AsyncSession = Depends(get_db)):
    kb = get_kb_service()
    total_chunks = await kb.reindex_all(db)
    return {"message": "Reindex complete", "total_chunks": total_chunks}
