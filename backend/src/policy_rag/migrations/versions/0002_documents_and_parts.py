"""Add documents and their parts"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE document (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            file_name text NOT NULL UNIQUE,
            title text NOT NULL,
            issued_on date NOT NULL,
            topic text NOT NULL,
            fingerprint text NOT NULL,
            page_count integer NOT NULL CHECK (page_count > 0),
            indexed_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE part (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            document_id bigint NOT NULL REFERENCES document (id) ON DELETE CASCADE,
            ordinal integer NOT NULL CHECK (ordinal >= 0),
            page integer NOT NULL CHECK (page > 0),
            section text,
            text text NOT NULL CHECK (text <> ''),
            UNIQUE (document_id, ordinal)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE part")
    op.execute("DROP TABLE document")
