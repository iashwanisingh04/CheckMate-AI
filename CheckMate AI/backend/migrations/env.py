"""
Alembic Environment Configuration — Async SQLite

Configures Alembic to use the same async engine and Base metadata
as the main application, ensuring migration autogeneration stays
in sync with the ORM models.
"""
import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import async_engine_from_config

from backend.core.config import settings
from backend.database.engine import Base

# Import ALL models so their tables are registered on Base.metadata
from backend.models.orm import (  # noqa: F401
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

# ── Alembic Config ─────────────────────────────────────────────────────────────
config = context.config

# Override the sqlalchemy.url from settings so the .env file is the
# single source of truth for the database URL.
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Target metadata for 'autogenerate' support
target_metadata = Base.metadata


# ── Offline Mode (generates SQL script without a live DB) ──────────────────────


def run_migrations_offline() -> None:
    """
    Run migrations in 'offline' mode.

    Generates the SQL statements to stdout or a file without
    connecting to the database.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,  # Required for SQLite ALTER TABLE support
    )

    with context.begin_transaction():
        context.run_migrations()


# ── Online Mode (connects to the DB and runs migrations) ───────────────────────


def do_run_migrations(connection) -> None:
    """Configure and run migrations within a connection context."""
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,  # Required for SQLite ALTER TABLE support
    )

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """
    Create an async engine and run migrations within an async context.
    """
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def run_migrations_online() -> None:
    """
    Run migrations in 'online' mode using an async engine.
    """
    asyncio.run(run_async_migrations())


# ── Entrypoint ─────────────────────────────────────────────────────────────────

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
