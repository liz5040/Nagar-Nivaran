import { useState, useEffect, useRef, useCallback } from 'react';
import type { View } from '../App';
import { enqueueReport, syncQueuedReports } from '../lib/offlineQueue';
import { checkDuplicates } from '../lib/duplicateCheck';
import {
  resolveFullGISJurisdiction,
  formatWard,
  formatAgencyOwner,
  formatPOIType,
} from '../lib/gisService';
import { queryRagRouting } from '../lib/ragService';
import type { RouteResponse } from '../lib/ragService';
import type {
  ReportSchema,
  CVAnalysisResult,
  GISJurisdictionResult,
  DuplicateCheckResult,
} from '../types/report';
import type { CitizenUser } from '../types/citizen';

interface ReportFormPageProps {
  setView: (v: View) => void;
  citizen?: CitizenUser | null;
}

const ISSUE_TYPES = [
  'Pothole',
  'Road Damage',
  'Waterlogging',
  'Broken Streetlight',
  'Garbage Dumping',
  'Open Drain',
  'Encroachment',
  'Other',
];

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; icon: string }> = {
  LOW:      { color: 'var(--success)', bg: 'var(--success-bg)',  icon: '🟢' },
  MEDIUM:   { color: 'var(--warning)', bg: 'var(--warning-bg)',  icon: '🟡' },
  HIGH:     { color: 'var(--danger)',  bg: 'var(--danger-bg)',   icon: '🔴' },
  CRITICAL: { color: '#C026D3',        bg: 'rgba(192,38,211,.1)', icon: '🚨' },
  NONE:     { color: 'var(--text-muted)', bg: 'var(--bg-surface)', icon: '⚪' },
};

async function compressImageToBase64(file: File, maxWidth = 800, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl.split(',')[1]);
        } else {
          resolve(((e.target?.result as string) || '').split(',')[1]);
        }
      };
      img.onerror = () => {
        resolve(((e.target?.result as string) || '').split(',')[1]);
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

const STEPS = ['Photo & Location', 'Issue Details', 'Review & Submit'];

export default function ReportFormPage({ setView, citizen }: ReportFormPageProps) {
  const [step, setStep]           = useState(0);
  const [submitted, setSubmitted] = useState(false);

  /* Step 1: Photo & Location */
  const [photo, setPhoto]         = useState<File | null>(null);
  const [photoURL, setPhotoURL]   = useState<string>('');
  const [lat, setLat]             = useState<number | null>(null);
  const [lng, setLng]             = useState<number | null>(null);
  const [gpsError, setGpsError]   = useState('');
  const [locating, setLocating]   = useState(false);

  /* AI CV State (Port 8001) */
  const [cvLoading, setCvLoading]   = useState(false);
  const [cvResult, setCvResult]     = useState<CVAnalysisResult | null>(null);
  const [cvError, setCvError]       = useState<string | null>(null);
  const cameraInputRef              = useRef<HTMLInputElement>(null);
  const galleryInputRef             = useRef<HTMLInputElement>(null);
  const videoRef                    = useRef<HTMLVideoElement>(null);
  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [cameraStream, setCameraStream]     = useState<MediaStream | null>(null);

  /* GIS State (Port 8003) */
  const [gisLoading, setGisLoading] = useState(false);
  const [gisResult, setGisResult]   = useState<GISJurisdictionResult | null>(null);

  /* Megha's Duplicate Match State (Port 8003/match) */
  const [duplicateLoading, setDuplicateLoading]     = useState(false);
  const [duplicateResult, setDuplicateResult]       = useState<DuplicateCheckResult | null>(null);
  const [duplicateDismissed, setDuplicateDismissed] = useState(false);
  const [endorsedReportId, setEndorsedReportId]     = useState<number | string | null>(null);
  const [radiusFilter, setRadiusFilter]             = useState(50); // meters (Megha's GIS default)

  /* Step 2: Issue Details */
  const [issueType, setIssueType]     = useState('');
  const [description, setDescription] = useState('');

  /* RAG Statutory Jurisdiction & Routing State (Port 8000) */
  const [ragLoading, setRagLoading]                     = useState(false);
  const [ragResult, setRagResult]                       = useState<RouteResponse | null>(null);
  const [showCitationDetails, setShowCitationDetails]   = useState(false);

  /* Step 3: Submitting */
  const [submitting, setSubmitting]   = useState(false);

  /* ── Auto-detect GPS & Query GIS on Mount ── */
  useEffect(() => {
    fetchCurrentLocation();
  }, []);

  function fetchCurrentLocation() {
    setLocating(true);
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser');
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        setLat(latitude);
        setLng(longitude);
        setLocating(false);
        // Query GIS service
        fetchGIS(latitude, longitude);
      },
      async (err) => {
        console.warn('GPS location error:', err);
        // Try IP-based location fallback so user gets their actual area in Kerala
        try {
          const ipRes = await fetch('https://freeipapi.com/api/json', { signal: AbortSignal.timeout(3000) });
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.latitude && ipData.longitude) {
              setLat(ipData.latitude);
              setLng(ipData.longitude);
              setGpsError('');
              setLocating(false);
              fetchGIS(ipData.latitude, ipData.longitude);
              return;
            }
          }
        } catch {
          // IP fallback offline
        }

        // Fallback to Kerala State capital (Trivandrum) instead of Puthencruz
        const fallbackLat = 8.5241;
        const fallbackLng = 76.9366;
        setLat(fallbackLat);
        setLng(fallbackLng);
        setGpsError('GPS permission denied — please allow location access in your browser');
        setLocating(false);
        fetchGIS(fallbackLat, fallbackLng);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }

  async function fetchGIS(latitude: number, longitude: number) {
    setGisLoading(true);
    try {
      const resData = await resolveFullGISJurisdiction(latitude, longitude);
      setGisResult(resData);
    } catch (err) {
      console.warn('GIS service unreachable:', err);
    } finally {
      setGisLoading(false);
    }
  }

  /* ── Query Megha's Duplicate Match (:8003/match) ── */
  const runDuplicateCheck = useCallback(
    async (type: string, latitude: number, longitude: number, radiusM: number) => {
      if (!type || !latitude || !longitude) return;
      setDuplicateLoading(true);
      try {
        const res = await checkDuplicates({
          issueType: type,
          lat: latitude,
          lon: longitude,
          radiusM,
          days: 30,
        });
        setDuplicateResult(res);
      } catch (err) {
        console.warn('Duplicate check failed:', err);
      } finally {
        setDuplicateLoading(false);
      }
    },
    []
  );

  // Trigger duplicate check whenever issueType or location changes
  useEffect(() => {
    if (issueType && lat && lng) {
      setDuplicateDismissed(false);
      setEndorsedReportId(null);
      runDuplicateCheck(issueType, lat, lng, radiusFilter);
    }
  }, [issueType, lat, lng, radiusFilter, runDuplicateCheck]);

  // Query RAG Statutory Jurisdiction & Legal Routing (:8000)
  useEffect(() => {
    if (issueType) {
      setRagLoading(true);
      queryRagRouting(description || issueType, issueType)
        .then((res) => setRagResult(res))
        .catch(() => {})
        .finally(() => setRagLoading(false));
    }
  }, [issueType, description]);

  /* ── Handle Camera & Gallery Inputs ── */
  useEffect(() => {
    if (showLiveCamera && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch((err) => console.warn('Video play warning:', err));
    }
  }, [showLiveCamera, cameraStream]);

  const openCamera = async () => {
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        setCameraStream(stream);
        setShowLiveCamera(true);
      } else {
        cameraInputRef.current?.click();
      }
    } catch (err) {
      console.warn('Webcam stream unavailable, opening camera file input:', err);
      cameraInputRef.current?.click();
    }
  };

  const stopLiveCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setShowLiveCamera(false);
  };

  const captureLiveSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(async (blob) => {
        if (blob) {
          const file = new File([blob], `live_photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
          setPhoto(file);
          setPhotoURL(URL.createObjectURL(file));
          stopLiveCamera();
          await analyzePhotoWithCV(file);
        }
      }, 'image/jpeg', 0.85);
    }
  };

  /* ── Handle Photo Upload → Run CV Analysis ── */
  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhoto(file);
    setPhotoURL(URL.createObjectURL(file));
    await analyzePhotoWithCV(file);
    // Reset input value so same photo can be re-selected if desired
    e.target.value = '';
  }

  async function analyzePhotoWithCV(fileToAnalyze?: File | null) {
    let fileToSend = fileToAnalyze || photo;
    if (!fileToSend && photoURL) {
      try {
        const resp = await fetch(photoURL);
        const blob = await resp.blob();
        fileToSend = new File([blob], 'captured_road_image.jpg', { type: blob.type || 'image/jpeg' });
      } catch (e) {
        console.warn('Could not extract file from photoURL:', e);
      }
    }

    if (!fileToSend) return;

    setCvResult(null);
    setCvError(null);
    setCvLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', fileToSend);

      // Try localhost:8001, then fallback to explicit 127.0.0.1:8001
      let res: Response | null = null;
      try {
        res = await fetch('http://localhost:8001/detect', {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(15000),
        });
      } catch (netErr) {
        console.warn('localhost:8001 unreachable, trying 127.0.0.1:8001:', netErr);
        const formData2 = new FormData();
        formData2.append('file', fileToSend);
        res = await fetch('http://127.0.0.1:8001/detect', {
          method: 'POST',
          body: formData2,
          signal: AbortSignal.timeout(15000),
        });
      }

      if (!res || !res.ok) {
        throw new Error(`CV Service HTTP ${res?.status || 'network error'}`);
      }

      const data = await res.json();
      const analysis: CVAnalysisResult = {
        detected: !!data.detected,
        issue_type: data.issue_type || (data.detected ? 'Pothole' : null),
        confidence: typeof data.confidence === 'number' ? data.confidence : 0,
        area_percentage: data.area_percentage ?? 0,
        severity: data.severity || (data.detected ? 'MEDIUM' : 'NONE'),
        boxes_count: data.boxes_count ?? (data.detected ? 1 : 0),
      };

      setCvResult(analysis);

      if (analysis.detected && analysis.issue_type) {
        setIssueType(analysis.issue_type);
      } else if (!issueType) {
        setIssueType('Pothole');
      }
    } catch (err: any) {
      console.error('CV analysis error:', err);
      setCvError('Could not reach CV service at port 8001. You can retry below or file the report manually.');
      if (!issueType) setIssueType('Pothole');
    } finally {
      setCvLoading(false);
    }
  }

  /* ── Submit Report ── */
  async function handleSubmit() {
    if (!photo && !photoURL) return;
    setSubmitting(true);
    try {
      let base64 = '';
      if (photo) {
        base64 = await compressImageToBase64(photo);
      } else if (photoURL) {
        try {
          const resp = await fetch(photoURL);
          const blob = await resp.blob();
          const file = new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' });
          base64 = await compressImageToBase64(file);
        } catch (e) {
          console.warn('Could not extract file from photoURL in handleSubmit:', e);
        }
      }

      let finalDescription = description.trim();
      if (endorsedReportId) {
        finalDescription = `[Citizen Endorsement: +1 Priority vote for existing Ticket #${endorsedReportId}] ${finalDescription || 'Confirmed ongoing civic obstruction at this exact location.'}`;
      } else if (!finalDescription) {
        finalDescription = 'Civic infrastructure complaint filed via citizen PWA.';
      }

      const report: ReportSchema = {
        id: crypto.randomUUID(),
        imageBase64: base64,
        location: {
          latitude: lat ?? 9.96518,
          longitude: lng ?? 76.40959,
          address: gisResult?.local_body
            ? `${gisResult.local_body}, ${gisResult.district || 'Kerala'}`
            : undefined,
        },
        issueType: issueType || cvResult?.issue_type || 'Pothole',
        description: finalDescription,
        createdAt: new Date().toISOString(),
        syncStatus: 'synced',
        stage: cvResult?.detected ? 'AI_VERIFIED' : 'REPORTED',
        cvAnalysis: cvResult,
        gisJurisdiction: gisResult,
        duplicateCheck: duplicateResult,
        endorsedReportId: endorsedReportId,
        ragRouting: ragResult,
        citizenId: citizen?.id || null,
        citizenName: citizen?.name || null,
        citizenPhone: citizen?.phone || null,
      };

      enqueueReport(report);

      // Async sync in background
      syncQueuedReports().catch(() => {});

      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  /* ── Success Screen ── */
  if (submitted) {
    const sev = cvResult?.severity && SEVERITY_CONFIG[cvResult.severity]
      ? SEVERITY_CONFIG[cvResult.severity]
      : SEVERITY_CONFIG.MEDIUM;

    return (
      <div className="success-screen" style={{ textAlign: 'center', maxWidth: 480, margin: '0 auto', padding: '32px 16px' }}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>✅</div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
          Report Verified & Filed!
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: 20 }}>
          Your report has been analyzed and mapped to the responsible governing authority.
        </p>

        {/* AI & GIS Summary Card */}
        <div className="card" style={{ textAlign: 'left', marginBottom: 20, padding: 18 }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
            System Evidence Receipt
          </div>

          {/* AI Evidence */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                🤖 AI Verification: {cvResult?.detected ? (cvResult.issue_type || 'Pothole') : 'Civic Observation'}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {cvResult?.detected
                  ? `Confidence: ${Math.round((cvResult.confidence || 0) * 100)}% · Impact: ${cvResult.area_percentage || 0}% frame`
                  : 'Manual submission recorded'}
              </div>
            </div>
            {cvResult?.detected && (
              <span className="badge" style={{ background: sev.bg, color: sev.color }}>
                {sev.icon} {cvResult.severity}
              </span>
            )}
          </div>

          {/* GIS Evidence */}
          <div style={{ paddingTop: 10 }}>
            <div className="flex-between">
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--accent)' }}>
                📍 {gisResult?.local_body || 'Jurisdiction Mapped'}
              </div>
              {gisResult?.ward && (
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--info)' }}>
                  {formatWard(gisResult.ward)}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              {gisResult?.district ? `${gisResult.district} District · ` : ''}
              {gisResult?.body_type?.replace('_', ' ').toUpperCase() || 'LOCAL BODY'}
              {gisResult?.lsgi_code ? ` (Code: ${gisResult.lsgi_code})` : ''}
            </div>
            {gisResult?.road && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-primary)', marginTop: 4, fontWeight: 600 }}>
                🛣️ Snapped Corridor: {gisResult.road.road_name} ({gisResult.road.highway_type}) · {formatAgencyOwner(gisResult.road.agency_owner)}
              </div>
            )}
            {(gisResult?.road?.asset_history || gisResult?.asset_history) &&
              (gisResult.road?.asset_history || gisResult.asset_history)!.total_reports > 0 && (
                <div style={{ fontSize: '0.7rem', color: '#B45309', marginTop: 2, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span>🔄</span>
                  <span>Asset History: {(gisResult.road?.asset_history || gisResult.asset_history)?.summary}</span>
                </div>
              )}
            {gisResult?.is_critical_zone && (
              <div style={{ fontSize: '0.7rem', color: 'var(--danger)', marginTop: 2, fontWeight: 700 }}>
                🚨 High Risk Prone Area Verified
              </div>
            )}
          </div>

          {/* Megha's PostGIS Duplicate Match Evidence */}
          <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)', marginTop: 10 }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: endorsedReportId ? 'var(--primary)' : duplicateResult?.is_duplicate ? 'var(--warning)' : 'var(--success)' }}>
              🛡️ {endorsedReportId ? 'Citizen Endorsement Added' : duplicateResult?.is_duplicate ? 'Duplicate Warning Logged' : 'Duplicate Check: Verified Unique'}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              {endorsedReportId
                ? `Attached priority vote to Ticket #${endorsedReportId} (${duplicateResult?.matches?.[0]?.distance_m ?? 0}m away) to speed up department action`
                : duplicateResult?.is_duplicate
                ? `Flagged ${duplicateResult.matches.length} report(s) within ${duplicateResult.radius_m}m · Logged as distinct occurrence`
                : `No duplicate issues within ${duplicateResult?.radius_m || 50}m in the past 30 days`}
            </div>
          </div>

          {/* RAG Statutory Routing Evidence */}
          {ragResult && (
            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)', marginTop: 10 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#7C3AED' }}>
                ⚖️ Statutory Jurisdiction: {ragResult.authority} ({ragResult.department_type})
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Mandated under {ragResult.citations[0]?.source_doc || 'Kerala Municipality Act 1994'}
                {ragResult.citations[0]?.section_or_clause ? ` [${ragResult.citations[0].section_or_clause}]` : ''}
                {ragResult.action_plan ? ` · ${ragResult.action_plan}` : ''}
              </div>
            </div>
          )}
        </div>

        <div className="flex-gap-2" style={{ justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => setView('my-reports')}>
            🗂️ View in My Reports
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setSubmitted(false);
              setStep(0);
              setPhoto(null);
              setPhotoURL('');
              setCvResult(null);
              setCvError(null);
              setGisResult(null);
              setIssueType('');
              setDescription('');
              setDuplicateResult(null);
              setDuplicateDismissed(false);
              setRagResult(null);
              setShowCitationDetails(false);
              setEndorsedReportId(null);
              fetchCurrentLocation();
            }}
          >
            + File Another Report
          </button>
        </div>
      </div>
    );
  }

  const sevCfg = cvResult?.severity ? SEVERITY_CONFIG[cvResult.severity] || SEVERITY_CONFIG.MEDIUM : null;
  const canNext0 = !!photoURL && !!lat;
  const canNext1 = !!issueType;

  return (
    <div>
      {/* ── Page Header ── */}
      <div className="page-header" style={{ marginBottom: 20 }}>
        <h1 className="page-title">File Civic Report</h1>
        <p className="page-sub">
          Instant AI defect detection & jurisdiction routing
        </p>
      </div>

      {/* ── Step Indicators ── */}
      <div className="step-bar" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {STEPS.map((s, idx) => (
          <div
            key={s}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              background: idx === step ? 'var(--primary)' : idx < step ? 'var(--bg-card)' : 'var(--bg-surface)',
              color: idx === step ? '#fff' : idx < step ? 'var(--text-primary)' : 'var(--text-muted)',
              border: `1px solid ${idx === step ? 'var(--primary)' : 'var(--border)'}`,
              fontSize: '0.75rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              transition: 'all 0.2s ease',
            }}
          >
            <span>{idx < step ? '✓' : idx + 1}</span>
            <span>{s}</span>
          </div>
        ))}
      </div>

      {/* ── STEP 0: Photo & Location ── */}
      {step === 0 && (
        <div className="stack" style={{ gap: 16 }}>
          {/* Photo Capture Card */}
          <div className="card">
            <div className="section-title" style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 12 }}>
              📸 Issue Photo (AI Defect Scan)
            </div>

            {/* Hidden native inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handlePhotoChange}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoChange}
            />

            {/* Live Camera Viewfinder Modal */}
            {showLiveCamera && (
              <div
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.92)',
                  zIndex: 9999,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 20,
                }}
              >
                <div style={{ maxWidth: 640, width: '100%', position: 'relative', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, color: '#fff' }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>📸</span>
                      <span>Capture Road Defect</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopLiveCamera}
                      style={{
                        background: 'rgba(255,255,255,0.2)',
                        border: 'none',
                        color: '#fff',
                        borderRadius: '50%',
                        width: 36,
                        height: 36,
                        cursor: 'pointer',
                        fontSize: '1.1rem',
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  <div
                    style={{
                      position: 'relative',
                      borderRadius: 12,
                      overflow: 'hidden',
                      backgroundColor: '#000',
                      border: '2px solid rgba(255,255,255,0.2)',
                      maxHeight: '65vh',
                    }}
                  >
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        background: 'rgba(0,0,0,0.6)',
                        color: '#4ade80',
                        padding: '4px 8px',
                        borderRadius: 4,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                      }}
                    >
                      ● LIVE CAMERA ACTIVE
                    </div>
                  </div>

                  <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center', gap: 16 }}>
                    <button
                      type="button"
                      onClick={captureLiveSnapshot}
                      style={{
                        background: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        padding: '12px 28px',
                        borderRadius: 30,
                        fontWeight: 700,
                        fontSize: '1rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        boxShadow: '0 4px 14px rgba(37,99,235,0.4)',
                      }}
                    >
                      <span>📸</span>
                      <span>Capture Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={stopLiveCamera}
                      style={{
                        background: 'rgba(255,255,255,0.15)',
                        color: '#fff',
                        border: 'none',
                        padding: '12px 20px',
                        borderRadius: 30,
                        fontWeight: 600,
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Photo Preview Zone or Options Selector */}
            {photoURL ? (
              <div>
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    maxHeight: 340,
                    overflow: 'hidden',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: '#000',
                  }}
                >
                  <img
                    src={photoURL}
                    alt="Preview"
                    style={{ width: '100%', maxHeight: 340, objectFit: 'contain', display: 'block' }}
                  />
                </div>

                <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={openCamera}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <span>📸</span>
                    <span>Retake Photo</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => galleryInputRef.current?.click()}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <span>🖼️</span>
                    <span>Choose from Gallery</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => {
                      setPhoto(null);
                      setPhotoURL('');
                      setCvResult(null);
                      setCvError(null);
                    }}
                  >
                    🗑️ Remove
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => analyzePhotoWithCV(photo)}
                    disabled={cvLoading}
                  >
                    {cvLoading ? 'Scanning…' : '🤖 Run AI Verification'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {/* Visual Dropzone */}
                <div
                  className="photo-upload-zone"
                  style={{
                    border: '2px dashed var(--border)',
                    borderRadius: 'var(--radius)',
                    padding: '24px 16px',
                    textAlign: 'center',
                    background: 'var(--bg-input)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                  }}
                >
                  <div style={{ fontSize: '2.4rem', marginBottom: 6 }}>📷</div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.98rem' }}>
                    Add Issue Photo for AI Analysis
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 4, maxWidth: 360 }}>
                    Take a fresh photo of the road damage with your camera or select an existing picture from your phone/computer gallery.
                  </div>
                </div>

                {/* 2-Option Selector Buttons */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: 12,
                  }}
                >
                  <button
                    type="button"
                    onClick={openCamera}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      padding: '16px 14px',
                      borderRadius: 'var(--radius)',
                      background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                      color: '#ffffff',
                      border: 'none',
                      cursor: 'pointer',
                      boxShadow: '0 3px 10px rgba(37,99,235,0.28)',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
                    onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
                  >
                    <div style={{ fontSize: '1.6rem' }}>📸</div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Take Photo (Camera)</div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.88 }}>Use device camera</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      padding: '16px 14px',
                      borderRadius: 'var(--radius)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      border: '1.5px solid var(--border)',
                      cursor: 'pointer',
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-1px)';
                      e.currentTarget.style.borderColor = 'var(--primary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.borderColor = 'var(--border)';
                    }}
                  >
                    <div style={{ fontSize: '1.6rem' }}>🖼️</div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Upload from Gallery</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Choose photo or file</div>
                  </button>
                </div>
              </div>
            )}

            {/* AI Analysis Feedback */}
            {cvLoading && (
              <div
                style={{
                  marginTop: 14,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(37,99,235,0.08)',
                  border: '1px solid rgba(37,99,235,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: '0.82rem',
                  color: 'var(--primary-light)',
                }}
              >
                <div className="spinner" style={{ borderTopColor: 'var(--primary)' }} />
                <span>Scanning image for defects…</span>
              </div>
            )}

            {cvResult && !cvLoading && (
              <div
                style={{
                  marginTop: 14,
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-sm)',
                  background: cvResult.detected ? 'rgba(34,197,94,0.08)' : 'rgba(148,163,184,0.08)',
                  border: `1px solid ${cvResult.detected ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
                }}
              >
                <div className="flex-between" style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '1rem' }}>🤖</span>
                    <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                      AI Scan Result: {cvResult.detected ? 'Defect Detected' : 'No Severe Defect Detected'}
                    </span>
                  </div>
                  {cvResult.detected && sevCfg && (
                    <span className="badge" style={{ background: sevCfg.bg, color: sevCfg.color, fontWeight: 700 }}>
                      {sevCfg.icon} {cvResult.severity}
                    </span>
                  )}
                </div>

                {cvResult.detected ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Detected: <strong style={{ color: 'var(--text-primary)' }}>{cvResult.issue_type}</strong> · Confidence: <strong style={{ color: 'var(--text-primary)' }}>{Math.round(cvResult.confidence * 100)}%</strong> · Area: <strong style={{ color: 'var(--text-primary)' }}>{cvResult.area_percentage}%</strong> of image ({cvResult.boxes_count} spot)
                  </div>
                ) : (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Our AI did not find a high-confidence defect. You can still select the category manually in the next step.
                  </div>
                )}
              </div>
            )}

            {cvError && (
              <div
                style={{
                  marginTop: 12,
                  fontSize: '0.78rem',
                  color: 'var(--warning)',
                  background: 'var(--warning-bg)',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div>⚠️ {cvError}</div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                  onClick={() => analyzePhotoWithCV(photo)}
                  disabled={cvLoading}
                >
                  {cvLoading ? 'Scanning…' : '🔄 Retry AI Verification'}
                </button>
              </div>
            )}
          </div>

          {/* Location & GIS Card */}
          <div className="card">
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <div className="section-title" style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                📍 GPS & GIS Jurisdiction Routing
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={fetchCurrentLocation}
                disabled={locating || gisLoading}
              >
                🔄 Refresh GPS
              </button>
            </div>

            {locating ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <div className="spinner" style={{ borderTopColor: 'var(--primary)' }} />
                <span>Acquiring high-accuracy coordinates…</span>
              </div>
            ) : lat && lng ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '1.2rem' }}>📌</span>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                      {lat.toFixed(5)}°N, {lng.toFixed(5)}°E
                    </span>
                  </div>

                  {/* Regional Quick Presets */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginRight: 2 }}>Quick Presets:</span>
                    <button
                      type="button"
                      style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem', border: '1px solid var(--border)', background: 'var(--bg-card)', cursor: 'pointer' }}
                      onClick={() => { setLat(9.9605); setLng(76.2946); fetchGIS(9.9605, 76.2946); }}
                    >
                      Kochi
                    </button>
                    <button
                      type="button"
                      style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem', border: '1px solid var(--border)', background: 'var(--bg-card)', cursor: 'pointer' }}
                      onClick={() => { setLat(10.5344); setLng(76.2005); fetchGIS(10.5344, 76.2005); }}
                    >
                      Thrissur
                    </button>
                    <button
                      type="button"
                      style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem', border: '1px solid var(--border)', background: 'var(--bg-card)', cursor: 'pointer' }}
                      onClick={() => { setLat(9.8959); setLng(76.7184); fetchGIS(9.8959, 76.7184); }}
                    >
                      Idukki (Thodupuzha)
                    </button>
                  </div>
                </div>

                {/* GIS Jurisdiction box */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                    Official Local Body Jurisdiction
                  </div>

                  {gisLoading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      <div className="spinner" style={{ width: 14, height: 14, borderTopColor: 'var(--accent)' }} />
                      <span>Resolving location and ward boundaries…</span>
                    </div>
                  ) : gisResult ? (
                    <div>
                      <div className="flex-between">
                        <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--accent)' }}>
                          {gisResult.local_body} {gisResult.local_body_ml ? `(${gisResult.local_body_ml})` : ''}
                        </div>
                        {gisResult.ward && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 4,
                              background: '#F0F9FF',
                              color: '#0284C7',
                              border: '1px solid #BAE6FD',
                            }}
                          >
                            📍 {formatWard(gisResult.ward)}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        {gisResult.district ? `${gisResult.district} District · ` : ''}
                        Type: <span style={{ textTransform: 'capitalize' }}>{gisResult.body_type?.replace('_', ' ') || 'Local Body'}</span>
                        {gisResult.lsgi_code ? ` · Code: ${gisResult.lsgi_code}` : ''}
                      </div>

                      {/* Snapped Road Context (Megha's /snap-road) */}
                      {gisResult.road && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: '10px 12px',
                            borderRadius: 'var(--radius-sm)',
                            background: '#F8FAFC',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                              🛣️ {gisResult.road.road_name} ({gisResult.road.highway_type || 'road'})
                            </span>
                            <span
                              style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: 4,
                                background: '#E0F2FE',
                                color: '#0369A1',
                              }}
                            >
                              {formatAgencyOwner(gisResult.road.agency_owner)}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            Snapped distance: {gisResult.road.distance_m}m · Importance: {gisResult.road.importance || 'local'}
                            {gisResult.road.road_segment_id ? ` · Segment ID: #${gisResult.road.road_segment_id}` : ''}
                          </div>

                          {/* Asset History & Recurrence Signal */}
                          {(gisResult.road.asset_history || gisResult.asset_history) && (() => {
                            const hist = gisResult.road.asset_history || gisResult.asset_history!;
                            if (hist.total_reports === 0) {
                              return (
                                <div
                                  style={{
                                    marginTop: 8,
                                    padding: '6px 10px',
                                    borderRadius: 6,
                                    background: '#F8FAFC',
                                    border: '1px solid #E2E8F0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    fontSize: '0.7rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <span>📋</span>
                                    <span>
                                      <strong>Asset History (Segment #{hist.road_segment_id}):</strong> No prior complaints registered on this segment
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.62rem',
                                      fontWeight: 700,
                                      padding: '1px 6px',
                                      borderRadius: 4,
                                      background: '#F1F5F9',
                                      color: '#64748B',
                                    }}
                                  >
                                    Clean Record
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <div
                                style={{
                                  marginTop: 8,
                                  padding: '8px 10px',
                                  borderRadius: 6,
                                  background: hist.recurrence_level === 'HIGH' || hist.recurrence_level === 'CHRONIC' ? '#FFFBEB' : '#F1F5F9',
                                  border: `1px solid ${hist.recurrence_level === 'HIGH' || hist.recurrence_level === 'CHRONIC' ? '#FDE68A' : '#CBD5E1'}`,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', fontWeight: 700, color: hist.recurrence_level === 'HIGH' ? '#B45309' : '#334155' }}>
                                    <span>🔄</span>
                                    <span>Asset History (Segment #{hist.road_segment_id})</span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.63rem',
                                      fontWeight: 800,
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      background: hist.recurrence_level === 'HIGH' ? '#FEF3C7' : '#E2E8F0',
                                      color: hist.recurrence_level === 'HIGH' ? '#92400E' : '#475569',
                                      border: `1px solid ${hist.recurrence_level === 'HIGH' ? '#FCD34D' : '#CBD5E1'}`,
                                      letterSpacing: '0.04em',
                                    }}
                                  >
                                    ⚡ {hist.recurrence_level} RECURRENCE SIGNAL
                                  </span>
                                </div>
                                <div style={{ fontSize: '0.72rem', color: '#1E293B', fontWeight: 600, marginTop: 4 }}>
                                  {hist.summary}
                                </div>
                                <div style={{ display: 'flex', gap: 10, marginTop: 4, fontSize: '0.67rem', color: '#64748B', flexWrap: 'wrap' }}>
                                  {hist.resolved_count > 0 && <span>Avg Repair: <strong>{hist.avg_repair_days} days</strong> • </span>}
                                  <span>Resolved: <strong>{hist.resolved_count}/{hist.total_reports}</strong></span>
                                  <span>•</span>
                                  <span>Recurrence Score: <strong>{Math.round(hist.recurrence_score * 100)}%</strong> (Priority Engine Input)</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* High Risk Prone Area Indicator (Hospitals, Clinics, Ambulance & Fire Stations, Schools, Colleges, Anganwadis) */}
                      {gisResult.is_critical_zone && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 10px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--danger-bg)',
                            border: '1px solid var(--danger-border)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                            fontSize: '0.72rem',
                            color: 'var(--danger)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                            <span>🚨</span>
                            <span>
                              High Risk Prone Area: {gisResult.nearest_critical_poi ? `Within ${gisResult.nearest_critical_poi.distance_m}m of ${gisResult.nearest_critical_poi.name} (${formatPOIType(gisResult.nearest_critical_poi.type)})` : 'Arterial Transport Corridor'}
                            </span>
                          </div>
                          {gisResult.nearest_critical_poi?.rationale ? (
                            <div style={{ fontSize: '0.67rem', opacity: 0.92, paddingLeft: 22, fontWeight: 500 }}>
                              {gisResult.nearest_critical_poi.category === 'emergency' ? '🚑' : '🚸'} {gisResult.nearest_critical_poi.rationale}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.67rem', opacity: 0.92, paddingLeft: 22, fontWeight: 500 }}>
                              ⚠️ Critical safety zone: ambulance delays cost lives or high child pedestrian density at peak hours
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      GIS boundary active across all 14 Kerala districts
                    </div>
                  )}
                </div>

                {gpsError && (
                  <div style={{ marginTop: 8, fontSize: '0.72rem', color: 'var(--warning)' }}>
                    ℹ️ {gpsError}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Waiting for location permission…
              </div>
            )}
          </div>

          {/* ── Real-time PostGIS Duplicate Detection Status on Step 0 ── */}
          {lat && lng && photoURL && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius)',
                background: duplicateResult?.is_duplicate ? 'var(--warning-bg)' : 'var(--bg-card)',
                border: `1px solid ${duplicateResult?.is_duplicate ? 'var(--warning-border)' : 'var(--border)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.1rem' }}>🛡️</span>
                <div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      color: duplicateResult?.is_duplicate ? 'var(--warning)' : 'var(--success)',
                    }}
                  >
                    {duplicateLoading
                      ? 'Checking for nearby similar reports…'
                      : duplicateResult?.is_duplicate
                      ? `⚠️ Similar Issue Already Reported (${duplicateResult.matches[0]?.distance_m}m away)`
                      : 'Duplicate Check: Verified Unique Location'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 1 }}>
                    {duplicateResult?.is_duplicate
                      ? `Ticket #${duplicateResult.matches[0]?.id} (${duplicateResult.matches[0]?.issue_type}) detected nearby. You can upvote it in the next step!`
                      : `No duplicate reports found within ${radiusFilter}m. Safe to file as new civic report.`}
                  </div>
                </div>
              </div>
              {duplicateResult?.is_duplicate && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                  onClick={() => setStep(1)}
                >
                  View Matches →
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!canNext0}
              onClick={() => setStep(1)}
            >
              Continue to Issue Details →
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 1: Issue Details ── */}
      {step === 1 && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="card">
            <div className="section-title" style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 14 }}>
              🏷️ Issue Classification & Details
            </div>

            <div className="stack" style={{ gap: 16 }}>
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 6, display: 'block' }}>
                  Issue Category *
                </label>
                <select
                  className="form-select"
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="">— Select Category —</option>
                  {ISSUE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {cvResult?.detected && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--success)', marginTop: 4 }}>
                    🤖 AI suggested category: <strong>{cvResult.issue_type}</strong> ({Math.round(cvResult.confidence * 100)}% confidence)
                  </div>
                )}
              </div>

              {/* ── Megha's PostGIS Duplicate Match Section ── */}
              {issueType && lat && lng && (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="flex-between" style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: '1rem' }}>🛡️</span>
                      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                        Duplicate Report Prevention Check
                      </span>
                    </div>

                    {/* Radius selector */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Radius:</span>
                      {[25, 50, 100].map((r) => (
                        <button
                          key={r}
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{
                            padding: '2px 8px',
                            fontSize: '0.7rem',
                            fontWeight: radiusFilter === r ? 700 : 500,
                            background: radiusFilter === r ? 'var(--primary)' : 'var(--bg-input)',
                            color: radiusFilter === r ? '#fff' : 'var(--text-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                          onClick={() => setRadiusFilter(r)}
                        >
                          {r}m{r === 50 ? ' (Def)' : ''}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Loading indicator */}
                  {duplicateLoading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: 'var(--accent)' }}>
                      <div className="spinner" style={{ width: 14, height: 14, borderTopColor: 'var(--accent)' }} />
                      <span>Checking for nearby similar reports within {radiusFilter}m…</span>
                    </div>
                  )}

                  {/* Endorsement Active */}
                  {endorsedReportId && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--success-bg)',
                        border: '1px solid var(--success-border)',
                      }}
                    >
                      <div className="flex-between">
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--success)', fontSize: '0.85rem' }}>
                            ✅ Endorsing Ticket #{endorsedReportId}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            Your submission will add a citizen endorsement to ticket #{endorsedReportId}, escalating its priority without generating redundant tickets.
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)', fontSize: '0.72rem' }}
                          onClick={() => setEndorsedReportId(null)}
                        >
                          ✕ Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Duplicate Matches Detected */}
                  {!endorsedReportId && duplicateResult?.is_duplicate && !duplicateDismissed && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--warning-bg)',
                        border: '1px solid var(--warning-border)',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: 'var(--warning)', fontSize: '0.85rem', marginBottom: 4 }}>
                        ⚠️ Similar Issue Already Reported Nearby ({duplicateResult.matches.length} match{duplicateResult.matches.length > 1 ? 'es' : ''})
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.4 }}>
                        A matching <strong>{issueType}</strong> report was located within <strong>{duplicateResult.radius_m}m</strong> in the last {duplicateResult.days} days. You can upvote the existing ticket to boost civic priority, or proceed if this is a separate occurrence.
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                        {duplicateResult.matches.map((m) => (
                          <div
                            key={m.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              background: '#FFFFFF',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--border)',
                              fontSize: '0.76rem',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                📍 Ticket #{m.id} · <span style={{ color: 'var(--accent)' }}>{m.distance_m}m away</span>
                              </div>
                              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 1 }}>
                                Filed: {new Date(m.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ({m.lat.toFixed(4)}°N, {m.lon.toFixed(4)}°E)
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                              onClick={() => setEndorsedReportId(m.id)}
                            >
                              👍 Upvote (+1 Priority)
                            </button>
                          </div>
                        ))}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}
                          onClick={() => setDuplicateDismissed(true)}
                        >
                          ➡️ Proceed Anyway (New / Separate Defect)
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Clean & Unique Check */}
                  {!endorsedReportId && (!duplicateResult?.is_duplicate || duplicateDismissed) && !duplicateLoading && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.75rem',
                      }}
                    >
                      <div style={{ color: duplicateDismissed ? 'var(--warning)' : 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{duplicateDismissed ? '⚠️' : '✓'}</span>
                        <span>
                          {duplicateDismissed
                            ? `Duplicate warning acknowledged — filing as distinct instance (${duplicateResult?.matches?.[0]?.distance_m ?? 0}m from Ticket #${duplicateResult?.matches?.[0]?.id ?? ''})`
                            : `Verified Unique: 0 matching ${issueType} reports within ${radiusFilter}m`}
                        </span>
                      </div>
                      {duplicateDismissed && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                          onClick={() => setDuplicateDismissed(false)}
                        >
                          Review Matches
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ── ⚖️ Statutory Authority & Legal Routing Card (Kerala LSGD RAG :8000) ── */}
              {issueType && (
                <div
                  style={{
                    padding: '16px 18px',
                    borderRadius: 'var(--radius)',
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAF5FF 100%)',
                    border: ragResult?.needs_review
                      ? '1px solid var(--warning-border)'
                      : '1px solid rgba(124, 58, 237, 0.25)',
                    boxShadow: '0 2px 8px rgba(124, 58, 237, 0.06)',
                  }}
                >
                  <div className="flex-between" style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '1.2rem' }}>⚖️</span>
                      <div>
                        <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#6D28D9' }}>
                          Statutory Jurisdiction & Legal Routing
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                          (Kerala Municipal Governance Engine)
                        </span>
                      </div>
                    </div>

                    {ragResult && (
                      <span
                        className="badge"
                        style={{
                          background: ragResult.needs_review ? 'var(--warning-bg)' : '#F3E8FF',
                          color: ragResult.needs_review ? 'var(--warning)' : '#7C3AED',
                          border: `1px solid ${ragResult.needs_review ? 'var(--warning-border)' : '#DDD6FE'}`,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}
                      >
                        {ragResult.needs_review ? '⚠️ Triage Review Needed' : `✓ ${ragResult.confidence.toUpperCase()} CONFIDENCE`}
                      </span>
                    )}
                  </div>

                  {ragLoading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#7C3AED', padding: '8px 0' }}>
                      <div className="spinner" style={{ width: 14, height: 14, borderTopColor: '#7C3AED' }} />
                      <span>Synthesizing statutory clauses and municipal routing rules…</span>
                    </div>
                  ) : ragResult ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {/* Authority & Department Type */}
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Governing Authority:</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                          {ragResult.authority}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 4,
                            background: '#EDE9FE',
                            color: '#5B21B6',
                            border: '1px solid #DDD6FE',
                          }}
                        >
                          {ragResult.department_type}
                        </span>
                      </div>

                      {/* Reasoning / Mandate */}
                      {ragResult.reasoning && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {ragResult.reasoning}
                        </div>
                      )}

                      {/* Action Plan */}
                      {ragResult.action_plan && (
                        <div
                          style={{
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'rgba(124, 58, 237, 0.06)',
                            borderLeft: '3px solid #7C3AED',
                            fontSize: '0.76rem',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <strong>📌 Department Action Plan:</strong> {ragResult.action_plan}
                        </div>
                      )}

                      {/* Citations Accordion */}
                      {ragResult.citations && ragResult.citations.length > 0 && (
                        <div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{
                              fontSize: '0.72rem',
                              color: '#7C3AED',
                              padding: '4px 0',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              fontWeight: 600,
                            }}
                            onClick={() => setShowCitationDetails((prev) => !prev)}
                          >
                            <span>{showCitationDetails ? '▲ Hide' : '▼ View'} Statutory Citations & Legal Text ({ragResult.citations.length})</span>
                          </button>

                          {showCitationDetails && (
                            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {ragResult.citations.map((c, i) => (
                                <div
                                  key={i}
                                  style={{
                                    padding: '8px 12px',
                                    background: '#FFFFFF',
                                    borderRadius: 'var(--radius-sm)',
                                    border: '1px solid #E2E8F0',
                                    fontSize: '0.72rem',
                                  }}
                                >
                                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                    📜 {c.source_doc} {c.section_or_clause ? `· [${c.section_or_clause}]` : ''}
                                  </div>
                                  {c.quote && (
                                    <div
                                      style={{
                                        marginTop: 4,
                                        fontStyle: 'italic',
                                        color: 'var(--text-secondary)',
                                        lineHeight: 1.4,
                                        borderLeft: '2px solid #7C3AED',
                                        paddingLeft: 8,
                                      }}
                                    >
                                      "{c.quote}"
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 6, display: 'block' }}>
                  Description / Landmark
                </label>
                <textarea
                  className="form-textarea"
                  placeholder="Provide any landmark, road name, or details (e.g. Near petrol pump, large pothole obstructing lane)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
              ← Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canNext1}
              onClick={() => setStep(2)}
            >
              Review & Submit →
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 2: Review & Submit ── */}
      {step === 2 && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="card">
            <div className="section-title" style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 14 }}>
              📋 Final Review Before Submission
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.82rem' }}>
              {/* Photo & Detected Issue */}
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                {photoURL && (
                  <img
                    src={photoURL}
                    alt="Report"
                    style={{ width: 84, height: 70, objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}
                  />
                )}
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
                    {issueType}
                    {endorsedReportId && (
                      <span className="badge" style={{ marginLeft: 8, background: 'var(--primary-glow)', color: 'var(--primary)', fontSize: '0.72rem' }}>
                        👍 Endorsing #{endorsedReportId}
                      </span>
                    )}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: 2 }}>
                    {description || 'No additional description provided.'}
                  </div>
                </div>
              </div>

              {/* AI Verification Status */}
              <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Automated Visual Defect Verification
                </div>
                {cvResult ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {cvResult.detected ? `Verified: ${cvResult.issue_type}` : 'Manual Observation'}
                    </span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {cvResult.detected ? `${Math.round(cvResult.confidence * 100)}% Conf · ${cvResult.severity}` : 'No Defect Detected'}
                    </span>
                  </div>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>Pending model verification</span>
                )}
              </div>

              {/* GIS Jurisdiction */}
              <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Local Body & Road Ownership Resolution
                </div>
                <div className="flex-between">
                  <div style={{ fontWeight: 700, color: 'var(--accent)' }}>
                    📍 {gisResult?.local_body || 'Local Body Jurisdiction'}
                  </div>
                  {gisResult?.ward && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--info)' }}>
                      {formatWard(gisResult.ward)}
                    </span>
                  )}
                </div>
                {gisResult?.road && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-primary)', marginTop: 4, fontWeight: 600 }}>
                    🛣️ Snapped Road: {gisResult.road.road_name} · Maintained by {formatAgencyOwner(gisResult.road.agency_owner)}
                  </div>
                )}
                {(gisResult?.road?.asset_history || gisResult?.asset_history) &&
                  (gisResult.road?.asset_history || gisResult.asset_history)!.total_reports > 0 && (
                    <div style={{ fontSize: '0.71rem', color: '#B45309', marginTop: 3, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span>🔄</span>
                      <span>Asset Recurrence Signal: {(gisResult.road?.asset_history || gisResult.asset_history)?.summary}</span>
                    </div>
                  )}
                {gisResult?.is_critical_zone && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: 2, fontWeight: 700 }}>
                    🚨 High Risk Prone Area ({gisResult.nearest_critical_poi ? `${gisResult.nearest_critical_poi.name} proximity` : 'Emergency, School, or Arterial corridor'})
                  </div>
                )}
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {gisResult?.district ? `${gisResult.district} District · ` : ''}
                  Coords: {lat?.toFixed(5)}°N, {lng?.toFixed(5)}°E
                </div>
              </div>

              {/* Megha's PostGIS Duplicate Match Review */}
              <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Duplicate Location Check
                </div>
                {endorsedReportId ? (
                  <div style={{ color: 'var(--primary)', fontWeight: 600 }}>
                    👍 Citizen Endorsement: Attaching +1 priority vote to Ticket #{endorsedReportId}
                  </div>
                ) : duplicateResult?.is_duplicate ? (
                  <div>
                    <div style={{ color: 'var(--warning)', fontWeight: 600 }}>
                      ⚠️ Duplicate Flag Logged: {duplicateResult.matches.length} report(s) within {duplicateResult.radius_m}m
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      Closest ticket #{duplicateResult.matches[0]?.id} is {duplicateResult.matches[0]?.distance_m}m away. Filing as verified independent occurrence.
                    </div>
                  </div>
                ) : (
                  <div style={{ color: 'var(--success)', fontWeight: 600 }}>
                    🛡️ Clean & Unique: 0 matching reports within {duplicateResult?.radius_m || 50}m in the past 30 days
                  </div>
                )}
              </div>

              {/* RAG Statutory Jurisdiction & Governing Law Review */}
              {ragResult && (
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', marginBottom: 4 }}>
                    ⚖️ Statutory Jurisdiction & Governing Law
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {ragResult.authority}
                    </span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#EDE9FE', color: '#5B21B6' }}>
                      {ragResult.department_type}
                    </span>
                    {ragResult.needs_review && (
                      <span className="badge" style={{ background: 'var(--warning-bg)', color: 'var(--warning)', fontSize: '0.68rem' }}>
                        ⚠️ Administrative Triage Required
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    Mandate: {ragResult.citations[0]?.source_doc || 'Kerala Municipality Act 1994'}
                    {ragResult.citations[0]?.section_or_clause ? ` [${ragResult.citations[0].section_or_clause}]` : ''}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
              ← Back
            </button>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? (
                <>
                  <div className="spinner" style={{ borderTopColor: '#fff' }} />
                  <span>Submitting…</span>
                </>
              ) : endorsedReportId ? (
                '👍 Submit Citizen Endorsement'
              ) : (
                '🚀 Submit Civic Report'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
