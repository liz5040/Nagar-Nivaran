import { useState, useRef, useEffect } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { ReportSchema, DuplicateCheckResult } from '../types/report';
import { enqueueReport, syncQueuedReports, recoverStuckSyncs } from '../lib/offlineQueue';
import { checkDuplicates } from '../lib/duplicateCheck';
import './ReportIssueScreen.css';

const ISSUE_CATEGORIES = [
  'Pothole',
  'Garbage dumping',
  'Broken streetlight',
  'Water leakage',
  'Illegal waste burning',
];

// Temporary mock submit — replace the body with a real POST to the
// backend once it exists. Used for both the direct-submit path and
// the offline-queue sync path, so there's only one place to swap it.
const submitReport = async (report: ReportSchema): Promise<void> => {
  console.log('submitting report', report.id);
  await new Promise((resolve) => setTimeout(resolve, 500));
  // TODO: replace with a real fetch, e.g.
  // const res = await fetch('/api/reports', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify(report),
  // });
  // if (!res.ok) throw new Error(`Submit failed: ${res.status}`);
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

interface AIDetectionResult {
  analyzing: boolean;
  detected?: boolean;
  issueType?: string;
  confidence?: number;
  areaPercentage?: number;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE';
  error?: string;
}

interface GISLocateResult {
  localBody?: string;
  bodyType?: string;
  district?: string;
}

export default function ReportIssueScreen() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [aiDetection, setAiDetection] = useState<AIDetectionResult | null>(null);
  const [gisInfo, setGisInfo] = useState<GISLocateResult | null>(null);
  const [duplicateLoading, setDuplicateLoading] = useState(false);
  const [duplicateResult, setDuplicateResult] = useState<DuplicateCheckResult | null>(null);
  const [duplicateDismissed, setDuplicateDismissed] = useState(false);
  const [endorsedReportId, setEndorsedReportId] = useState<number | string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check Megha's duplicate match when issue type & location are known
  useEffect(() => {
    if (issueType && location) {
      setDuplicateLoading(true);
      setDuplicateDismissed(false);
      setEndorsedReportId(null);
      checkDuplicates({
        issueType,
        lat: location.latitude,
        lon: location.longitude,
        radiusM: 50,
        days: 30,
      })
        .then((res) => setDuplicateResult(res))
        .catch(() => { })
        .finally(() => setDuplicateLoading(false));
    }
  }, [issueType, location]);

  // Auto-detect location on mount & query GIS service
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setLocation(coords);
        setLocationLoading(false);

        // Try resolving local body from Megha's GIS service (:8003)
        try {
          const res = await fetch('http://localhost:8003/locate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat: coords.latitude, lon: coords.longitude }),
          });
          if (res.ok) {
            const data = await res.json();
            setGisInfo({
              localBody: data.local_body,
              bodyType: data.body_type,
              district: data.district,
            });
          }
        } catch {
          // GIS service offline or not running locally
        }
      },
      () => setLocationLoading(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // On mount: reset any reports stuck mid-sync from a previous session,
  // then try a sync immediately, and again whenever connectivity returns.
  useEffect(() => {
    recoverStuckSyncs();

    const run = () => {
      if (navigator.onLine) {
        console.log('sync triggered');
        syncQueuedReports(submitReport);
      }
    };
    run(); // try once on page load

    const handleOnline = () => {
      setIsOnline(true);
      run();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await fileToBase64(file);
    setImagePreview(base64);
    setErrors((prev) => ({ ...prev, image: '' }));

    // Send image to Jesna's CV service (:8001/detect)
    setAiDetection({ analyzing: true });
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('http://localhost:8001/detect', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setAiDetection({
          analyzing: false,
          detected: data.detected,
          issueType: data.issue_type,
          confidence: data.confidence,
          areaPercentage: data.area_percentage,
          severity: data.severity,
        });
        if (data.detected && data.issue_type === 'Pothole') {
          setIssueType('Pothole');
        }
      } else {
        setAiDetection({ analyzing: false, error: 'Could not analyze image' });
      }
    } catch {
      // CV service offline (falls back gracefully)
      setAiDetection(null);
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!imagePreview) next.image = 'Add a photo of the issue';
    if (!location) next.location = "We couldn't detect your location — try again";
    if (!issueType) next.issueType = 'Select an issue type';
    if (!description.trim()) next.description = 'Add a short description';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const report: ReportSchema = {
      id: crypto.randomUUID(),
      imageBase64: imagePreview!,
      location: location!,
      issueType,
      description: description.trim(),
      createdAt: new Date().toISOString(),
      syncStatus: 'queued',
    };

    if (isOnline) {
      try {
        await submitReport(report);
      } catch {
        // live submit failed — fall back to the offline queue rather than losing the report
        enqueueReport(report);
      }
    } else {
      enqueueReport(report);
    }

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="report-screen report-screen--done">
        <p className="report-screen__done-title">
          {isOnline ? 'Report submitted' : 'Report queued'}
        </p>
        <p className="report-screen__done-body">
          {isOnline
            ? "We've received your report and will route it shortly."
            : "You're offline — this will send automatically once you're back online."}
        </p>
      </div>
    );
  }

  return (
    <form className="report-screen" onSubmit={handleSubmit}>
      <h1 className="report-screen__title">Report an issue</h1>

      <label className="report-screen__label">Photo</label>
      <div className="report-screen__photo-upload" onClick={() => fileInputRef.current?.click()}>
        {imagePreview ? (
          <img src={imagePreview} alt="Selected issue" className="report-screen__photo-preview" />
        ) : (
          <span>Tap to take or upload a photo</span>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoChange}
          hidden
        />
      </div>
      {errors.image && <p className="report-screen__error">{errors.image}</p>}

      {aiDetection && (
        <div className="report-screen__ai-card">
          {aiDetection.analyzing ? (
            <div className="report-screen__ai-card--analyzing">
              ⚡ Analyzing image with YOLO11 model…
            </div>
          ) : aiDetection.detected ? (
            <div>
              <div className="report-screen__ai-header">
                <span className="report-screen__ai-status report-screen__ai-status--detected">
                  ✅ AI Verified: {aiDetection.issueType}
                </span>
                {aiDetection.severity && aiDetection.severity !== 'NONE' && (
                  <span
                    className={`report-screen__severity-badge report-screen__severity-badge--${aiDetection.severity.toLowerCase()}`}
                  >
                    Severity: {aiDetection.severity}
                  </span>
                )}
              </div>
              <div className="report-screen__ai-meta">
                Confidence: {Math.round((aiDetection.confidence || 0) * 100)}% · Defect area:{' '}
                {aiDetection.areaPercentage}% of frame
              </div>
            </div>
          ) : (
            <div className="report-screen__ai-status report-screen__ai-status--none">
              ℹ️ No road defect detected (You can still select a category and submit)
            </div>
          )}
        </div>
      )}

      <label className="report-screen__label">Location</label>
      <div className="report-screen__location">
        {locationLoading
          ? 'Detecting location…'
          : location
            ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
            : 'Location unavailable'}
      </div>
      {gisInfo?.localBody && (
        <div className="report-screen__jurisdiction">
          📍 Jurisdiction: <strong>{gisInfo.localBody}</strong> {gisInfo.district ? `(${gisInfo.district})` : ''}
        </div>
      )}
      {errors.location && <p className="report-screen__error">{errors.location}</p>}

      <label className="report-screen__label" htmlFor="issueType">
        Issue type
      </label>
      <select id="issueType" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
        <option value="">Select a category</option>
        {ISSUE_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <p className="report-screen__hint">
        This will be auto-suggested from your photo once the classifier is connected.
      </p>
      {errors.issueType && <p className="report-screen__error">{errors.issueType}</p>}

      {/* Megha's PostGIS Duplicate Match UI */}
      {issueType && location && (
        <div style={{ margin: '10px 0', padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.82rem' }}>
          {duplicateLoading && <p style={{ margin: 0, color: '#64748b' }}>Checking for duplicate reports nearby…</p>}
          {!duplicateLoading && duplicateResult?.is_duplicate && !duplicateDismissed && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 10, borderRadius: 6, color: '#92400e' }}>
              <strong>⚠️ Similar Issue Reported Nearby ({duplicateResult.matches.length} found)</strong>
              <p style={{ margin: '4px 0 8px', fontSize: '0.78rem' }}>
                A matching {issueType} was reported {duplicateResult.matches[0]?.distance_m}m away. You can upvote the existing ticket or proceed if this is new.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: 4, cursor: 'pointer', fontSize: '0.75rem' }}
                  onClick={() => setEndorsedReportId(duplicateResult.matches[0]?.id)}
                >
                  👍 {endorsedReportId ? `Endorsing #${endorsedReportId}` : 'Upvote Existing (+1)'}
                </button>
                <button
                  type="button"
                  style={{ background: 'transparent', border: '1px solid #cbd5e1', padding: '4px 10px', borderRadius: 4, cursor: 'pointer', fontSize: '0.75rem' }}
                  onClick={() => setDuplicateDismissed(true)}
                >
                  Proceed Anyway
                </button>
              </div>
            </div>
          )}
          {!duplicateLoading && (!duplicateResult?.is_duplicate || duplicateDismissed) && (
            <div style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>✓</span>
              <span>{duplicateDismissed ? 'Filing as separate issue' : 'Verified Unique: No duplicates found within 50m'}</span>
            </div>
          )}
        </div>
      )}

      <label className="report-screen__label" htmlFor="description">
        Description
      </label>
      <textarea
        id="description"
        rows={3}
        placeholder="Describe the issue briefly"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      {errors.description && <p className="report-screen__error">{errors.description}</p>}

      {!isOnline && (
        <div className="report-screen__offline-banner">
          No connection — this report will be queued and sent once you're back online.
        </div>
      )}

      <button type="submit" className="report-screen__submit">
        Submit report
      </button>
    </form>
  );
}
