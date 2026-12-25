"""Create initial application tables

Revision ID: 20261225_0001
Revises:
Create Date: 2026-12-25
"""

from alembic import op
import sqlalchemy as sa


revision = "20261225_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.__class__.__name__ == "MockConnection":
        existing_tables: set[str] = set()
    else:
        inspector = sa.inspect(bind)
        existing_tables = set(inspector.get_table_names())

    if "profiles" not in existing_tables:
        op.create_table(
            "profiles",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("gender", sa.String(length=20), nullable=False),
            sa.Column("age", sa.Integer(), nullable=False),
            sa.Column("height", sa.Float(), nullable=False),
            sa.Column("weight", sa.Float(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("id"),
        )

    if "users" not in existing_tables:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("password_hash", sa.String(length=255), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("email"),
        )

    if "training_logs" not in existing_tables:
        op.create_table(
            "training_logs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("profile_id", sa.Integer(), nullable=False),
            sa.Column("exercise", sa.String(length=100), nullable=False),
            sa.Column("sets", sa.Integer(), nullable=False),
            sa.Column("reps", sa.Integer(), nullable=False),
            sa.Column("weight_kg", sa.Float(), nullable=False),
            sa.Column("memo", sa.Text(), nullable=True),
            sa.Column(
                "logged_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["profile_id"],
                ["profiles.id"],
                name="training_logs_profile_id_fkey",
                ondelete="CASCADE",
            ),
            sa.PrimaryKeyConstraint("id"),
        )
    else:
        foreign_keys = {
            tuple(foreign_key["constrained_columns"])
            for foreign_key in inspector.get_foreign_keys("training_logs")
        }
        if ("profile_id",) not in foreign_keys:
            op.execute(
                """
                ALTER TABLE training_logs
                ADD CONSTRAINT training_logs_profile_id_fkey
                FOREIGN KEY (profile_id) REFERENCES profiles(id)
                ON DELETE CASCADE
                """
            )

    op.create_index(
        "ix_training_logs_profile_id",
        "training_logs",
        ["profile_id"],
        unique=False,
        if_not_exists=True,
    )

    if "profile_ownerships" not in existing_tables:
        op.create_table(
            "profile_ownerships",
            sa.Column("profile_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.ForeignKeyConstraint(
                ["profile_id"],
                ["profiles.id"],
                name="profile_ownerships_profile_id_fkey",
                ondelete="CASCADE",
            ),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
                name="profile_ownerships_user_id_fkey",
                ondelete="CASCADE",
            ),
            sa.PrimaryKeyConstraint("profile_id", "user_id"),
        )
    else:
        foreign_keys = {
            tuple(foreign_key["constrained_columns"])
            for foreign_key in inspector.get_foreign_keys("profile_ownerships")
        }
        if ("profile_id",) not in foreign_keys:
            op.execute(
                """
                ALTER TABLE profile_ownerships
                ADD CONSTRAINT profile_ownerships_profile_id_fkey
                FOREIGN KEY (profile_id) REFERENCES profiles(id)
                ON DELETE CASCADE
                """
            )
        if ("user_id",) not in foreign_keys:
            op.execute(
                """
                ALTER TABLE profile_ownerships
                ADD CONSTRAINT profile_ownerships_user_id_fkey
                FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE CASCADE
                """
            )

    op.create_index(
        "ix_profile_ownerships_user_id",
        "profile_ownerships",
        ["user_id"],
        unique=False,
        if_not_exists=True,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_profile_ownerships_user_id",
        table_name="profile_ownerships",
    )
    op.drop_table("profile_ownerships")
    op.drop_index(
        "ix_training_logs_profile_id",
        table_name="training_logs",
    )
    op.drop_table("training_logs")
    op.drop_table("users")
    op.drop_table("profiles")
