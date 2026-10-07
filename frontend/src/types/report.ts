// Shared schema — this is the contract the CV, RAG, and GIS modules all build against.
// Keep this file as the single source of truth; changing field names here means
// changing them everywhere downstream, so coordinate with the team before editing.

export type SyncStatus = 'queued' | 'syncing' | 'synced' | 'failed';

export interface ReportLocation {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface ReportSchema {
  id: string;            // client-generated UUID, used for offline dedupe
  imageBase64: string;   // captured/uploaded photo, base64-encoded
  location: ReportLocation;
  issueType: string;     // e.g. "Pothole" — auto-suggested by the CV classifier later, user-editable
  description: string;
  createdAt: string;     // ISO timestamp
  syncStatus: SyncStatus;
}
