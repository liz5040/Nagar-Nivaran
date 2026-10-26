// Shared schema — Nagar Nivaran core data model
// Preserves complete issue lifecycle with CV verification & GIS jurisdiction.

export type SyncStatus = 'queued' | 'syncing' | 'synced' | 'failed';

export type LifecycleStage =
  | 'REPORTED'
  | 'AI_VERIFIED'
  | 'ROUTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED';

export interface ReportLocation {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface CVAnalysisResult {
  detected: boolean;
  issue_type?: string | null;
  confidence: number; // 0.0 to 1.0 (or percentage)
  area_percentage?: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE';
  boxes_count?: number;
}

export interface GISWard {
  ward_number?: string | number | null;
  ward_name?: string | null;
  ward_name_ml?: string | null;
}

export interface RoadPastIssue {
  id: string | number;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE' | string;
  reported_date: string;
  status: 'RESOLVED' | 'IN_PROGRESS' | 'REPORTED' | string;
  repair_duration_days?: number | null;
  resolved_date?: string | null;
  contractor?: string;
}

export interface RoadAssetHistory {
  road_segment_id: number;
  road_name?: string;
  total_reports: number;
  resolved_count: number;
  pending_count: number;
  avg_repair_days: number;
  timeframe_months: number;
  recurrence_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CHRONIC' | string;
  recurrence_score: number;
  chronic_defect?: boolean;
  summary: string;
  past_issues?: RoadPastIssue[];
}

export interface GISRoadContext {
  road_segment_id?: number | null;
  road_name?: string | null;
  highway_type?: string | null;
  importance?: 'arterial' | 'major' | 'collector' | 'local' | string | null;
  agency_owner?: string | null;
  distance_m?: number | null;
  ref?: string | null;
  snapped_lat?: number | null;
  snapped_lon?: number | null;
  asset_history?: RoadAssetHistory | null;
  source?: string | null;
  osm_id?: string | number | null;
}

export interface GISCriticalPOI {
  name?: string | null;
  type?: string | null;
  distance_m?: number | null;
  category?: 'emergency' | 'education_child_safety' | string | null;
  rationale?: string | null;
}

export interface GISContextResult {
  lat: number;
  lon: number;
  road?: GISRoadContext | null;
  nearest_critical_poi?: GISCriticalPOI | null;
  high_risk_area?: GISCriticalPOI | null;
  asset_history?: RoadAssetHistory | null;
  recurrence_signal?: {
    level: string;
    score: number;
    prior_count: number;
    resolved_count?: number;
    avg_repair_days?: number;
    summary?: string;
  } | null;
  is_critical_zone: boolean;
  is_high_risk_zone?: boolean;
}

export interface GISJurisdictionResult {
  local_body?: string;
  local_body_ml?: string;
  local_body_source?: string;
  body_type?: string;
  lsgi_code?: string;
  district?: string;
  ward?: GISWard | string | null;
  ward_source?: 'polygon' | 'centroid_index' | 'reverse_geocode' | 'fallback' | string | null;
  ward_distance_m?: number | null;
  locality?: string;
  formatted_address?: string;
  road?: GISRoadContext | null;
  nearest_critical_poi?: GISCriticalPOI | null;
  high_risk_area?: GISCriticalPOI | null;
  asset_history?: RoadAssetHistory | null;
  is_critical_zone?: boolean;
  is_high_risk_zone?: boolean;
  gps_accuracy_m?: number | null;
  gps_source?: 'photo_exif' | 'browser_gps' | 'preset' | 'ip_fallback' | string | null;
}

export interface HotspotClusterProps {
  cluster_id: number;
  issue_type: string;
  report_count: number;
  earliest: string | null;
  latest: string | null;
}

export interface HotspotFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lon, lat]
  };
  properties: HotspotClusterProps;
}

export interface HotspotsResponse {
  type: 'FeatureCollection';
  features: HotspotFeature[];
  meta: {
    radius_m: number;
    min_points: number;
    days: number;
    cluster_count: number;
  };
}

export interface DuplicateMatchItem {
  id: number | string;
  issue_type: string;
  created_at: string;
  lat: number;
  lon: number;
  distance_m: number;
}

export interface DuplicateCheckResult {
  is_duplicate: boolean;
  radius_m: number;
  days: number;
  matches: DuplicateMatchItem[];
}

export interface ReportSchema {
  id: string;            // client-generated UUID
  imageBase64: string;   // captured photo base64
  location: ReportLocation;
  issueType: string;     // Pothole, Streetlight, etc.
  description: string;
  createdAt: string;     // ISO timestamp
  syncStatus: SyncStatus;
  stage?: LifecycleStage;
  cvAnalysis?: CVAnalysisResult | null;
  gisJurisdiction?: GISJurisdictionResult | null;
  duplicateCheck?: DuplicateCheckResult | null;
  endorsedReportId?: number | string | null;
  ragRouting?: {
    authority: string;
    department_type: 'LSGD' | 'KSEB' | 'PWD' | 'KWA' | 'OTHER' | 'UNKNOWN';
    confidence: 'high' | 'medium' | 'low';
    reasoning?: string;
    action_plan?: string;
    citations: Array<{
      source_doc?: string;
      section_or_clause?: string;
      quote?: string;
    }>;
    needs_review: boolean;
    engine?: string;
  } | null;
}
