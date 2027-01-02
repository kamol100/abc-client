export interface VideoStatsSummary {
  views: number;
  viewers: number;
  tenants: number;
  watched_seconds: number;
}

export interface TutorialStatsRow {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  status: string;
  duration_seconds: number | null;
  views: number;
  viewers: number;
  tenants: number;
  watched_seconds: number;
  average_seconds: number;
  completion_rate: number;
  last_watched_at: string | null;
}

export interface TenantStatsRow {
  key: string;
  company_uuid: string | null;
  company_name: string | null;
  reseller_name: string | null;
  viewers: number;
  views: number;
  videos: number;
  watched_seconds: number;
  last_watched_at: string | null;
}

export interface ViewerStatsRow {
  key: string;
  staff_name: string | null;
  username: string | null;
  company_uuid: string | null;
  company_name: string | null;
  reseller_name: string | null;
  videos: number;
  completed_videos: number;
  views: number;
  watched_seconds: number;
  last_watched_at: string | null;
}
