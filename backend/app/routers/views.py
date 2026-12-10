"""Pipeline, dashboard and search."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from ..deps import get_conn
from ..services import dashboard, pipeline, search

router = APIRouter(prefix="/api")


@router.get("/pipeline")
def get_pipeline(q: str | None = None, filter: str | None = None, conn: Connection = Depends(get_conn, scope="function")):
    return pipeline.board(conn, q, filter)


@router.get("/pipeline/{stage}")
def get_pipeline_column(
    stage: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(30, ge=1, le=200),
    q: str | None = None,
    filter: str | None = None,
    conn: Connection = Depends(get_conn, scope="function"),
):
    return pipeline.column(conn, stage, offset, limit, q, filter)


@router.get("/dashboard")
def get_dashboard(conn: Connection = Depends(get_conn, scope="function")):
    return dashboard.dashboard(conn)


@router.get("/follow-ups")
def get_follow_ups(conn: Connection = Depends(get_conn, scope="function")):
    """Every open follow-up by group, for the dashboard's "Show all" (R-DASH-6)."""
    return dashboard.open_follow_ups(conn)


@router.get("/search")
def get_search(q: str = "", conn: Connection = Depends(get_conn, scope="function")):
    return search.search(conn, q)
