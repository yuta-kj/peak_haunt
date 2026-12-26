"""Add HNSW index for training embeddings

Revision ID: 20261226_0006
Revises: 20261226_0005
Create Date: 2026-12-26
"""

from alembic import op


revision = "20261226_0006"
down_revision = "20261226_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_training_logs_embedding_cosine
        ON training_logs
        USING hnsw (embedding vector_cosine_ops)
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_training_logs_embedding_cosine")
