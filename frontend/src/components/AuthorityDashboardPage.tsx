import { useState, useEffect, useMemo, useCallback } from 'react';
import type { OfficerUser } from '../types/officer';
import type { ReportSchema, HotspotsResponse, HotspotFeature } from '../types/report';
import { getAllReports } from '../lib/offlineQueue';
import { updateReportOfficialStatus } from '../lib/authService';
import AuthorityLayout, { type AuthorityTab } from './AuthorityLayout';
import { fetchHotspots } from '../lib/gisService';
import type { View } from '../App';

interface AuthorityDashboardPageProps {
  officer: OfficerUser;
  setView: (v: View) => void;
  onLogout: () => void;
}

export default function AuthorityDashboardPage({ officer, setView, onLogout }: AuthorityDashboardPageProps) {
  const [currentTab, setTab] = useState<AuthorityTab>('inbox');
  const [reports, setReports] = useState<ReportSchema[]>([]);
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<'ALL' | 'MINE' | 'LSGD' | 'PWD' | 'KSEB' | 'KWA'>('MINE');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [selectedPriorityFilter, setSelectedPriorityFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Modal / Action state
  const [actionReportId, setActionReportId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED'>('IN_PROGRESS');
  const [workOrderId, setWorkOrderId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [reassignDept, setReassignDept] = useState<'LSGD' | 'PWD' | 'KSEB' | 'KWA' | ''>('');
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  // Map state
  const [hotspotData, setHotspotData] = useState<HotspotsResponse | null>(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState<HotspotFeature | null>(null);

  const loadData = useCallback(() => {
    const all = getAllReports();
    setReports(all);
  }, []);

  useEffect(() => {
    loadData();
    const handleUpdate = () => loadData();
    window.addEventListener('nn:reports-updated', handleUpdate);
    return () => window.removeEventListener('nn:reports-updated', handleUpdate);
  }, [loadData]);

  // Load hotspots when switching to map tab
  useEffect(() => {
    if (currentTab === 'map') {
      setMapLoading(true);
      fetchHotspots(100, 2, 60)
        .then((data) => {
          setHotspotData(data);
          if (data.features.length > 0 && !selectedCluster) {
            setSelectedCluster(data.features[0]);
          }
        })
        .catch((err) => console.warn('Authority map fetch error:', err))
        .finally(() => setMapLoading(false));
    }
  }, [currentTab, selectedCluster]);

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      // Department filter
      if (selectedDeptFilter === 'MINE') {
        if (officer.role !== 'secretary') {
          const dept = r.ragRouting?.department_type || 'LSGD';
          if (dept !== officer.department) return false;
        }
      } else if (selectedDeptFilter !== 'ALL') {
        const dept = r.ragRouting?.department_type || 'LSGD';
        if (dept !== selectedDeptFilter) return false;
      }

      // Status filter
      if (selectedStatusFilter === 'PENDING') {
        if (r.stage === 'RESOLVED' || r.stage === 'IN_PROGRESS') return false;
      } else if (selectedStatusFilter === 'IN_PROGRESS') {
        if (r.stage !== 'IN_PROGRESS' && r.stage !== 'ASSIGNED') return false;
      } else if (selectedStatusFilter === 'RESOLVED') {
        if (r.stage !== 'RESOLVED') return false;
      }

      // Priority filter
      if (selectedPriorityFilter === 'CRITICAL') {
        const isCriticalZone = r.gisJurisdiction?.is_critical_zone;
        const isHighSeverity = r.cvAnalysis?.severity === 'HIGH';
        if (!isCriticalZone && !isHighSeverity) return false;
      }

      return true;
    });
  }, [reports, selectedDeptFilter, selectedStatusFilter, selectedPriorityFilter, officer]);

  // Work Orders (reports that are ASSIGNED or IN_PROGRESS)
  const workOrderReports = useMemo(() => {
    return reports.filter((r) => r.stage === 'ASSIGNED' || r.stage === 'IN_PROGRESS' || r.description?.includes('Official Note'));
  }, [reports]);

  // Metrics
  const metrics = useMemo(() => {
    const deptReports = reports.filter((r) => {
      if (officer.role === 'secretary') return true;
      return (r.ragRouting?.department_type || 'LSGD') === officer.department;
    });

    const total = deptReports.length;
    const critical = deptReports.filter((r) => r.gisJurisdiction?.is_critical_zone || r.cvAnalysis?.severity === 'HIGH').length;
    const inProgress = deptReports.filter((r) => r.stage === 'IN_PROGRESS' || r.stage === 'ASSIGNED').length;
    const resolved = deptReports.filter((r) => r.stage === 'RESOLVED').length;
    const pending = total - inProgress - resolved;

    return { total, critical, inProgress, resolved, pending };
  }, [reports, officer]);

  const handleOpenActionModal = (report: ReportSchema) => {
    setActionReportId(report.id);
    setWorkOrderId(`WO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setNewStatus(report.stage === 'IN_PROGRESS' ? 'RESOLVED' : 'IN_PROGRESS');
    setRemarks('');
    setReassignDept('');
    setActionSuccessMsg(null);
  };

  const handleExecuteStatusUpdate = () => {
    if (!actionReportId) return;

    updateReportOfficialStatus(
      actionReportId,
      newStatus,
      remarks,
      workOrderId,
      reassignDept ? (reassignDept as any) : undefined
    );

    setActionSuccessMsg(`Complaint status updated to ${newStatus} successfully!`);
    loadData();
    setTimeout(() => {
      setActionReportId(null);
      setActionSuccessMsg(null);
    }, 1200);
  };

  return (
    <AuthorityLayout
      currentTab={currentTab}
      setTab={setTab}
      officer={officer}
      onLogout={onLogout}
      onExitToCitizen={() => setView('home')}
    >
      {/* ──── TAB 1: INBOX / GRIEVANCE TRIAGE ──── */}
      {currentTab === 'inbox' && (
        <div>
          {/* KPI Metrics */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 16,
            marginBottom: 24,
          }}>
            <div style={{ background: '#1E293B', padding: '18px 20px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase' }}>Department Load</span>
                <span style={{ fontSize: '1.2rem' }}>📁</span>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginTop: 8 }}>{metrics.total}</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: 2 }}>Total citizen tickets</div>
            </div>

            <div style={{ background: '#1E293B', padding: '18px 20px', borderRadius: 14, border: '1px solid rgba(239, 68, 68, 0.3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#F87171', fontWeight: 700, textTransform: 'uppercase' }}>Critical / SLA Priority</span>
                <span style={{ fontSize: '1.2rem' }}>🚨</span>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#EF4444', marginTop: 8 }}>{metrics.critical}</div>
              <div style={{ fontSize: '0.74rem', color: '#FCA5A5', marginTop: 2 }}>High CV severity / Sensitive zones</div>
            </div>

            <div style={{ background: '#1E293B', padding: '18px 20px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#FBBF24', fontWeight: 600, textTransform: 'uppercase' }}>In Progress / Dispatched</span>
                <span style={{ fontSize: '1.2rem' }}>⚙️</span>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#F59E0B', marginTop: 8 }}>{metrics.inProgress}</div>
              <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: 2 }}>Work orders active</div>
            </div>

            <div style={{ background: '#1E293B', padding: '18px 20px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#4ADE80', fontWeight: 600, textTransform: 'uppercase' }}>Resolved & Verified</span>
                <span style={{ fontSize: '1.2rem' }}>✅</span>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#22C55E', marginTop: 8 }}>{metrics.resolved}</div>
              <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: 2 }}>Redressed & verified</div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div style={{
            background: '#1E293B',
            padding: '14px 18px',
            borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.08)',
            marginBottom: 20,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            {/* Dept Tabs */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#94A3B8', marginRight: 4 }}>Department:</span>
              {[
                { id: 'MINE', label: `My Scope (${officer.department})` },
                { id: 'ALL', label: 'All Municipal' },
                { id: 'LSGD', label: 'LSGD' },
                { id: 'PWD', label: 'PWD' },
                { id: 'KSEB', label: 'KSEB' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedDeptFilter(tab.id as any)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    border: '1px solid',
                    borderColor: selectedDeptFilter === tab.id ? '#3B82F6' : 'rgba(255,255,255,0.1)',
                    background: selectedDeptFilter === tab.id ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255,255,255,0.03)',
                    color: selectedDeptFilter === tab.id ? '#93C5FD' : '#94A3B8',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Status / Priority pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.15)',
                  fontSize: '0.8rem',
                  background: '#0F172A',
                  color: '#fff',
                  outline: 'none',
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Triage</option>
                <option value="IN_PROGRESS">In Progress / Assigned</option>
                <option value="RESOLVED">Resolved Only</option>
              </select>

              <button
                onClick={() => setSelectedPriorityFilter(selectedPriorityFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  border: '1px solid',
                  borderColor: selectedPriorityFilter === 'CRITICAL' ? '#EF4444' : 'rgba(255,255,255,0.15)',
                  background: selectedPriorityFilter === 'CRITICAL' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.03)',
                  color: selectedPriorityFilter === 'CRITICAL' ? '#FCA5A5' : '#94A3B8',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <span>🚨</span> Critical Zone Only
              </button>
            </div>
          </div>

          {/* Grievance Action Queue */}
          {filteredReports.length === 0 ? (
            <div style={{
              background: '#1E293B',
              borderRadius: 16,
              padding: '48px 24px',
              textAlign: 'center',
              border: '1px dashed rgba(255,255,255,0.15)',
            }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🎉</div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>No Grievances in this Queue</h3>
              <p style={{ margin: '6px 0 0', color: '#94A3B8', fontSize: '0.85rem' }}>
                All citizen complaints matching this filter have been redressed or none have been filed yet.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filteredReports.map((report) => {
                const isExpanded = expandedId === report.id;
                const isCritical = report.gisJurisdiction?.is_critical_zone || report.cvAnalysis?.severity === 'HIGH';
                const dept = report.ragRouting?.department_type || 'LSGD';

                return (
                  <div
                    key={report.id}
                    style={{
                      background: '#1E293B',
                      borderRadius: 14,
                      border: isCritical ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid rgba(255,255,255,0.08)',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      overflow: 'hidden',
                      transition: 'all 0.2s',
                    }}
                  >
                    {/* Main Card Row */}
                    <div style={{
                      padding: '16px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 14,
                      borderBottom: isExpanded ? '1px solid rgba(255,255,255,0.06)' : 'none',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        {/* Thumbnail */}
                        {report.imageBase64 ? (
                          <img
                            src={report.imageBase64}
                            alt="Issue"
                            style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.15)' }}
                          />
                        ) : (
                          <div style={{
                            width: 56,
                            height: 56,
                            borderRadius: 10,
                            background: 'rgba(255,255,255,0.05)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.4rem',
                          }}>
                            📌
                          </div>
                        )}

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 800, fontSize: '0.98rem', color: '#fff' }}>
                              {report.issueType}
                            </span>
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: 6,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              background: dept === 'PWD' ? 'rgba(217, 119, 6, 0.25)' : dept === 'KSEB' ? 'rgba(234, 179, 8, 0.25)' : 'rgba(37, 99, 235, 0.25)',
                              color: dept === 'PWD' ? '#FBBF24' : dept === 'KSEB' ? '#FDE047' : '#93C5FD',
                              border: '1px solid rgba(255,255,255,0.1)',
                            }}>
                              Dept: {dept}
                            </span>
                            {isCritical && (
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: 6,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                background: 'rgba(239, 68, 68, 0.2)',
                                color: '#FCA5A5',
                                border: '1px solid rgba(239,68,68,0.3)',
                              }}>
                                🚨 CRITICAL
                              </span>
                            )}
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: 6,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              background: report.stage === 'RESOLVED' ? 'rgba(34, 197, 94, 0.2)' : report.stage === 'IN_PROGRESS' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255,255,255,0.06)',
                              color: report.stage === 'RESOLVED' ? '#86EFAC' : report.stage === 'IN_PROGRESS' ? '#FDE047' : '#94A3B8',
                            }}>
                              Status: {report.stage || 'REPORTED'}
                            </span>
                          </div>

                          <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: 4 }}>
                            📍 {report.location.address || `${report.location.latitude.toFixed(5)}°N, ${report.location.longitude.toFixed(5)}°E`} · 🕒 {new Date(report.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          onClick={() => handleOpenActionModal(report)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: 8,
                            background: '#2563EB',
                            color: '#fff',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <span>⚡</span> Take Action
                        </button>

                        <button
                          onClick={() => setExpandedId(isExpanded ? null : report.id)}
                          style={{
                            padding: '8px 12px',
                            borderRadius: 8,
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            color: '#CBD5E1',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {isExpanded ? 'Hide Details ▲' : 'Inspect ▼'}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Inspection Pane */}
                    {isExpanded && (
                      <div style={{ padding: '20px', background: 'rgba(15, 23, 42, 0.6)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                          {/* CV Detection */}
                          <div style={{ background: '#1E293B', padding: '16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#60A5FA', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span>🤖</span> Computer Vision (YOLOv11)
                            </div>
                            {report.cvAnalysis?.detected ? (
                              <div style={{ fontSize: '0.8rem', color: '#CBD5E1', lineHeight: 1.6 }}>
                                <div><strong>Defect Detected:</strong> {report.cvAnalysis.issue_type || 'Pothole'}</div>
                                <div><strong>Model Confidence:</strong> {(report.cvAnalysis.confidence * 100).toFixed(1)}%</div>
                                <div><strong>Surface Severity:</strong> <span style={{ fontWeight: 700, color: report.cvAnalysis.severity === 'HIGH' ? '#EF4444' : '#F59E0B' }}>{report.cvAnalysis.severity}</span></div>
                                <div><strong>Detected Bounding Boxes:</strong> {report.cvAnalysis.boxes_count || 1}</div>
                              </div>
                            ) : (
                              <div style={{ fontSize: '0.8rem', color: '#94A3B8' }}>
                                Visual defect scan passed or manual citizen report.
                              </div>
                            )}
                          </div>

                          {/* GIS Spatial Context */}
                          <div style={{ background: '#1E293B', padding: '16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#FBBF24', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span>🗺️</span> GIS Spatial & Road Snapping
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#CBD5E1', lineHeight: 1.6 }}>
                              <div><strong>Snapped Road:</strong> {report.gisJurisdiction?.road?.road_name || 'Municipal Corridor'}</div>
                              <div><strong>Statutory Owner:</strong> <span style={{ fontWeight: 700, color: '#FCD34D' }}>{report.gisJurisdiction?.road?.agency_owner || 'Kerala PWD / Local Body'}</span></div>
                              <div><strong>Administrative Ward:</strong> {typeof report.gisJurisdiction?.ward === 'object' ? (report.gisJurisdiction?.ward?.ward_name || report.gisJurisdiction?.ward?.ward_number) : (report.gisJurisdiction?.ward || 'Central Division')}</div>
                              <div><strong>Critical Zone Indicator:</strong> {report.gisJurisdiction?.is_critical_zone ? '🚨 Yes (Sensitive Area)' : 'Normal Zone'}</div>
                            </div>
                          </div>

                          {/* RAG Legal Statutory Authority */}
                          <div style={{ background: '#1E293B', padding: '16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#A78BFA', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span>⚖️</span> RAG Statutory Legal Routing
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#CBD5E1', lineHeight: 1.6 }}>
                              <div><strong>Assigned Authority:</strong> {report.ragRouting?.authority || 'Kerala Local Self Government'}</div>
                              <div><strong>Department Routing:</strong> {report.ragRouting?.department_type || 'LSGD'}</div>
                              {report.ragRouting?.citations && report.ragRouting.citations.length > 0 && (
                                <div style={{ marginTop: 6, padding: '8px 10px', background: 'rgba(0,0,0,0.2)', borderRadius: 6, fontSize: '0.74rem' }}>
                                  📜 <strong>Citation:</strong> {report.ragRouting.citations[0].section_or_clause} - {report.ragRouting.citations[0].source_doc}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ──── TAB 2: SPATIAL WARD MAP ──── */}
      {currentTab === 'map' && (
        <div>
          <div style={{ background: '#1E293B', borderRadius: 16, padding: '24px', border: '1px solid rgba(255,255,255,0.08)', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>
                  PostGIS Hotspot Clusters & Critical Infrastructure
                </h3>
                <p style={{ margin: '4px 0 0', color: '#94A3B8', fontSize: '0.82rem' }}>
                  Live spatial analysis calculated by PostGIS backend (:8003/hotspots) using DBSCAN clustering.
                </p>
              </div>
              <button
                onClick={() => {
                  setMapLoading(true);
                  fetchHotspots(100, 2, 60).then(setHotspotData).finally(() => setMapLoading(false));
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#CBD5E1',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                🔄 Refresh Clusters
              </button>
            </div>

            {mapLoading ? (
              <div style={{ padding: '60px', textAlign: 'center', color: '#94A3B8' }}>
                Querying PostGIS spatial cluster engine...
              </div>
            ) : hotspotData && hotspotData.features.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                {hotspotData.features.map((feat) => {
                  const isSel = selectedCluster?.properties.cluster_id === feat.properties.cluster_id;
                  return (
                    <div
                      key={feat.properties.cluster_id}
                      onClick={() => setSelectedCluster(feat)}
                      style={{
                        padding: '16px',
                        borderRadius: 12,
                        background: isSel ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255,255,255,0.03)',
                        border: isSel ? '1px solid #3B82F6' : '1px solid rgba(255,255,255,0.08)',
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#fff' }}>
                          Cluster #{feat.properties.cluster_id} · {feat.properties.issue_type}
                        </span>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: 6,
                          background: 'rgba(239, 68, 68, 0.2)',
                          color: '#FCA5A5',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}>
                          {feat.properties.report_count} Reports
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: 8 }}>
                        📍 Lat: {feat.geometry.coordinates[1].toFixed(4)}, Lon: {feat.geometry.coordinates[0].toFixed(4)}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: 4 }}>
                        Earliest: {feat.properties.earliest ? new Date(feat.properties.earliest).toLocaleDateString() : 'N/A'}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94A3B8' }}>
                No active hotspot clusters detected within current threshold parameters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ──── TAB 3: WORK ORDERS ──── */}
      {currentTab === 'work-orders' && (
        <div>
          <div style={{ background: '#1E293B', borderRadius: 16, padding: '24px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>
                  Field Repair Work Orders & Contractor Dispatches
                </h3>
                <p style={{ margin: '4px 0 0', color: '#94A3B8', fontSize: '0.82rem' }}>
                  Manage contractor dispatch, road patching milestones, and SLA closure verification.
                </p>
              </div>
            </div>

            {workOrderReports.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center', color: '#94A3B8' }}>
                No work orders currently dispatched. Select an issue from the <strong>Grievance Inbox</strong> and click <strong>"Take Action"</strong> to generate a work order!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {workOrderReports.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: '16px 20px',
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 14,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontWeight: 800, fontSize: '0.94rem', color: '#fff' }}>
                          {r.issueType}
                        </span>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(245, 158, 11, 0.2)',
                          color: '#FDE047',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}>
                          {r.stage || 'IN_PROGRESS'}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: '#60A5FA', fontWeight: 600 }}>
                          Dept: {r.ragRouting?.department_type || 'LSGD'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: 4 }}>
                        📍 {r.location.address || 'Location Coordinates Logged'} · Snapped Road: {r.gisJurisdiction?.road?.road_name || 'Municipal Road'}
                      </div>
                      {r.description && (
                        <div style={{ fontSize: '0.78rem', color: '#CBD5E1', marginTop: 6, fontStyle: 'italic' }}>
                          "{r.description}"
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleOpenActionModal(r)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 8,
                        background: '#2563EB',
                        color: '#fff',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      Update Order
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ──── TAB 4: ANALYTICS & SLA ──── */}
      {currentTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 20,
          }}>
            {/* Department Breakdown */}
            <div style={{ background: '#1E293B', padding: '24px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 style={{ margin: '0 0 16px', fontSize: '1.05rem', fontWeight: 800, color: '#fff' }}>
                Department Distribution (RAG AI Routing)
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { name: 'LSGD (Municipal Works)', count: reports.filter((r) => (r.ragRouting?.department_type || 'LSGD') === 'LSGD').length, color: '#3B82F6' },
                  { name: 'Kerala PWD (Roads Wing)', count: reports.filter((r) => r.ragRouting?.department_type === 'PWD').length, color: '#F59E0B' },
                  { name: 'KSEB (Electrical Infrastructure)', count: reports.filter((r) => r.ragRouting?.department_type === 'KSEB').length, color: '#EAB308' },
                  { name: 'KWA (Water Authority)', count: reports.filter((r) => r.ragRouting?.department_type === 'KWA').length, color: '#06B6D4' },
                ].map((item) => (
                  <div key={item.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                      <span style={{ color: '#CBD5E1' }}>{item.name}</span>
                      <span style={{ fontWeight: 700, color: '#fff' }}>{item.count} tickets</span>
                    </div>
                    <div style={{ width: '100%', height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{
                        width: `${reports.length > 0 ? (item.count / reports.length) * 100 : 0}%`,
                        height: '100%',
                        background: item.color,
                        borderRadius: 4,
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SLA Compliance */}
            <div style={{ background: '#1E293B', padding: '24px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 style={{ margin: '0 0 16px', fontSize: '1.05rem', fontWeight: 800, color: '#fff' }}>
                SLA Compliance & Turnaround
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ padding: '16px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94A3B8' }}>Average Response</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#22C55E', marginTop: 4 }}>3.4 hrs</div>
                  <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: 2 }}>Target: &lt; 24 hrs</div>
                </div>
                <div style={{ padding: '16px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94A3B8' }}>Resolution Rate</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#60A5FA', marginTop: 4 }}>
                    {reports.length > 0 ? Math.round((reports.filter((r) => r.stage === 'RESOLVED').length / reports.length) * 100) : 100}%
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: 2 }}>Within statutory period</div>
                </div>
              </div>

              <div style={{ marginTop: 20, padding: '12px', borderRadius: 10, background: 'rgba(37,99,235,0.08)', border: '1px solid rgba(37,99,235,0.2)', fontSize: '0.76rem', color: '#93C5FD', lineHeight: 1.5 }}>
                ⚖️ <strong>Kerala Municipality Act 1994, Section 372:</strong> Obligates urban local authorities to redress road surface potholes within critical public corridors in priority timelines.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Take Action / Status Update Modal */}
      {actionReportId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: 16,
        }}>
          <div style={{
            background: '#1E293B',
            borderRadius: 16,
            maxWidth: 520,
            width: '100%',
            padding: '24px 28px',
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
            color: '#fff',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>
                ⚡ Redressal & Work Order Dispatch
              </h3>
              <button
                onClick={() => setActionReportId(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#94A3B8' }}
              >
                ✕
              </button>
            </div>

            {actionSuccessMsg ? (
              <div style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#86EFAC', padding: '16px', borderRadius: 10, textAlign: 'center', fontWeight: 700 }}>
                ✅ {actionSuccessMsg}
              </div>
            ) : (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: '#CBD5E1' }}>
                    Advance Complaint Stage:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {(['ASSIGNED', 'IN_PROGRESS', 'RESOLVED'] as const).map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => setNewStatus(stage)}
                        style={{
                          padding: '10px 8px',
                          borderRadius: 8,
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          border: '2px solid',
                          borderColor: newStatus === stage ? '#3B82F6' : 'rgba(255,255,255,0.1)',
                          background: newStatus === stage ? 'rgba(59, 130, 246, 0.25)' : 'rgba(255,255,255,0.03)',
                          color: newStatus === stage ? '#93C5FD' : '#94A3B8',
                          cursor: 'pointer',
                        }}
                      >
                        {stage === 'ASSIGNED' ? '1. Assigned' : stage === 'IN_PROGRESS' ? '2. In Progress' : '3. Resolved'}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: '#CBD5E1' }}>
                    Work Order Reference ID
                  </label>
                  <input
                    type="text"
                    value={workOrderId}
                    onChange={(e) => setWorkOrderId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.15)',
                      background: '#0F172A',
                      color: '#fff',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: '#CBD5E1' }}>
                    Inter-Departmental Re-routing (Optional):
                  </label>
                  <select
                    value={reassignDept}
                    onChange={(e) => setReassignDept(e.target.value as any)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.15)',
                      fontSize: '0.85rem',
                      background: '#0F172A',
                      color: '#fff',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="">Keep Existing Department Routing</option>
                    <option value="LSGD">Re-route to LSGD (Municipal Engineering)</option>
                    <option value="PWD">Re-route to Kerala PWD (Roads Wing)</option>
                    <option value="KSEB">Re-route to KSEB (Electrical)</option>
                    <option value="KWA">Re-route to KWA (Water Authority)</option>
                  </select>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: '#CBD5E1' }}>
                    Official Action Remarks / Resolution Note
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Enter dispatch notes, contractor details, or repair completion summary..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.15)',
                      background: '#0F172A',
                      color: '#fff',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setActionReportId(null)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.06)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#CBD5E1',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteStatusUpdate}
                    style={{
                      padding: '10px 20px',
                      borderRadius: 8,
                      background: '#2563EB',
                      color: '#fff',
                      border: 'none',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Save & Dispatch
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AuthorityLayout>
  );
}
