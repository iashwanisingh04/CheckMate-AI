"""
Database initialization: table creation and seed data.
"""
from loguru import logger
from sqlalchemy.ext.asyncio import AsyncEngine

from backend.database.engine import Base, AsyncSessionLocal
from backend.models.orm import (  # noqa: F401 – registers all models with Base
    User,
    Question,
    LLMResponse,
    ConfidenceScore,
    RetrievedDocument,
    VerificationResult,
    AnalysisResult,
    KnowledgeDocument,
    QueryFeedback,
    SystemLog,
)


async def create_tables(engine: AsyncEngine) -> None:
    """Create all tables defined in ORM models."""
    logger.info("Creating database tables…")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables ready.")


async def seed_knowledge_base() -> None:
    """Seed the DB with sample knowledge-base documents on first run."""
    from sqlalchemy import select

    async with AsyncSessionLocal() as session:
        # Check if already seeded
        result = await session.execute(select(KnowledgeDocument).limit(1))
        if result.scalar_one_or_none():
            logger.debug("Knowledge base already seeded – skipping.")
            return

        sample_docs = [
            KnowledgeDocument(
                title="The Earth's Moon",
                content=(
                    "The Moon is Earth's only natural satellite. It orbits Earth at an "
                    "average distance of 384,400 km. The Moon's gravitational influence "
                    "produces ocean tides and the slight lengthening of the day. The Moon "
                    "is in synchronous rotation with Earth, always showing the same face. "
                    "The first crewed Moon landing was Apollo 11 on July 20, 1969."
                ),
                source="Astronomy Fundamentals",
                category="Science",
            ),
            KnowledgeDocument(
                title="World War II Timeline",
                content=(
                    "World War II began on September 1, 1939, when Nazi Germany invaded "
                    "Poland. The United States entered the war on December 8, 1941, the day "
                    "after the Japanese attack on Pearl Harbor. The war in Europe ended on "
                    "May 8, 1945 (V-E Day). The war in the Pacific ended on September 2, "
                    "1945 (V-J Day), following the atomic bombings of Hiroshima (August 6) "
                    "and Nagasaki (August 9)."
                ),
                source="Modern History Encyclopedia",
                category="History",
            ),
            KnowledgeDocument(
                title="Python Programming Language",
                content=(
                    "Python is a high-level, interpreted programming language created by "
                    "Guido van Rossum and first released in 1991. Python 3 was released "
                    "in December 2008. Python consistently ranks as one of the most popular "
                    "programming languages. It emphasizes code readability with significant "
                    "whitespace. Python supports multiple programming paradigms including "
                    "procedural, object-oriented, and functional programming."
                ),
                source="Software Engineering Reference",
                category="Technology",
            ),
            KnowledgeDocument(
                title="Human DNA Structure",
                content=(
                    "DNA (deoxyribonucleic acid) is a double-helix molecule that carries "
                    "genetic information. The human genome contains approximately 3 billion "
                    "base pairs organized into 23 pairs of chromosomes. DNA consists of four "
                    "nucleotide bases: adenine (A), thymine (T), guanine (G), and cytosine (C). "
                    "A pairs with T and G pairs with C. The structure was discovered by "
                    "Watson and Crick in 1953, building on X-ray work by Rosalind Franklin."
                ),
                source="Molecular Biology Textbook",
                category="Biology",
            ),
            KnowledgeDocument(
                title="Climate Change Basics",
                content=(
                    "Climate change refers to long-term shifts in global temperatures and "
                    "weather patterns. Since the 1800s, human activities—primarily burning "
                    "fossil fuels—have been the main driver of climate change. CO2 levels "
                    "in the atmosphere reached over 420 ppm in 2023, the highest in over "
                    "800,000 years. The global average temperature has increased by "
                    "approximately 1.1°C since pre-industrial times. The Paris Agreement "
                    "aims to limit warming to 1.5°C above pre-industrial levels."
                ),
                source="IPCC Climate Report",
                category="Environment",
            ),
        ]

        session.add_all(sample_docs)
        await session.commit()
        logger.info(f"Seeded knowledge base with {len(sample_docs)} documents.")
