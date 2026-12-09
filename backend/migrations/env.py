"""Alembic environment. The app passes in an open connection (see app.migrate)."""

from alembic import context

from app.db import get_engine, metadata

connection = context.config.attributes.get("connection")


def run(conn) -> None:
    context.configure(connection=conn, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if connection is not None:
    run(connection)
else:
    with get_engine().connect() as conn:
        run(conn)
