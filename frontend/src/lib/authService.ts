import { DEMO_OFFICERS, type OfficerUser } from '../types/officer';
import type { ReportSchema, AuditEntry, WorkOrder, JurisdictionConflict, ConflictReason } from '../types/report';
import { getAllReports, saveReport } from './offlineQueue';

const OFFICER_AUTH_KEY    = 'nagar-nivaran:current-officer';
const WORK_ORDERS_KEY     = 'nagar-nivaran:work-orders';
const CONFLICTS_KEY       = 'nagar-nivaran:conflicts';

// ─── Officer Session ───────────────────────────────────────────────────────

export function getCurrentOfficer(): OfficerUser | null {
  try {
    const raw = localStorage.getItem(OFFICER_AUTH_KEY);
    return raw ? (JSON.parse(raw) as OfficerUser) : null;
  } catch {
    return null;
  }
}

export function setCurrentOfficer(officer: OfficerUser | null): void {
  try {
    if (officer) {
      localStorage.setItem(OFFICER_AUTH_KEY, JSON.stringify(officer));
    } else {
      localStorage.removeItem(OFFICER_AUTH_KEY);
    }
    window.dispatchEvent(new CustomEvent('nn:officer-auth-changed', { detail: officer }));
  } catch (err) {
    console.error('Failed to persist officer session:', err);
  }
}

export function loginOfficerByCredentials(
  email: string,
  password: string
): { success: boolean; error?: string; officer?: OfficerUser } {
  const normalizedEmail = email.trim().toLowerCase();
  const matched = DEMO_OFFICERS.find((o) => o.email.toLowerCase() === normalizedEmail);

  if (!matched) {
    return { success: false, error: 'Invalid Official Email. Try using one of the Quick Demo Personas below.' };
  }
  if (password.length < 3) {
    return { success: false, error: 'Please enter a valid password (minimum 3 characters).' };
  }
  setCurrentOfficer(matched);
  return { success: true, officer: matched };
}

export function loginAsDemoOfficer(officerId: string): OfficerUser | null {
  const found = DEMO_OFFICERS.find((o) => o.id === officerId);
  if (found) { setCurrentOfficer(found); return found; }
  return null;
}

export function logoutOfficer(): void {
  setCurrentOfficer(null);
}

// ─── Audit Trail ────────────────────────────────────────────────────────────

function makeAuditEntry(
  officer: OfficerUser,
  action: string,
  note?: string,
  extra?: Partial<AuditEntry>
): AuditEntry {
  return {
    timestamp: new Date().toISOString(),
    officerId: officer.id,
    officerName: officer.name,
    department: officer.department,
    action,
    note,
    ...extra,
  };
}

// ─── Work Orders ────────────────────────────────────────────────────────────

export function getAllWorkOrders(): WorkOrder[] {
  try {
    const raw = localStorage.getItem(WORK_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as WorkOrder[]) : [];
  } catch { return []; }
}

export function saveWorkOrder(wo: WorkOrder): void {
  const all = getAllWorkOrders();
  const idx = all.findIndex((w) => w.id === wo.id);
  if (idx >= 0) { all[idx] = wo; } else { all.unshift(wo); }
  localStorage.setItem(WORK_ORDERS_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent('nn:workorders-updated'));
}

export function createWorkOrder(
  report: ReportSchema,
  officer: OfficerUser,
  description: string,
  contractor?: string,
  scheduledDate?: string
): WorkOrder {
  const wo: WorkOrder = {
    id: `WO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    reportId: report.id,
    createdAt: new Date().toISOString(),
    createdBy: officer.name,
    department: officer.department,
    status: 'OPEN',
    description,
    assignedContractor: contractor,
    scheduledDate,
  };
  saveWorkOrder(wo);
  return wo;
}

// ─── Jurisdiction Conflicts ──────────────────────────────────────────────────

export function getAllConflicts(): JurisdictionConflict[] {
  try {
    const raw = localStorage.getItem(CONFLICTS_KEY);
    return raw ? (JSON.parse(raw) as JurisdictionConflict[]) : [];
  } catch { return []; }
}

export function saveConflict(c: JurisdictionConflict): void {
  const all = getAllConflicts();
  const idx = all.findIndex((x) => x.reportId === c.reportId);
  if (idx >= 0) { all[idx] = c; } else { all.unshift(c); }
  localStorage.setItem(CONFLICTS_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent('nn:conflicts-updated'));
}

// ─── Report Status Actions ──────────────────────────────────────────────────

/** Accept an issue into this officer's workload */
export function acceptIssue(reportId: string, officer: OfficerUser, note?: string): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const entry = makeAuditEntry(officer, 'ACCEPTED', note || 'Issue accepted into department workload');
  const updated: ReportSchema = {
    ...target,
    stage: 'ASSIGNED',
    syncStatus: 'synced',
    assignedOfficerId: officer.id,
    assignedOfficerName: officer.name,
    assignedDept: officer.department,
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return updated;
}

/** Reassign to a different department */
export function reassignIssue(
  reportId: string,
  officer: OfficerUser,
  toDept: string,
  reason: string
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const entry = makeAuditEntry(officer, 'REASSIGNED', reason, {
    fromDept: officer.department,
    toDept,
  });
  const updated: ReportSchema = {
    ...target,
    stage: 'ROUTED',
    syncStatus: 'synced',
    assignedDept: toDept,
    ragRouting: target.ragRouting
      ? { ...target.ragRouting, department_type: toDept as any, reasoning: `Reassigned by ${officer.name}: ${reason}` }
      : target.ragRouting,
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return updated;
}

/** Flag a jurisdiction conflict */
export function flagConflict(
  reportId: string,
  officer: OfficerUser,
  reason: ConflictReason,
  note: string
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const conflict: JurisdictionConflict = {
    reportId,
    flaggedAt: new Date().toISOString(),
    flaggedBy: officer.name,
    flaggedByDept: officer.department,
    reason,
    note,
  };
  saveConflict(conflict);

  const entry = makeAuditEntry(officer, 'CONFLICT_FLAGGED', note);
  const updated: ReportSchema = {
    ...target,
    stage: 'CONFLICT',
    conflictFlag: conflict,
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return updated;
}

/** Create work order and link to report */
export function assignWorkOrderToReport(
  reportId: string,
  officer: OfficerUser,
  description: string,
  contractor?: string,
  scheduledDate?: string
): { report: ReportSchema; workOrder: WorkOrder } | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const wo = createWorkOrder(target, officer, description, contractor, scheduledDate);

  const entry = makeAuditEntry(officer, 'WORK_ORDER_CREATED', description, { workOrderId: wo.id });
  const updated: ReportSchema = {
    ...target,
    stage: 'ASSIGNED',
    syncStatus: 'synced',
    workOrderId: wo.id,
    assignedOfficerId: officer.id,
    assignedOfficerName: officer.name,
    assignedDept: officer.department,
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return { report: updated, workOrder: wo };
}

/** Mark in progress */
export function markInProgress(reportId: string, officer: OfficerUser, note?: string): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  // Also update the linked work order if any
  if (target.workOrderId) {
    const wo = getAllWorkOrders().find((w) => w.id === target.workOrderId);
    if (wo) saveWorkOrder({ ...wo, status: 'IN_PROGRESS' });
  }

  const entry = makeAuditEntry(officer, 'IN_PROGRESS', note || 'Work commenced on site');
  const updated: ReportSchema = {
    ...target,
    stage: 'IN_PROGRESS',
    syncStatus: 'synced',
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return updated;
}

/** Mark resolved with optional after-photo and CV repair verification */
export function markResolved(
  reportId: string,
  officer: OfficerUser,
  note: string,
  afterPhotoBase64?: string,
  cvRepairVerification?: ReportSchema['cvRepairVerification']
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  // Mark work order completed
  if (target.workOrderId) {
    const wo = getAllWorkOrders().find((w) => w.id === target.workOrderId);
    if (wo) saveWorkOrder({ ...wo, status: 'COMPLETED', completedAt: new Date().toISOString(), afterPhotoBase64 });
  }

  const entry = makeAuditEntry(officer, 'RESOLVED', note);
  const updated: ReportSchema = {
    ...target,
    stage: 'RESOLVED',
    syncStatus: 'synced',
    resolvedAt: new Date().toISOString(),
    afterPhotoBase64: afterPhotoBase64 || target.afterPhotoBase64,
    cvRepairVerification: cvRepairVerification || target.cvRepairVerification || null,
    audit: [...(target.audit || []), entry],
  };
  saveReport(updated);
  return updated;
}

/** Legacy compatibility — used by older parts of the codebase */
export function updateReportOfficialStatus(
  reportId: string,
  newStage: 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED',
  officerRemarks?: string,
  _workOrderId?: string,
  _reassignedDept?: 'LSGD' | 'PWD' | 'KSEB' | 'KWA'
): ReportSchema | null {
  const officer = getCurrentOfficer();
  if (!officer) return null;

  if (newStage === 'ASSIGNED') return acceptIssue(reportId, officer, officerRemarks);
  if (newStage === 'IN_PROGRESS') return markInProgress(reportId, officer, officerRemarks);
  if (newStage === 'RESOLVED') return markResolved(reportId, officer, officerRemarks || 'Resolved');
  return null;
}
