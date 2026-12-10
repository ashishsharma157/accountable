from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy.engine import Connection

from .db import get_engine


def get_conn() -> Iterator[Connection]:
    """One transaction per request: committed on success, rolled back on error (NFR-1).

    Routes take a DbConn, which uses scope="function" so the commit happens before the
    response is sent; otherwise a client refetching at once could read the old data.
    """
    with get_engine().begin() as conn:
        yield conn


DbConn = Annotated[Connection, Depends(get_conn, scope="function")]
