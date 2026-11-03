/**
 * apiService.ts
 * Centralized client for the Nagar Nivaran Core Backend API (port 8080).
 * All calls go through the Vite dev-proxy /api -> http://localhost:8080
 */

import type { ReportSchema } from '../types/report';

const BASE = '/api';

// ── Helpers ────────────────────────────────────────────────────────────────

function getAuthHeader(): Record<string, string> {
  const token =
    localStorage.getItem('nagar-nivaran:officer-token') ||
    localStorage.getItem('nagar-nivaran:citizen-token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

// ── Auth ───────────────────────────────────────────────────────────────────

export interface BackendUser {
  id: string;
  role: string;
  agency?: string | null;
  ward_ids?: string | null;
  district?: string | null;
  name: string;
  email?: string | null;
  is_demo: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: BackendUser;
}

/** Officer JWT login */
export async function officerLogin(email: string, password: string): Promise<TokenResponse> {
  return apiPost<TokenResponse>('/auth/login', { email, password });
}

/** Citizen OTP request (simulated - always sends 123456) */
export async function requestCitizenOtp(phone: string): Promise<{ status: string; demo_otp: string }> {
  return apiPost('/auth/citizen/otp/request', { phone });
}

/** Citizen OTP verify - get token */
export async function verifyCitizenOtp(phone: string, otp: string): Promise<TokenResponse> {
  return apiPost<TokenResponse>('/auth/citizen/otp/verify', { phone, otp });
}

// ── Reports ────────────────────────────────────────────────────────────────

export interface AuditLogEntry {
  id: number;
  report_id: string;
  at: string;
  actor_id: string;
  actor_role: string;
  action: string;
  from_value?: string | null;
  to_value?: string | null;
  note?: string | null;
}

export interface WorkOrderEntry {
  id: string;
  report_id: string;
  contractor_name: string;
  estimated_cost: number;
  deadline?: string | null;
  progress_status: string;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BackendReport {
  id: string;
  created_at: string;
  updated_at: string;
  reporter_id?: string | null;
  title: string;
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
  ward_id?: string | null;
  district?: string | null;
  road_name?: string | null;
  road_owner?: string | null;
  issue_type: string;
  cv_confidence?: number | null;
  cv_severity_score?: number | null;
  rag_mandate_agency?: string | null;
  legal_basis?: string | null;
  sla_days?: number | null;
  sla_deadline?: string | null;
  assigned_agency: string;
  routing_reason?: string | null;
  base_severity: string;
  final_severity: string;
  severity_reason?: string | null;
  status: string;
  image_url?: string | null;
  after_image_url?: string | null;
  repair_likelihood?: number | null;
  resolved_by?: string | null;
  resolved_at?: string | null;
  citizen_phone?: string | null;
  audit_logs: AuditLogEntry[];
  work_orders: WorkOrderEntry[];
}

/**
 * Submit a new report to the backend.
 * Sends as multipart/form-data so the image file is uploaded directly.
 */
export async function submitReportToBackend(report: ReportSchema): Promise<BackendReport> {
  const formData = new FormData();

  formData.append('client_id', report.id);
  formData.append('title', report.issueType || 'Civic Issue');
  formData.append('description', report.description || '');
  formData.append('issue_type', report.issueType || 'Pothole');

  if (report.location?.latitude != null) {
    formData.append('lat', String(report.location.latitude));
  }
  if (report.location?.longitude != null) {
    formData.append('lng', String(report.location.longitude));
  }
  const locAccuracy = (report.location as any)?.accuracy;
  if (locAccuracy != null) {
    formData.append('location_accuracy_m', String(locAccuracy));
  }

  const phone = localStorage.getItem('nagar-nivaran:user-phone');
  if (phone) formData.append('citizen_phone', phone);

  const token =
    localStorage.getItem('nagar-nivaran:citizen-token') ||
    localStorage.getItem('nagar-nivaran:officer-token');

  if (report.imageBase64) {
    try {
      const cleanB64 = report.imageBase64.includes(',')
        ? report.imageBase64.split(',')[1]
        : report.imageBase64;
      const byteString = atob(cleanB64);
      const arr = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i++) arr[i] = byteString.charCodeAt(i);
      const blob = new Blob([arr], { type: 'image/jpeg' });
      formData.append('file', blob, `${report.id}.jpg`);
    } catch (e) {
      console.warn('Could not decode image base64 for upload:', e);
    }
  }

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch('/api/reports', {
    method: 'POST',
    headers,
    body: formData,
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.detail || `HTTP ${res.status}`);
  }

  return res.json();
}

/** Fetch all reports for the authenticated citizen */
export async function fetchMyReports(): Promise<BackendReport[]> {
  return apiGet<BackendReport[]>('/reports/mine');
}

/** Fetch all reports for an officer (filtered by RBAC server-side) */
export async function fetchAllReports(params?: {
  status?: string;
  severity?: string;
  district?: string;
  agency?: string;
}): Promise<BackendReport[]> {
  const q = new URLSearchParams();
  if (params?.status) q.set('status', params.status);
  if (params?.severity) q.set('severity', params.severity);
  if (params?.district) q.set('district', params.district);
  if (params?.agency) q.set('agency', params.agency);
  const qs = q.toString();
  return apiGet<BackendReport[]>(`/reports${qs ? '?' + qs : ''}`);
}

/** Get a single report by ID */
export async function fetchReportById(id: string): Promise<BackendReport> {
  return apiGet<BackendReport>(`/reports/${id}`);
}

/** Officer triage: update status / severity / agency */
export async function triageReport(
  id: string,
  update: { status?: string; final_severity?: string; assigned_agency?: string; note?: string }
): Promise<BackendReport> {
  return apiPatch<BackendReport>(`/reports/${id}`, update);
}

/** Officer: create work order for a report */
export async function createWorkOrder(payload: {
  report_id: string;
  contractor_name: string;
  estimated_cost?: number;
  deadline?: string;
}): Promise<WorkOrderEntry> {
  return apiPost<WorkOrderEntry>('/work-orders', payload);
}

/** Officer: resolve a report */
export async function resolveReport(id: string, note?: string): Promise<BackendReport> {
  return apiPost<BackendReport>(`/reports/${id}/resolve`, { note });
}

/** Citizen: reopen a report */
export async function reopenReport(id: string, reason: string): Promise<BackendReport> {
  return apiPost<BackendReport>(`/reports/${id}/reopen`, { reason });
}

/** Backend health check */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch('/health', { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}
