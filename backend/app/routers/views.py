"""Pipeline, dashboard and search."""

from typing import Annotated

from fastapi import APIRouter, Query

from ..deps import DbConn
from ..services import dashboard, pipeline, search

router = APIRouter(prefix="/api")


@router.get("/pipeline")
def get_pipeline(conn: DbConn, q: str | None = None, filter: str | None = None):
    return pipeline.board(conn, q, filter)


@router.get("/pipeline/{stage}")
def get_pipeline_column(
    stage: str,
    conn: DbConn,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 30,
    q: str | None = None,
    filter: str | None = None,
):
    return pipeline.column(conn, stage, offset, limit, q, filter)


@router.get("/dashboard")
def get_dashboard(conn: DbConn):
    return dashboard.dashboard(conn)


@router.get("/follow-ups")
def get_follow_ups(conn: DbConn):
    """Every open follow-up by group, for the dashboard's "Show all" (R-DASH-6)."""
    return dashboard.open_follow_ups(conn)


@router.get("/search")
def get_search(conn: DbConn, q: str = ""):
    return search.search(conn, q)
