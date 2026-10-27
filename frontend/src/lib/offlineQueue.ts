import type { ReportSchema } from '../types/report';
import { sendSmsNotification } from './notificationService';

const QUEUE_KEY = 'nagar-nivaran:report-queue';
const ALL_REPORTS_KEY = 'nagar-nivaran:all-reports';

function readStorage<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeStorage<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn('LocalStorage quota limit reached, compressing payload:', e);
    try {
      // Strip large image payloads from older reports to preserve tickets & metadata
      const pruned = data.map((item: any, idx) => {
        if (idx > 2 && item.imageBase64) {
          return { ...item, imageBase64: '' };
        }
        return item;
      });
      localStorage.setItem(key, JSON.stringify(pruned));
    } catch (e2) {
      console.error('Secondary storage error:', e2);
    }
  }
}

export function getAllReports(): ReportSchema[] {
  // Read both all-reports and legacy queue to guarantee backwards compatibility
  const all = readStorage<ReportSchema>(ALL_REPORTS_KEY);
  const queue = readStorage<ReportSchema>(QUEUE_KEY);

  const map = new Map<string, ReportSchema>();
  for (const r of all) {
    // Self-heal: If citizen already confirmed resolution, stage must be RESOLVED
    if (r.citizenConfirmed && !r.citizenReopened && r.stage !== 'RESOLVED') {
      r.stage = 'RESOLVED';
    }
    map.set(r.id, r);
  }

  for (const r of queue) {
    if (!map.has(r.id)) {
      if (r.citizenConfirmed && !r.citizenReopened && r.stage !== 'RESOLVED') {
        r.stage = 'RESOLVED';
      }
      map.set(r.id, r);
    } else {
      const prev = map.get(r.id)!;
      // prev (from all-reports) is the authoritative record updated by official authority/citizen workflows.
      // Spread prev OVER r so stale queue snapshots never clobber updated stages or citizen sign-offs.
      map.set(r.id, {
        ...r,
        ...prev,
        stage: prev.citizenConfirmed && !prev.citizenReopened ? 'RESOLVED' : prev.stage || r.stage,
        // Guarantee photos are preserved
        imageBase64: prev.imageBase64 || r.imageBase64 || '',
        afterPhotoBase64: prev.afterPhotoBase64 || r.afterPhotoBase64,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function saveReport(report: ReportSchema): void {
  const all = readStorage<ReportSchema>(ALL_REPORTS_KEY);
  const index = all.findIndex((r) => r.id === report.id);
  if (index >= 0) {
    all[index] = report;
  } else {
    all.unshift(report);
  }
  writeStorage(ALL_REPORTS_KEY, all);

  // Keep queue synchronized so it never retains stale stage snapshots
  const queue = readStorage<ReportSchema>(QUEUE_KEY);
  const qIdx = queue.findIndex((r) => r.id === report.id);
  if (qIdx >= 0) {
    queue[qIdx] = { ...queue[qIdx], ...report };
    writeStorage(QUEUE_KEY, queue);
  }

  try {
    window.dispatchEvent(new CustomEvent('nn:reports-updated'));
  } catch {}
}

export function enqueueReport(report: ReportSchema): void {
  // Save in permanent record
  saveReport(report);

  // Add to sync queue
  const queue = readStorage<ReportSchema>(QUEUE_KEY);
  const existing = queue.findIndex((r) => r.id === report.id);
  if (existing >= 0) {
    queue[existing] = report;
  } else {
    queue.push(report);
  }
  writeStorage(QUEUE_KEY, queue);
  try {
    window.dispatchEvent(new CustomEvent('nn:reports-updated'));
  } catch {}
}

export function getQueuedReports(): ReportSchema[] {
  return getAllReports();
}

export function updateReportStatus(id: string, syncStatus: ReportSchema['syncStatus']): void {
  const all = getAllReports();
  const target = all.find((r) => r.id === id);
  if (target) {
    target.syncStatus = syncStatus;
    writeStorage(ALL_REPORTS_KEY, all);
    // Send SMS when the report is verified (if we have the citizen's phone)
    if (syncStatus === 'synced') {
      const phone = localStorage.getItem('nagar-nivaran:user-phone');
      if (phone) {
        const smsTitle = `🔔 ${target.issueType} – AI_VERIFIED`;
        const smsBody = `Your complaint ${id} has been AI verified.`;
        sendSmsNotification(phone, smsTitle, smsBody);
      }
    }
  }

  const queue = readStorage<ReportSchema>(QUEUE_KEY);
  const qTarget = queue.find((r) => r.id === id);
  if (qTarget) {
    qTarget.syncStatus = syncStatus;
    writeStorage(QUEUE_KEY, queue);
  }
}

export function recoverStuckSyncs(): void {
  const queue = readStorage<ReportSchema>(QUEUE_KEY);
  let changed = false;
  for (const r of queue) {
    if (r.syncStatus === 'syncing') {
      r.syncStatus = 'queued';
      changed = true;
    }
  }
  if (changed) writeStorage(QUEUE_KEY, queue);
}

let isSyncing = false;

export async function syncQueuedReports(
  submitFn?: (report: ReportSchema) => Promise<void>
): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;
  try {
    const queue = readStorage<ReportSchema>(QUEUE_KEY).filter(
      (r) => r.syncStatus === 'queued' || r.syncStatus === 'failed'
    );

    for (const report of queue) {
      updateReportStatus(report.id, 'syncing');
      try {
        if (submitFn) {
          await submitFn(report);
        } else {
          const res = await fetch('http://localhost:8003/test/add-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              issue_type: report.issueType,
              lat: report.location.latitude,
              lon: report.location.longitude,
              road_segment_id: report.gisJurisdiction?.road?.road_segment_id,
              road_name: report.gisJurisdiction?.road?.road_name,
              status: report.stage || 'REPORTED',
              stage: report.stage || 'REPORTED',
              description: report.description,
            }),
            signal: AbortSignal.timeout(6000),
          });
          if (!res.ok) throw new Error('Sync endpoint failed');
        }
        updateReportStatus(report.id, 'synced');
        // Remove from pending queue once synced
        const remaining = readStorage<ReportSchema>(QUEUE_KEY).filter((r) => r.id !== report.id);
        writeStorage(QUEUE_KEY, remaining);
      } catch (err) {
        console.warn('Sync attempt deferred:', err);
        // If server is not responding, leave queued for retry
        updateReportStatus(report.id, 'queued');
      }
    }
  } finally {
    isSyncing = false;
  }
}