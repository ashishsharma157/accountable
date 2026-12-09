"""CRUD routes for organizations, contacts, deals and activities."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.engine import Connection

from .. import schemas
from ..deps import get_conn
from ..services import activities, contacts, deals, organizations
from ..services.listing import ListParams

router = APIRouter(prefix="/api")


def list_params(
    q: str | None = None,
    sort: str | None = None,
    dir: str = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
) -> ListParams:
    return ListParams(q=q, sort=sort, dir=dir, page=page, page_size=page_size)


def _patch(model) -> dict:
    return model.model_dump(exclude_unset=True)


# Organizations --------------------------------------------------------------
@router.get("/organizations")
def list_orgs(p: ListParams = Depends(list_params), conn: Connection = Depends(get_conn, scope="function")):
    return organizations.list_organizations(conn, p)


@router.post("/organizations", status_code=201)
def create_org(body: schemas.OrganizationCreate, conn: Connection = Depends(get_conn, scope="function")):
    return organizations.create(conn, body.model_dump())


@router.get("/organizations/{id_}")
def get_org(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return organizations.get(conn, id_)


@router.patch("/organizations/{id_}")
def update_org(id_: int, body: schemas.OrganizationUpdate, conn: Connection = Depends(get_conn, scope="function")):
    return organizations.update(conn, id_, _patch(body))


@router.get("/organizations/{id_}/delete-impact")
def org_impact(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return organizations.delete_impact(conn, id_)


@router.delete("/organizations/{id_}", status_code=204)
def delete_org(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    organizations.delete(conn, id_)
    return Response(status_code=204)


# Contacts -------------------------------------------------------------------
@router.get("/contacts")
def list_contacts(
    p: ListParams = Depends(list_params),
    status: str | None = None,
    organization_id: int | None = None,
    conn: Connection = Depends(get_conn, scope="function"),
):
    return contacts.list_contacts(conn, p, status or None, organization_id)


@router.get("/contacts/status-counts")
def contact_status_counts(q: str | None = None, conn: Connection = Depends(get_conn, scope="function")):
    return contacts.status_counts(conn, q)


@router.post("/contacts", status_code=201)
def create_contact(body: schemas.ContactCreate, conn: Connection = Depends(get_conn, scope="function")):
    return contacts.create(conn, body.model_dump())


@router.get("/contacts/{id_}")
def get_contact(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return contacts.get(conn, id_)


@router.patch("/contacts/{id_}")
def update_contact(id_: int, body: schemas.ContactUpdate, conn: Connection = Depends(get_conn, scope="function")):
    return contacts.update(conn, id_, _patch(body))


@router.get("/contacts/{id_}/delete-impact")
def contact_impact(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return contacts.delete_impact(conn, id_)


@router.delete("/contacts/{id_}", status_code=204)
def delete_contact(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    contacts.delete(conn, id_)
    return Response(status_code=204)


@router.get("/contacts/{id_}/activities")
def contact_timeline(id_: int, page: int = Query(1, ge=1), conn: Connection = Depends(get_conn, scope="function")):
    return activities.timeline(conn, contact_id=id_, page=page)


# Deals ----------------------------------------------------------------------
@router.get("/deals")
def list_deals(
    p: ListParams = Depends(list_params),
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
    conn: Connection = Depends(get_conn, scope="function"),
):
    return deals.list_deals(conn, p, stage or None, organization_id, contact_id)


@router.post("/deals", status_code=201)
def create_deal(body: schemas.DealCreate, conn: Connection = Depends(get_conn, scope="function")):
    return deals.create(conn, body.model_dump())


@router.get("/deals/{id_}")
def get_deal(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return deals.get(conn, id_)


@router.patch("/deals/{id_}")
def update_deal(id_: int, body: schemas.DealUpdate, conn: Connection = Depends(get_conn, scope="function")):
    return deals.update(conn, id_, _patch(body))


@router.post("/deals/{id_}/move")
def move_deal(id_: int, body: schemas.DealMove, conn: Connection = Depends(get_conn, scope="function")):
    return deals.move(conn, id_, body.stage, body.index)


@router.get("/deals/{id_}/delete-impact")
def deal_impact(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return deals.delete_impact(conn, id_)


@router.delete("/deals/{id_}", status_code=204)
def delete_deal(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    deals.delete(conn, id_)
    return Response(status_code=204)


@router.get("/deals/{id_}/activities")
def deal_timeline(id_: int, page: int = Query(1, ge=1), conn: Connection = Depends(get_conn, scope="function")):
    return activities.timeline(conn, deal_id=id_, page=page)


# Activities -----------------------------------------------------------------
@router.post("/activities", status_code=201)
def create_activity(body: schemas.ActivityCreate, conn: Connection = Depends(get_conn, scope="function")):
    return activities.create(conn, body.model_dump())


@router.get("/activities/{id_}")
def get_activity(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    return activities.get(conn, id_)


@router.patch("/activities/{id_}")
def update_activity(id_: int, body: schemas.ActivityUpdate, conn: Connection = Depends(get_conn, scope="function")):
    return activities.update(conn, id_, _patch(body))


@router.patch("/activities/{id_}/done")
def set_activity_done(id_: int, body: schemas.DoneIn, conn: Connection = Depends(get_conn, scope="function")):
    return activities.set_done(conn, id_, body.done)


@router.delete("/activities/{id_}", status_code=204)
def delete_activity(id_: int, conn: Connection = Depends(get_conn, scope="function")):
    activities.delete(conn, id_)
    return Response(status_code=204)
