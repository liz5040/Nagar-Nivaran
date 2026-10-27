import { type CitizenUser, DEMO_CITIZENS } from '../types/citizen';
import { getAllReports, saveReport } from './offlineQueue';
import type { ReportSchema, AuditEntry } from '../types/report';

const CITIZEN_STORAGE_KEY = 'nn:current-citizen';

/** Get the currently logged-in citizen */
export function getCurrentCitizen(): CitizenUser | null {
  try {
    const raw = localStorage.getItem(CITIZEN_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as CitizenUser;
    }
  } catch {}
  // Default to Aishwarya S. (Demo Citizen) so the dashboard works out of the box
  const def = DEMO_CITIZENS[0];
  try {
    localStorage.setItem(CITIZEN_STORAGE_KEY, JSON.stringify(def));
  } catch {}
  return def;
}

/** Set the active citizen and notify listeners */
export function setCurrentCitizen(citizen: CitizenUser | null): void {
  try {
    if (citizen) {
      localStorage.setItem(CITIZEN_STORAGE_KEY, JSON.stringify(citizen));
    } else {
      localStorage.removeItem(CITIZEN_STORAGE_KEY);
    }
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent('nn:citizen-auth-changed', { detail: citizen }));
  } catch {}
}

export function logoutCitizen(): void {
  setCurrentCitizen(null);
}

export function loginCitizen(citizen: CitizenUser): void {
  setCurrentCitizen(citizen);
}

/** Citizen confirms the resolution and submits star rating & feedback */
export function confirmResolution(
  reportId: string,
  citizen: CitizenUser,
  rating: number,
  feedback: string
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const auditEntry: AuditEntry = {
    timestamp: new Date().toISOString(),
    officerId: citizen.id,
    officerName: citizen.name,
    department: 'Citizen Verification',
    action: 'CITIZEN_CONFIRMED',
    note: `Rating: ${rating}/5★. Feedback: "${feedback || 'Resolution verified by citizen'}"`,
  };

  const updated: ReportSchema = {
    ...target,
    stage: 'RESOLVED',
    citizenConfirmed: true,
    citizenRating: rating,
    citizenFeedback: feedback,
    citizenConfirmedAt: new Date().toISOString(),
    audit: [...(target.audit || []), auditEntry],
  };

  saveReport(updated);
  return updated;
}

/** Citizen rejects the fix and reopens the complaint */
export function reopenComplaint(
  reportId: string,
  citizen: CitizenUser,
  reason: string
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const auditEntry: AuditEntry = {
    timestamp: new Date().toISOString(),
    officerId: citizen.id,
    officerName: citizen.name,
    department: 'Citizen Verification',
    action: 'CITIZEN_REOPENED',
    note: `Complaint Reopened: "${reason}"`,
  };

  const updated: ReportSchema = {
    ...target,
    stage: 'REOPENED',
    citizenReopened: true,
    citizenReopenReason: reason,
    citizenReopenedAt: new Date().toISOString(),
    citizenConfirmed: false,
    audit: [...(target.audit || []), auditEntry],
  };

  saveReport(updated);
  return updated;
}

/** Ensure sample report exists so citizen can test resolution verification */
export function seedResolvedDemoReport(citizen: CitizenUser): void {
  const reports = getAllReports();
  const existing = reports.find((r) => r.id === 'demo-resolved-report-01');
  if (existing) {
    if (existing.citizenId !== citizen.id) {
      existing.citizenId = citizen.id;
      existing.citizenName = citizen.name;
      existing.citizenPhone = citizen.phone;
      saveReport(existing);
    }
    return;
  }

  // Seed high quality demo resolved report
  const demoResolved: ReportSchema = {
    id: 'demo-resolved-report-01',
    imageBase64: '',
    location: {
      latitude: 9.96518,
      longitude: 76.40959,
      address: 'SH 41 Corridor near Pannikuzhy Junction, Puthencruz',
    },
    issueType: 'Pothole',
    description: 'Deep road crater causing heavy vehicle congestion near Puthencruz junction.',
    createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    syncStatus: 'synced',
    stage: 'RESOLVED',
    citizenId: citizen.id,
    citizenName: citizen.name,
    citizenPhone: citizen.phone,
    assignedOfficerName: 'Er. Anjali Menon (EE PWD)',
    assignedDept: 'PWD',
    workOrderId: 'WO-2026-PWD-084',
    resolvedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    cvAnalysis: {
      detected: true,
      issue_type: 'Pothole',
      confidence: 0.96,
      severity: 'HIGH',
      area_percentage: 18.5,
      boxes_count: 1,
    },
    gisJurisdiction: {
      local_body: 'Vadavukode-Puthencruz Grama Panchayat',
      district: 'Ernakulam',
      ward: { ward_number: '04', ward_name: 'Pannikuzhy' },
      road: {
        road_name: 'Puthencruz - Kolenchery Corridor (SH 41)',
        agency_owner: 'Kerala PWD (Roads Wing)',
        importance: 'major',
      },
      is_critical_zone: true,
    },
    ragRouting: {
      authority: 'Kerala PWD (Roads & Bridges Division)',
      department_type: 'PWD',
      confidence: 'high',
      reasoning: 'State Highway corridor falls under Kerala PWD statutory maintenance jurisdiction.',
      citations: [{ source_doc: 'Kerala Highway Protection Act & PWD Manual 2020' }],
      needs_review: false,
    },
    cvRepairVerification: {
      status: 'VERIFIED',
      verified: true,
      reason: 'Dense bituminous patch fully restored road surface without anomalies.',
      metrics: {
        potholes_before: 1,
        potholes_after: 0,
        similarity_score: 0.94,
        required_similarity: 0.85,
        potholes_cleared: true,
        location_matched: true,
      },
    },
    audit: [
      {
        timestamp: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        officerId: citizen.id,
        officerName: citizen.name,
        department: 'Citizen PWA',
        action: 'REPORTED',
        note: 'Complaint filed via Citizen Grievance Portal',
      },
      {
        timestamp: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
        officerId: 'off-02',
        officerName: 'Er. Anjali Menon',
        department: 'PWD',
        action: 'WORK_ORDER_CREATED',
        note: 'Dispatched emergency cold-mix bitumen patching team under WO-2026-PWD-084',
      },
      {
        timestamp: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        officerId: 'off-02',
        officerName: 'Er. Anjali Menon',
        department: 'PWD',
        action: 'RESOLVED',
        note: 'Pothole excavation completed, sub-base compacted and dense bituminous macadam laid. Road cleared for traffic.',
      },
    ],
  };

  saveReport(demoResolved);
}
