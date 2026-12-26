"""Add recommendation history

Revision ID: 20261225_0002
Revises: 20261225_0001
Create Date: 2026-12-25
"""

from alembic import op
import sqlalchemy as sa


revision = "20261225_0002"
down_revision = "20261225_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.__class__.__name__ == "MockConnection":
        existing_tables: set[str] = set()
    else:
        existing_tables = set(sa.inspect(bind).get_table_names())

    if "recommendation_histories" not in existing_tables:
        op.create_table(
            "recommendation_histories",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("profile_id", sa.Integer(), nullable=False),
            sa.Column("prompt", sa.Text(), nullable=False),
            sa.Column("recommendation", sa.Text(), nullable=False),
            sa.Column("provider", sa.String(length=50), nullable=False),
            sa.Column("model", sa.String(length=100), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["profile_id"],
                ["profiles.id"],
                name="recommendation_histories_profile_id_fkey",
                ondelete="CASCADE",
            ),
            sa.PrimaryKeyConstraint("id"),
        )

    op.create_index(
        "ix_recommendation_histories_profile_id",
        "recommendation_histories",
        ["profile_id"],
        unique=False,
        if_not_exists=True,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_recommendation_histories_profile_id",
        table_name="recommendation_histories",
    )
    op.drop_table("recommendation_histories")
