"""Add training log embeddings

Revision ID: 20261226_0005
Revises: 20261225_0004
Create Date: 2026-12-26
"""

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector


revision = "20261226_0005"
down_revision = "20261225_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.add_column(
        "training_logs",
        sa.Column("embedding", Vector(384), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("training_logs", "embedding")
