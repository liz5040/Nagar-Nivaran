import { useState, useEffect, useMemo } from 'react';
import type { OfficerUser } from '../types/officer';
import type { ReportSchema } from '../types/report';
import { getAllReports } from '../lib/offlineQueue';
import { updateReportOfficialStatus, logoutOfficer } from '../lib/authService';
import type { View } from '../App';

interface AuthorityDashboardPageProps {
  officer: OfficerUser;
  setView: (v: View) => void;
  onLogout: () => void;
}

export default function AuthorityDashboardPage({ officer, setView, onLogout }: AuthorityDashboardPageProps) {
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

  const loadData = () => {
    const all = getAllReports();
    setReports(all);
  };

  useEffect(() => {
    loadData();
    const handleUpdate = () => loadData();
    window.addEventListener('nn:reports-updated', handleUpdate);
    return () => window.removeEventListener('nn:reports-updated', handleUpdate);
  }, []);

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
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 16px 80px' }}>
      {/* Officer Header Card */}
      <div style={{
        background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
        borderRadius: 18,
        padding: '24px 28px',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 12px 28px rgba(0,0,0,0.18)',
        marginBottom: 24,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: officer.avatarColor,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1.2rem',
              boxShadow: '0 6px 14px rgba(0,0,0,0.3)',
            }}>
              {officer.department}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#fff' }}>
                  {officer.name}
                </h1>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: 'rgba(255,255,255,0.12)',
                  color: '#93C5FD',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                }}>
                  {officer.designation}
                </span>
              </div>
              <div style={{ fontSize: '0.84rem', color: '#94A3B8', marginTop: 4 }}>
                🏛️ {officer.departmentName} · 📍 {officer.localBody} {officer.wardAssigned ? `(${officer.wardAssigned})` : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => setView('authority-login')}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.15)',
                color: '#E2E8F0',
                padding: '8px 14px',
                borderRadius: 8,
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🔄 Switch Officer
            </button>
            <button
              onClick={() => {
                logoutOfficer();
                onLogout();
                setView('home');
              }}
              style={{
                background: '#EF4444',
                border: 'none',
                color: '#fff',
                padding: '8px 14px',
                borderRadius: 8,
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🚪 Logout
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 16,
        marginBottom: 24,
      }}>
        <div style={{ background: 'var(--card-bg, #fff)', padding: '18px 20px', borderRadius: 14, border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>Department Load</span>
            <span style={{ fontSize: '1.2rem' }}>📁</span>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0F172A', marginTop: 8 }}>{metrics.total}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: 2 }}>Total citizen tickets</div>
        </div>

        <div style={{ background: 'var(--card-bg, #fff)', padding: '18px 20px', borderRadius: 14, border: '1px solid #FECACA', boxShadow: '0 4px 12px rgba(239,68,68,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#DC2626', fontWeight: 700, textTransform: 'uppercase' }}>Critical / SLA Priority</span>
            <span style={{ fontSize: '1.2rem' }}>🚨</span>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#DC2626', marginTop: 8 }}>{metrics.critical}</div>
          <div style={{ fontSize: '0.74rem', color: '#991B1B', marginTop: 2 }}>High CV severity / Near hospitals</div>
        </div>

        <div style={{ background: 'var(--card-bg, #fff)', padding: '18px 20px', borderRadius: 14, border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#D97706', fontWeight: 600, textTransform: 'uppercase' }}>In Progress / Work Order</span>
            <span style={{ fontSize: '1.2rem' }}>⚙️</span>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#D97706', marginTop: 8 }}>{metrics.inProgress}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: 2 }}>Field engineers dispatched</div>
        </div>

        <div style={{ background: 'var(--card-bg, #fff)', padding: '18px 20px', borderRadius: 14, border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#16A34A', fontWeight: 600, textTransform: 'uppercase' }}>Resolved & Closed</span>
            <span style={{ fontSize: '1.2rem' }}>✅</span>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#16A34A', marginTop: 8 }}>{metrics.resolved}</div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: 2 }}>Redressed & verified</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{
        background: 'var(--card-bg, #fff)',
        padding: '16px 20px',
        borderRadius: 14,
        border: '1px solid #E2E8F0',
        marginBottom: 20,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}>
        {/* Dept Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748B', marginRight: 4 }}>Jurisdiction:</span>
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
                borderColor: selectedDeptFilter === tab.id ? '#2563EB' : '#E2E8F0',
                background: selectedDeptFilter === tab.id ? '#EFF6FF' : '#F8FAFC',
                color: selectedDeptFilter === tab.id ? '#1D4ED8' : '#475569',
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
              border: '1px solid #CBD5E1',
              fontSize: '0.8rem',
              background: '#fff',
              outline: 'none',
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Action</option>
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
              borderColor: selectedPriorityFilter === 'CRITICAL' ? '#DC2626' : '#E2E8F0',
              background: selectedPriorityFilter === 'CRITICAL' ? '#FEF2F2' : '#F8FAFC',
              color: selectedPriorityFilter === 'CRITICAL' ? '#DC2626' : '#475569',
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
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          padding: '48px 24px',
          textAlign: 'center',
          border: '1px dashed #CBD5E1',
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🎉</div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>No Grievances in this Queue</h3>
          <p style={{ margin: '6px 0 0', color: '#64748B', fontSize: '0.85rem' }}>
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
                  background: 'var(--card-bg, #fff)',
                  borderRadius: 14,
                  border: isCritical ? '1px solid #FCA5A5' : '1px solid #E2E8F0',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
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
                  borderBottom: isExpanded ? '1px solid #F1F5F9' : 'none',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    {/* Thumbnail */}
                    {report.imageBase64 ? (
                      <img
                        src={report.imageBase64}
                        alt="Issue"
                        style={{ width: 54, height: 54, borderRadius: 8, objectFit: 'cover', border: '1px solid #CBD5E1' }}
                      />
                    ) : (
                      <div style={{
                        width: 54,
                        height: 54,
                        borderRadius: 8,
                        background: '#F1F5F9',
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
                        <span style={{ fontWeight: 800, fontSize: '0.96rem', color: '#0F172A' }}>
                          {report.issueType}
                        </span>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: dept === 'PWD' ? '#FEF3C7' : dept === 'KSEB' ? '#FEF9C3' : '#DBEAFE',
                          color: dept === 'PWD' ? '#92400E' : dept === 'KSEB' ? '#854D0E' : '#1E40AF',
                        }}>
                          Dept: {dept}
                        </span>
                        {isCritical && (
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            background: '#FEE2E2',
                            color: '#991B1B',
                          }}>
                            🚨 CRITICAL
                          </span>
                        )}
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: report.stage === 'RESOLVED' ? '#DCFCE7' : report.stage === 'IN_PROGRESS' ? '#FEF3C7' : '#F1F5F9',
                          color: report.stage === 'RESOLVED' ? '#166534' : report.stage === 'IN_PROGRESS' ? '#B45309' : '#475569',
                        }}>
                          Status: {report.stage || 'REPORTED'}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: 4 }}>
                        📍 {report.location.address || 'Location Coordinates Logged'} · 🕒 {new Date(report.createdAt).toLocaleString()}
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
                        background: '#F8FAFC',
                        border: '1px solid #CBD5E1',
                        color: '#475569',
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
                  <div style={{ padding: '20px', background: '#F8FAFC' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                      {/* CV Detection & Visual Verification */}
                      <div style={{ background: '#fff', padding: '16px', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>🤖</span> Computer Vision (YOLOv11) Analysis
                        </div>
                        {report.cvAnalysis?.detected ? (
                          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.6 }}>
                            <div><strong>Defect Detected:</strong> {report.cvAnalysis.issue_type || 'Pothole'}</div>
                            <div><strong>Model Confidence:</strong> {(report.cvAnalysis.confidence * 100).toFixed(1)}%</div>
                            <div><strong>Surface Severity:</strong> <span style={{ fontWeight: 700, color: report.cvAnalysis.severity === 'HIGH' ? '#DC2626' : '#D97706' }}>{report.cvAnalysis.severity}</span></div>
                            <div><strong>Detected Bounding Boxes:</strong> {report.cvAnalysis.boxes_count || 1}</div>
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.8rem', color: '#64748B' }}>
                            Visual defect scan passed or manual citizen report.
                          </div>
                        )}
                      </div>

                      {/* GIS Spatial Context & Road Snapping */}
                      <div style={{ background: '#fff', padding: '16px', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>🗺️</span> GIS Spatial & Road Snapping
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.6 }}>
                          <div><strong>Snapped Road:</strong> {report.gisJurisdiction?.road?.road_name || 'Municipal Corridor'}</div>
                          <div><strong>Statutory Owner:</strong> <span style={{ fontWeight: 700 }}>{report.gisJurisdiction?.road?.agency_owner || 'Kerala PWD / Local Body'}</span></div>
                          <div><strong>Administrative Ward:</strong> {typeof report.gisJurisdiction?.ward === 'object' ? (report.gisJurisdiction?.ward?.ward_name || report.gisJurisdiction?.ward?.ward_number) : (report.gisJurisdiction?.ward || 'Central Division')}</div>
                          <div><strong>Critical Zone Indicator:</strong> {report.gisJurisdiction?.is_critical_zone ? '🚨 Yes (Sensitive Public Area)' : 'Normal Zone'}</div>
                        </div>
                      </div>

                      {/* RAG Legal Statutory Authority */}
                      <div style={{ background: '#fff', padding: '16px', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>⚖️</span> RAG Statutory Legal Routing
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.6 }}>
                          <div><strong>Assigned Authority:</strong> {report.ragRouting?.authority || 'Kerala Local Self Government'}</div>
                          <div><strong>Department Routing:</strong> {report.ragRouting?.department_type || 'LSGD'}</div>
                          {report.ragRouting?.citations && report.ragRouting.citations.length > 0 && (
                            <div style={{ marginTop: 6, padding: '6px 8px', background: '#F1F5F9', borderRadius: 6, fontSize: '0.74rem' }}>
                              📜 <strong>Statutory Citation:</strong> {report.ragRouting.citations[0].section_or_clause} - {report.ragRouting.citations[0].source_doc}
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

      {/* Take Action / Status Update Modal */}
      {actionReportId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: 16,
        }}>
          <div style={{
            background: '#fff',
            borderRadius: 16,
            maxWidth: 520,
            width: '100%',
            padding: '24px 28px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                ⚡ Redressal & Work Order Dispatch
              </h3>
              <button
                onClick={() => setActionReportId(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            {actionSuccessMsg ? (
              <div style={{ background: '#DCFCE7', color: '#166534', padding: '16px', borderRadius: 10, textAlign: 'center', fontWeight: 700 }}>
                ✅ {actionSuccessMsg}
              </div>
            ) : (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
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
                          borderColor: newStatus === stage ? '#2563EB' : '#E2E8F0',
                          background: newStatus === stage ? '#EFF6FF' : '#F8FAFC',
                          color: newStatus === stage ? '#1D4ED8' : '#475569',
                          cursor: 'pointer',
                        }}
                      >
                        {stage === 'ASSIGNED' ? '1. Assigned' : stage === 'IN_PROGRESS' ? '2. In Progress' : '3. Resolved'}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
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
                      border: '1px solid #CBD5E1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                    Inter-Departmental Re-routing (Optional):
                  </label>
                  <select
                    value={reassignDept}
                    onChange={(e) => setReassignDept(e.target.value as any)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid #CBD5E1',
                      fontSize: '0.85rem',
                      background: '#fff',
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
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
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
                      border: '1px solid #CBD5E1',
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
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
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
    </div>
  );
}
