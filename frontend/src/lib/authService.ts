import { DEMO_OFFICERS, type OfficerUser } from '../types/officer';
import type { ReportSchema } from '../types/report';
import { getAllReports, saveReport } from './offlineQueue';

const OFFICER_AUTH_KEY = 'nagar-nivaran:current-officer';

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

export function loginOfficerByCredentials(email: string, password: string): { success: boolean; error?: string; officer?: OfficerUser } {
  const normalizedEmail = email.trim().toLowerCase();
  const matched = DEMO_OFFICERS.find((o) => o.email.toLowerCase() === normalizedEmail);

  if (!matched) {
    return {
      success: false,
      error: 'Invalid Official Email. Try using one of the Quick Demo Personas below.',
    };
  }

  // Demo password verification (accepts standard demo password or any 4+ char password)
  if (password.length < 3) {
    return {
      success: false,
      error: 'Please enter a valid password (minimum 3 characters).',
    };
  }

  setCurrentOfficer(matched);
  return { success: true, officer: matched };
}

export function loginAsDemoOfficer(officerId: string): OfficerUser | null {
  const found = DEMO_OFFICERS.find((o) => o.id === officerId);
  if (found) {
    setCurrentOfficer(found);
    return found;
  }
  return null;
}

export function logoutOfficer(): void {
  setCurrentOfficer(null);
}

/**
 * Updates an issue status and work-order information from the official dashboard.
 * Propagates changes to the shared offlineQueue store so citizens see real-time updates in "My Reports".
 */
export function updateReportOfficialStatus(
  reportId: string,
  newStage: 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED',
  officerRemarks?: string,
  workOrderId?: string,
  reassignedDept?: 'LSGD' | 'PWD' | 'KSEB' | 'KWA'
): ReportSchema | null {
  const reports = getAllReports();
  const target = reports.find((r) => r.id === reportId);
  if (!target) return null;

  const officer = getCurrentOfficer();
  const officerName = officer?.name || 'Authorized Engineer';

  const updated: ReportSchema = {
    ...target,
    stage: newStage,
    syncStatus: 'synced',
    description: officerRemarks
      ? `${target.description || ''}\n[Official Note by ${officerName}${workOrderId ? ` (${workOrderId})` : ''}: ${officerRemarks}]`
      : target.description,
  };

  // If reassigned department
  if (reassignedDept && updated.ragRouting) {
    updated.ragRouting = {
      ...updated.ragRouting,
      department_type: reassignedDept,
      reasoning: `Department re-assigned to ${reassignedDept} by ${officerName}: ${officerRemarks || 'Jurisdiction transfer.'}`,
    };
  }

  saveReport(updated);
  return updated;
}
