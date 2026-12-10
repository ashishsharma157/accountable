import type { Stage } from "../lib/stages";

export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count?: number;
  open_deal_count: number;
  open_value_cents: number;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
  position: number;
  furthest_stage: string;
  expected_revenue_cents: number;
  is_late: boolean;
}

export interface Activity {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  deal_stage: Stage | null;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
  follow_up_status: "overdue" | "today" | "upcoming" | null;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

export interface PipelineColumn extends Totals {
  stage: Stage;
  deals: Deal[];
}

export interface PipelineBoard {
  columns: PipelineColumn[];
  board: Totals;
  filtered: boolean;
  late_count: number;
}

export interface MoveResult {
  deal: Deal;
  columns: Partial<Record<Stage, Totals>>;
  board: Totals;
}

export interface FollowUpGroup {
  count: number;
  items: Activity[];
}

export interface Dashboard {
  today: string;
  kpis: {
    revenue_won_this_month_cents: number;
    revenue_won_last_month_cents: number;
    deals_won_this_month: number;
    deals_won_last_month: number;
    open_pipeline_cents: number;
    open_deal_count: number;
    expected_revenue_cents: number;
    negotiation_value_cents: number;
    overdue_follow_ups: number;
  };
  revenue_by_month: { month: string; value_cents: number; count: number }[];
  closed_by_month: {
    month: string;
    won_count: number;
    won_value_cents: number;
    lost_count: number;
    lost_value_cents: number;
  }[];
  funnel: { stage: Stage; count: number; value_cents: number }[];
  open_by_stage: ({ stage: Stage } & Totals)[];
  follow_ups: { overdue: FollowUpGroup; today: FollowUpGroup; upcoming: FollowUpGroup };
  recent_activity: Activity[];
}

export interface SearchResult {
  q: string;
  organizations: { id: number; name: string; industry: string | null }[];
  contacts: {
    id: number;
    name: string;
    email: string | null;
    status: Status;
    organization_name: string | null;
  }[];
  deals: Deal[];
}

export interface Meta {
  stages: { key: Stage; label: string; default_probability: number; open: boolean }[];
  today: string;
  version: string;
}

export type DeleteImpact =
  | { kind: "organization"; name: string; contacts: number; deals: number }
  | { kind: "contact"; name: string; deals: number; activities: number }
  | { kind: "deal"; name: string; activities: number }
  | { kind: "activity"; name: string };
