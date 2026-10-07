import type { ReportSchema } from '../types/report';

const STORAGE_KEY = 'nagar-nivaran:report-queue';

function readQueue(): ReportSchema[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ReportSchema[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: ReportSchema[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
}

export function enqueueReport(report: ReportSchema): void {
  const queue = readQueue();
  queue.push(report);
  writeQueue(queue);
}

export function getQueuedReports(): ReportSchema[] {
  return readQueue();
}

export function removeFromQueue(id: string): void {
  writeQueue(readQueue().filter((r) => r.id !== id));
}

export function updateReportStatus(id: string, status: ReportSchema['syncStatus']): void {
  const queue = readQueue();
  const target = queue.find((r) => r.id === id);
  if (target) {
    target.syncStatus = status;
    writeQueue(queue);
  }
}

// Call once on app start. Anything stuck "syncing" means the tab closed
// mid-sync last time — reset it to "queued" so it gets retried.
export function recoverStuckSyncs(): void {
  const queue = readQueue();
  let changed = false;
  for (const r of queue) {
    if (r.syncStatus === 'syncing') {
      r.syncStatus = 'queued';
      changed = true;
    }
  }
  if (changed) writeQueue(queue);
}

// Module-level guard so the page-load sync and the 'online' event
// can't both fire submitFn for the same report at the same time.
let isSyncing = false;

// Call this once connectivity returns (e.g. on the window 'online' event).
// Retries every queued or previously-failed report through submitFn.
export async function syncQueuedReports(
  submitFn: (report: ReportSchema) => Promise<void>
): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;
  try {
    const pending = readQueue().filter(
      (r) => r.syncStatus === 'queued' || r.syncStatus === 'failed'
    );
    for (const report of pending) {
      updateReportStatus(report.id, 'syncing');
      try {
        await submitFn(report);
        removeFromQueue(report.id);
      } catch {
        updateReportStatus(report.id, 'failed');
      }
    }
  } finally {
    isSyncing = false;
  }
}