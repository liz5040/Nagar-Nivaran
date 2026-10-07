import { useState, useRef, useEffect } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { ReportSchema } from '../types/report';
import { enqueueReport, syncQueuedReports, recoverStuckSyncs } from '../lib/offlineQueue';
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

export default function ReportIssueScreen() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-detect location on mount
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setLocationLoading(false);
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

      <label className="report-screen__label">Location</label>
      <div className="report-screen__location">
        {locationLoading
          ? 'Detecting location…'
          : location
          ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
          : 'Location unavailable'}
      </div>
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
