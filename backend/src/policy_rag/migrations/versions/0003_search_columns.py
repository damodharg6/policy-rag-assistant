"""Add the keyword and meaning columns used by search"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Everything in these tables is made from the PDFs. Old rows have no vector, so remove them;
    # "make index" builds them again.
    op.execute("DELETE FROM document")
    op.execute("ALTER TABLE part ADD COLUMN embedding vector(384) NOT NULL")
    op.execute(
        """
        ALTER TABLE part ADD COLUMN keywords tsvector NOT NULL
        GENERATED ALWAYS AS (to_tsvector('english', coalesce(section, '') || ' ' || text)) STORED
        """
    )
    op.execute("CREATE INDEX part_keywords ON part USING gin (keywords)")


def downgrade() -> None:
    op.execute("DROP INDEX part_keywords")
    op.execute("ALTER TABLE part DROP COLUMN keywords, DROP COLUMN embedding")
