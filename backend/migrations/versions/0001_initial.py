"""The four tables and their indexes.

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]


def _in(col, values):
    return f"{col} IN ({', '.join(repr(v) for v in values)})"


def _ts():
    return [
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("website", sa.Text),
        sa.Column("industry", sa.Text),
        sa.Column("notes", sa.Text),
        *_ts(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("email", sa.Text),
        sa.Column("phone", sa.Text),
        sa.Column("job_title", sa.Text),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("status", sa.Text, nullable=False, server_default="lead"),
        *_ts(),
        sa.CheckConstraint(
            _in("status", ["lead", "qualified", "customer"]), name="ck_contacts_status"
        ),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("main_contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.Text, nullable=False),
        sa.Column("value_cents", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("position", sa.Integer, nullable=False, server_default="0"),
        sa.Column("furthest_stage", sa.Text, nullable=False),
        *_ts(),
        sa.CheckConstraint(_in("stage", STAGES), name="ck_deals_stage"),
        sa.CheckConstraint("value_cents >= 0", name="ck_deals_value"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    )
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.Text, nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="SET NULL")),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("from_stage", sa.Text),
        sa.Column("to_stage", sa.Text),
        *_ts(),
        sa.CheckConstraint(
            _in("type", ["note", "call", "email", "stage_change"]), name="ck_activities_type"
        ),
    )
    op.create_index("ix_organizations_name_lower", "organizations", [sa.text("lower(name)")])
    op.create_index("ix_organizations_industry", "organizations", ["industry"])
    op.create_index("ix_contacts_name", "contacts", ["name"])
    op.create_index("ix_contacts_email", "contacts", ["email"])
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])
    op.create_index("ix_deals_name", "deals", ["name"])
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_main_contact_id", "deals", ["main_contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])
    op.create_index("ix_activities_occurred_at", "activities", ["occurred_at"])
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_done_follow_up", "activities", ["done", "follow_up_date"])


def downgrade() -> None:
    for t in ["activities", "deals", "contacts", "organizations"]:
        op.drop_table(t)
