/**
 * notificationService.ts
 * Handles Web Notifications API for Nagar Nivaran citizen status alerts.
 * Purely frontend — no backend dependency.
 */

import type { ReportSchema } from '../types/report';

const LAST_KNOWN_KEY = 'nagar-nivaran:last-known-status';
const UNREAD_KEY     = 'nagar-nivaran:unread-notifications';

// ─── Status → notification content ──────────────────────────────────────────

interface NotifConfig {
  title: string;
  body:  (issueType: string, location?: string) => string;
  tag:   string;
}

const STATUS_NOTIF: Record<string, NotifConfig> = {
  ASSIGNED: {
    title: '👷 Complaint Assigned to Officer',
    body:  (t, l) => `Your ${t} complaint${l ? ` at ${l}` : ''} has been assigned to a field officer.`,
    tag:   'assigned',
  },
  IN_PROGRESS: {
    title: '🔧 Repair Work Has Started',
    body:  (t, l) => `Field crew started working on your ${t}${l ? ` at ${l}` : ''}. Check progress in My Complaints.`,
    tag:   'in-progress',
  },
  RESOLVED: {
    title: '✅ Issue Marked as Resolved — Action Required',
    body:  (t, l) => `The authority completed work on your ${t}${l ? ` at ${l}` : ''}. Please verify and confirm resolution.`,
    tag:   'resolved',
  },
  AI_VERIFIED: {
    title: '🤖 AI Verification Complete',
    body:  (t) => `Your ${t} complaint has been verified by the AI detection system and routed to the correct department.`,
    tag:   'ai-verified',
  },
  REOPENED: {
    title: '🔄 Complaint Reopened',
    body:  (t) => `Your ${t} complaint has been reopened and is queued for review.`,
    tag:   'reopened',
  },
  CONFLICT: {
    title: '⚠️ Complaint Flagged for Review',
    body:  (t) => `Your ${t} complaint has been flagged for manual jurisdictional review.`,
    tag:   'conflict',
  },
};

// ─── Permission helpers ──────────────────────────────────────────────────────

export function notificationsSupported(): boolean {
  return 'Notification' in window;
}

export function getPermission(): NotificationPermission | 'unsupported' {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestPermission(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied')  return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

// ─── Fire a single notification ──────────────────────────────────────────────

export function fireNotification(
  reportId:  string,
  issueType: string,
  newStatus: string,
  location?: string,
): void {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;

  const config = STATUS_NOTIF[newStatus];
  if (!config) return;

  try {
    const n = new Notification(config.title, {
      body:  config.body(issueType, location),
      icon:  '/favicon.ico',
      badge: '/favicon.ico',
      tag:   `nn-${config.tag}-${reportId}`,
    });

    n.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('nn:notification-clicked', { detail: { reportId } }));
      n.close();
    };

    setTimeout(() => { try { n.close(); } catch {} }, 10_000);
  } catch (err) {
    console.warn('[NN] Notification failed:', err);
  }
}

// ─── Unread badge counter ────────────────────────────────────────────────────

export function getUnreadCount(): number {
  try {
    return parseInt(localStorage.getItem(UNREAD_KEY) || '0', 10);
  } catch {
    return 0;
  }
}

export function incrementUnread(): void {
  try {
    const cur = getUnreadCount();
    localStorage.setItem(UNREAD_KEY, String(cur + 1));
    window.dispatchEvent(new CustomEvent('nn:unread-changed'));
  } catch {}
}

export function clearUnread(): void {
  try {
    localStorage.setItem(UNREAD_KEY, '0');
    window.dispatchEvent(new CustomEvent('nn:unread-changed'));
  } catch {}
}

// ─── Last-known-status diff ───────────────────────────────────────────────────

function readLastKnown(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LAST_KNOWN_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeLastKnown(map: Record<string, string>): void {
  try {
    localStorage.setItem(LAST_KNOWN_KEY, JSON.stringify(map));
  } catch {}
}

export interface SmsLogEntry {
  id: string;
  phone: string;
  title: string;
  body: string;
  sentAt: string;
}

const SMS_LOGS_KEY = 'nagar-nivaran:sms-logs';

export function getSmsLogs(): SmsLogEntry[] {
  try {
    const raw = localStorage.getItem(SMS_LOGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Sends an SMS notification to the citizen's registered phone number.
 * Logs to localStorage and dispatches 'nn:sms-received' for frontend UI toast.
 */
export async function sendSmsNotification(
  phone: string,
  title: string,
  body: string
): Promise<void> {
  const entry: SmsLogEntry = {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phone,
    title,
    body,
    sentAt: new Date().toISOString(),
  };

  try {
    const logs = getSmsLogs();
    logs.unshift(entry);
    localStorage.setItem(SMS_LOGS_KEY, JSON.stringify(logs.slice(0, 50)));
  } catch {}

  // Dispatch frontend event so Layout or any view can render a live SMS toast
  try {
    window.dispatchEvent(new CustomEvent('nn:sms-received', { detail: entry }));
  } catch {}

  // Attempt backend POST if backend route exists (fail-safe)
  try {
    fetch('/api/notify-sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, title, body }),
    }).catch(() => {});
  } catch {}
}

/**
 * Call this whenever the reports list is refreshed.
 * Compares each report's current status against the last-known snapshot,
 * sends SMS notification for any status that advanced, then saves the new snapshot.
 */
export function detectAndNotify(reports: ReportSchema[], citizenPhone?: string): void {
  const lastKnown = readLastKnown();
  const updated: Record<string, string> = {};
  let changed = false;

  // Determine citizen phone if not explicitly provided
  let phone = citizenPhone;
  if (!phone) {
    try {
      const citizenRaw = localStorage.getItem('nn:current-citizen');
      if (citizenRaw) {
        const parsed = JSON.parse(citizenRaw);
        phone = parsed?.phone;
      }
      if (!phone) {
        phone = localStorage.getItem('nagar-nivaran:user-phone') || undefined;
      }
    } catch {}
  }

  for (const r of reports) {
    const current = r.stage || r.syncStatus || 'queued';
    const prev    = lastKnown[r.id];
    updated[r.id] = current;

    if (prev && prev !== current) {
      const loc = r.location?.address;
      // Send SMS to registered number instead of browser notification
      if (phone) {
        const smsTitle = `Issue Updated: ${r.issueType}`;
        const smsBody = `Your complaint #${r.id.slice(0, 8).toUpperCase()} status is now ${current}${loc ? ` at ${loc}` : ''}. Track progress in Nagar Nivaran Portal.`;
        sendSmsNotification(phone, smsTitle, smsBody);
      }
      incrementUnread();
      changed = true;
    }
  }

  if (changed || Object.keys(lastKnown).length !== reports.length) {
    writeLastKnown(updated);
  }
}

