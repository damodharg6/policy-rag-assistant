"""Store who published each document"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Until now only RBI documents could be indexed, so the old rows get that name.
    op.execute(
        "ALTER TABLE document ADD COLUMN publisher text NOT NULL DEFAULT 'Reserve Bank of India'"
    )
    op.execute("ALTER TABLE document ALTER COLUMN publisher DROP DEFAULT")


def downgrade() -> None:
    op.execute("ALTER TABLE document DROP COLUMN publisher")
