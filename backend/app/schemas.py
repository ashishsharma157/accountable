"""Pydantic request models with the validation from R-FORM-2."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
URL_RE = re.compile(r"^https?://[^\s/$.?#][^\s]*\.[^\s]{2,}$", re.IGNORECASE)

Name = Annotated[str, Field(min_length=1, max_length=200)]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _blank_to_none(v):
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


class _Base(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _check_name(v):
    if v is None:
        raise ValueError("Name can't be blank")
    v = v.strip()
    if not v:
        raise ValueError("Name can't be blank")
    return v


def _normalise_website(v):
    v = _blank_to_none(v)
    if v is None:
        return None
    if not re.match(r"^https?://", v, re.IGNORECASE):
        v = "https://" + v
    if not URL_RE.match(v):
        raise ValueError("Enter a website like example.com")
    return v


def _check_email(v):
    v = _blank_to_none(v)
    if v is not None and not EMAIL_RE.match(v):
        raise ValueError("Enter an email like name@example.com")
    return v


# Organizations --------------------------------------------------------------
class OrganizationCreate(_Base):
    name: Name
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    _name = field_validator("name", mode="before")(_check_name)
    _web = field_validator("website", mode="before")(_normalise_website)
    _opt = field_validator("industry", "notes", mode="before")(_blank_to_none)


class OrganizationUpdate(_Base):
    name: Name | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    _name = field_validator("name", mode="before")(_check_name)
    _web = field_validator("website", mode="before")(_normalise_website)
    _opt = field_validator("industry", "notes", mode="before")(_blank_to_none)


# Contacts -------------------------------------------------------------------
class ContactCreate(_Base):
    name: Name
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status = "lead"

    _name = field_validator("name", mode="before")(_check_name)
    _email = field_validator("email", mode="before")(_check_email)
    _opt = field_validator("phone", "job_title", mode="before")(_blank_to_none)


class ContactUpdate(_Base):
    name: Name | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status | None = None

    _name = field_validator("name", mode="before")(_check_name)
    _email = field_validator("email", mode="before")(_check_email)
    _opt = field_validator("phone", "job_title", mode="before")(_blank_to_none)


# Deals ----------------------------------------------------------------------
class DealCreate(_Base):
    name: Name
    stage: Stage
    value_cents: int = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    organization_id: int | None = None
    main_contact_id: int | None = None
    close_date: date | None = None

    _name = field_validator("name", mode="before")(_check_name)
    _cd = field_validator("close_date", mode="before")(_blank_to_none)


class DealUpdate(_Base):
    name: Name | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    organization_id: int | None = None
    main_contact_id: int | None = None
    close_date: date | None = None

    _name = field_validator("name", mode="before")(_check_name)
    _cd = field_validator("close_date", mode="before")(_blank_to_none)


class DealMove(_Base):
    stage: Stage
    index: int = Field(ge=0)


# Activities -----------------------------------------------------------------
class ActivityCreate(_Base):
    type: ActivityType
    description: str = Field(min_length=1, max_length=5000)
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool = False

    _fu = field_validator("follow_up_date", "occurred_at", mode="before")(_blank_to_none)

    @field_validator("description", mode="before")
    @classmethod
    def _desc(cls, v):
        if not isinstance(v, str) or not v.strip():
            raise ValueError("Description can't be blank")
        return v.strip()

    @model_validator(mode="after")
    def _linked(self):
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("Choose a contact, a deal or both")
        return self


class ActivityUpdate(_Base):
    type: ActivityType | None = None
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    _fu = field_validator("follow_up_date", "occurred_at", mode="before")(_blank_to_none)


class DoneIn(_Base):
    done: bool
