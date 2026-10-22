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
}

export interface GISCriticalPOI {
  name?: string | null;
  type?: string | null;
  distance_m?: number | null;
}

export interface GISContextResult {
  lat: number;
  lon: number;
  road?: GISRoadContext | null;
  nearest_critical_poi?: GISCriticalPOI | null;
  is_critical_zone: boolean;
}

export interface GISJurisdictionResult {
  local_body?: string;
  local_body_ml?: string;
  body_type?: string;
  lsgi_code?: string;
  district?: string;
  ward?: GISWard | string | null;
  locality?: string;
  formatted_address?: string;
  road?: GISRoadContext | null;
  nearest_critical_poi?: GISCriticalPOI | null;
  is_critical_zone?: boolean;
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
