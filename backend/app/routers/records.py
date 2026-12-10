"""CRUD routes for organizations, contacts, deals and activities."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from .. import schemas
from ..deps import DbConn
from ..services import activities, contacts, deals, organizations
from ..services.listing import ListParams

router = APIRouter(prefix="/api")


def list_params(
    conn: DbConn,
    q: str | None = None,
    sort: str | None = None,
    dir: str = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> ListParams:
    return ListParams(q=q, sort=sort, dir=dir, page=page, page_size=page_size)


def _patch(model) -> dict:
    return model.model_dump(exclude_unset=True)


# Organizations --------------------------------------------------------------
@router.get("/organizations")
def list_orgs(p: Annotated[ListParams, Depends(list_params)], conn: DbConn):
    return organizations.list_organizations(conn, p)


@router.post("/organizations", status_code=201)
def create_org(body: schemas.OrganizationCreate, conn: DbConn):
    return organizations.create(conn, body.model_dump())


@router.get("/organizations/{id_}")
def get_org(id_: int, conn: DbConn):
    return organizations.get(conn, id_)


@router.patch("/organizations/{id_}")
def update_org(
    id_: int,
    body: schemas.OrganizationUpdate,
    conn: DbConn,
):
    return organizations.update(conn, id_, _patch(body))


@router.get("/organizations/{id_}/delete-impact")
def org_impact(id_: int, conn: DbConn):
    return organizations.delete_impact(conn, id_)


@router.delete("/organizations/{id_}", status_code=204)
def delete_org(id_: int, conn: DbConn):
    organizations.delete(conn, id_)
    return Response(status_code=204)


# Contacts -------------------------------------------------------------------
@router.get("/contacts")
def list_contacts(
    p: Annotated[ListParams, Depends(list_params)],
    conn: DbConn,
    status: str | None = None,
    organization_id: int | None = None,
):
    return contacts.list_contacts(conn, p, status or None, organization_id)


@router.get("/contacts/status-counts")
def contact_status_counts(conn: DbConn, q: str | None = None):
    return contacts.status_counts(conn, q)


@router.post("/contacts", status_code=201)
def create_contact(body: schemas.ContactCreate, conn: DbConn):
    return contacts.create(conn, body.model_dump())


@router.get("/contacts/{id_}")
def get_contact(id_: int, conn: DbConn):
    return contacts.get(conn, id_)


@router.patch("/contacts/{id_}")
def update_contact(id_: int, body: schemas.ContactUpdate, conn: DbConn):
    return contacts.update(conn, id_, _patch(body))


@router.get("/contacts/{id_}/delete-impact")
def contact_impact(id_: int, conn: DbConn):
    return contacts.delete_impact(conn, id_)


@router.delete("/contacts/{id_}", status_code=204)
def delete_contact(id_: int, conn: DbConn):
    contacts.delete(conn, id_)
    return Response(status_code=204)


@router.get("/contacts/{id_}/activities")
def contact_timeline(id_: int, conn: DbConn, page: Annotated[int, Query(ge=1)] = 1):
    return activities.contact_timeline(conn, id_, page)


# Deals ----------------------------------------------------------------------
@router.get("/deals")
def list_deals(
    p: Annotated[ListParams, Depends(list_params)],
    conn: DbConn,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
):
    return deals.list_deals(conn, p, stage or None, organization_id, contact_id)


@router.post("/deals", status_code=201)
def create_deal(body: schemas.DealCreate, conn: DbConn):
    return deals.create(conn, body.model_dump())


@router.get("/deals/{id_}")
def get_deal(id_: int, conn: DbConn):
    return deals.get(conn, id_)


@router.patch("/deals/{id_}")
def update_deal(id_: int, body: schemas.DealUpdate, conn: DbConn):
    return deals.update(conn, id_, _patch(body))


@router.post("/deals/{id_}/move")
def move_deal(id_: int, body: schemas.DealMove, conn: DbConn):
    return deals.move(conn, id_, body.stage, body.index)


@router.get("/deals/{id_}/delete-impact")
def deal_impact(id_: int, conn: DbConn):
    return deals.delete_impact(conn, id_)


@router.delete("/deals/{id_}", status_code=204)
def delete_deal(id_: int, conn: DbConn):
    deals.delete(conn, id_)
    return Response(status_code=204)


@router.get("/deals/{id_}/activities")
def deal_timeline(id_: int, conn: DbConn, page: Annotated[int, Query(ge=1)] = 1):
    return activities.deal_timeline(conn, id_, page)


# Activities -----------------------------------------------------------------
@router.post("/activities", status_code=201)
def create_activity(body: schemas.ActivityCreate, conn: DbConn):
    return activities.create(conn, body.model_dump())


@router.get("/activities/{id_}")
def get_activity(id_: int, conn: DbConn):
    return activities.get(conn, id_)


@router.patch("/activities/{id_}")
def update_activity(id_: int, body: schemas.ActivityUpdate, conn: DbConn):
    return activities.update(conn, id_, _patch(body))


@router.patch("/activities/{id_}/done")
def set_activity_done(id_: int, body: schemas.DoneIn, conn: DbConn):
    return activities.set_done(conn, id_, body.done)


@router.delete("/activities/{id_}", status_code=204)
def delete_activity(id_: int, conn: DbConn):
    activities.delete(conn, id_)
    return Response(status_code=204)
