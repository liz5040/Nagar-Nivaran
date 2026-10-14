import type { DuplicateCheckResult, DuplicateMatchItem } from '../types/report';
import { getAllReports } from './offlineQueue';

const GIS_BASE_URL = 'http://localhost:8003';

/**
 * Calculates great-circle distance between two GPS coordinates in meters.
 * Used as an offline/fallback duplicate detection engine.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radius of Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface CheckDuplicateParams {
  issueType: string;
  lat: number;
  lon: number;
  radiusM?: number; // default 50m
  days?: number;    // default 30 days
}

/**
 * Queries Megha's GIS duplicate matching service (:8003/match).
 * If the service is unreachable or offline, falls back to local Indexed/LocalStorage reports.
 */
export async function checkDuplicates({
  issueType,
  lat,
  lon,
  radiusM = 50,
  days = 30,
}: CheckDuplicateParams): Promise<DuplicateCheckResult> {
  const cleanIssueType = (issueType || '').trim();
  if (!cleanIssueType || typeof lat !== 'number' || typeof lon !== 'number') {
    return {
      is_duplicate: false,
      radius_m: radiusM,
      days,
      matches: [],
    };
  }

  // 1. Primary: Query Megha's PostGIS GIS duplicate match endpoint (:8003/match)
  try {
    const res = await fetch(`${GIS_BASE_URL}/match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        issue_type: cleanIssueType,
        lat,
        lon,
        radius_m: radiusM,
        days,
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (res.ok) {
      const data = await res.json();
      return {
        is_duplicate: Boolean(data.is_duplicate),
        radius_m: data.radius_m ?? radiusM,
        days: data.days ?? days,
        matches: Array.isArray(data.matches) ? data.matches : [],
      };
    }
  } catch (err) {
    console.warn('GIS /match endpoint offline, checking local device reports:', err);
  }

  // 2. Offline Fallback: Scan locally recorded reports in device storage
  try {
    const localReports = getAllReports();
    const cutoffTime = Date.now() - days * 24 * 60 * 60 * 1000;
    const targetType = cleanIssueType.toLowerCase();

    const matches: DuplicateMatchItem[] = [];

    for (const r of localReports) {
      if (!r.location?.latitude || !r.location?.longitude) continue;
      if ((r.issueType || '').toLowerCase() !== targetType) continue;

      const reportTime = new Date(r.createdAt).getTime();
      if (!isNaN(reportTime) && reportTime < cutoffTime) continue;

      const dist = calculateDistanceMeters(
        lat,
        lon,
        r.location.latitude,
        r.location.longitude
      );

      if (dist <= radiusM) {
        matches.push({
          id: r.id,
          issue_type: r.issueType,
          created_at: r.createdAt,
          lat: r.location.latitude,
          lon: r.location.longitude,
          distance_m: dist,
        });
      }
    }

    matches.sort((a, b) => a.distance_m - b.distance_m);

    return {
      is_duplicate: matches.length > 0,
      radius_m: radiusM,
      days,
      matches: matches.slice(0, 10),
    };
  } catch (localErr) {
    console.error('Local duplicate check fallback error:', localErr);
    return {
      is_duplicate: false,
      radius_m: radiusM,
      days,
      matches: [],
    };
  }
}
