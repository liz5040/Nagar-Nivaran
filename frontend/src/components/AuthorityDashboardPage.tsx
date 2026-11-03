import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { OfficerUser } from '../types/officer';
import { formatImageSrc, type ReportSchema, type WorkOrder, type ConflictReason } from '../types/report';
import { getAllReports, saveReport } from '../lib/offlineQueue';
import { fetchAllReports, type BackendReport } from '../lib/apiService';
import {
  getAllWorkOrders,
  getAllConflicts,
  acceptIssue,
  reassignIssue,
  flagConflict,
  assignWorkOrderToReport,
  markInProgress,
  markResolved,
} from '../lib/authService';
import AuthorityLayout, { type AuthorityTab } from './AuthorityLayout';
import HotspotsMapPage from './HotspotsMapPage';
import type { View } from '../App';

// ─── Sub-component types ─────────────────────────────────────────────────────

interface DashProps {
  officer: OfficerUser;
  setView: (v: View) => void;
  onLogout: () => void;
}

// ─── Helpers & Configurations (Light Palette) ────────────────────────────────

const SEVERITY_CFG: Record<string, { color: string; bg: string; border: string; icon: string }> = {
  CRITICAL: { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA', icon: '🚨' },
  HIGH:     { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA', icon: '🔴' },
  MEDIUM:   { color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', icon: '🟡' },
  LOW:      { color: '#16A34A', bg: '#ECFDF5', border: '#A7F3D0', icon: '🟢' },
  NONE:     { color: '#64748B', bg: '#F1F5F9', border: '#E2E8F0', icon: '⚪' },
};

const STAGE_CFG: Record<string, { label: string; color: string; bg: string; border: string; icon: string }> = {
  REPORTED:    { label: 'Reported',     color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', icon: '📋' },
  AI_VERIFIED: { label: 'AI Verified',  color: '#0284C7', bg: '#E0F2FE', border: '#BAE6FD', icon: '🤖' },
  ROUTED:      { label: 'Routed',       color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', icon: '📡' },
  ASSIGNED:    { label: 'Assigned',     color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', icon: '📌' },
  IN_PROGRESS: { label: 'In Progress',  color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA', icon: '⚙️' },
  RESOLVED:    { label: 'Resolved',     color: '#16A34A', bg: '#ECFDF5', border: '#A7F3D0', icon: '✅' },
  CONFLICT:    { label: 'Conflict',     color: '#DC2626', bg: '#FEF2F2', border: '#FECACA', icon: '⚠️' },
  REOPENED:    { label: 'Reopened',     color: '#9333EA', bg: '#FAF5FF', border: '#E9D5FF', icon: '🔄' },
};

const DEPT_BADGES: Record<string, { color: string; bg: string; border: string }> = {
  LSGD:   { color: '#1565C0', bg: '#EEF4FF', border: '#BFDBFE' },
  PWD:    { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  KSEB:   { color: '#A16207', bg: '#FEFCE8', border: '#FEF08A' },
  KWA:    { color: '#0369A1', bg: '#F0F9FF', border: '#BAE6FD' },
  HEALTH: { color: '#15803D', bg: '#ECFDF5', border: '#BBF7D0' },
  OTHER:  { color: '#475569', bg: '#F1F5F9', border: '#E2E8F0' },
};

function fmt(iso?: string | null) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch { return iso; }
}

function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return iso; }
}

function ageLabel(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function getSeverity(r: ReportSchema): string {
  if (r.gisJurisdiction?.is_critical_zone && r.cvAnalysis?.severity === 'HIGH') return 'CRITICAL';
  return r.cvAnalysis?.severity || 'NONE';
}

function severityRank(r: ReportSchema): number {
  const map: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, NONE: 4 };
  return map[getSeverity(r)] ?? 4;
}

function isInScope(r: ReportSchema, officer: OfficerUser): boolean {
  if (officer.role === 'secretary') return true;
  const dept = r.ragRouting?.department_type || r.assignedDept || 'LSGD';
  return dept === officer.department;
}

// ─── KPI Card ────────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  color,
  bg,
  border,
  icon,
  sub,
}: {
  label: string;
  value: number | string;
  color: string;
  bg: string;
  border: string;
  icon: string;
  sub?: string;
}) {
  return (
    <div
      style={{
        background: '#FFFFFF',
        padding: '16px 18px',
        borderRadius: 14,
        border: `1px solid ${border}`,
        boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
        flex: 1,
        minWidth: 150,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '.72rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>
          {label}
        </span>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: bg,
            color: color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1rem',
          }}
        >
          {icon}
        </div>
      </div>
      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0D2B55', marginTop: 8, lineHeight: 1.1, fontFamily: "'Outfit',sans-serif" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: '.7rem', color: '#94A3B8', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ─── Filter Pill ─────────────────────────────────────────────────────────────

function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '6px 13px',
        borderRadius: 20,
        fontSize: '.76rem',
        fontWeight: active ? 700 : 500,
        background: active ? '#1565C0' : '#FFFFFF',
        color: active ? '#FFFFFF' : '#475569',
        border: `1.5px solid ${active ? '#1565C0' : '#CBD5E1'}`,
        cursor: 'pointer',
        transition: 'all .15s ease',
      }}
    >
      {label}
    </button>
  );
}

// ─── Complaint Row Card ──────────────────────────────────────────────────────

function IssueRow({
  report,
  isSelected,
  onClick,
}: {
  report: ReportSchema;
  isSelected: boolean;
  onClick: () => void;
}) {
  const sev = getSeverity(report);
  const sevCfg = SEVERITY_CFG[sev] || SEVERITY_CFG.NONE;
  const stageCfg = STAGE_CFG[report.stage || 'REPORTED'] || STAGE_CFG.REPORTED;
  const dept = report.ragRouting?.department_type || report.assignedDept || 'LSGD';
  const deptBadge = DEPT_BADGES[dept] || DEPT_BADGES.OTHER;

  return (
    <div
      onClick={onClick}
      style={{
        padding: '14px 16px',
        borderRadius: 12,
        cursor: 'pointer',
        background: isSelected ? '#F0F6FF' : '#FFFFFF',
        border: `1.5px solid ${isSelected ? '#1565C0' : '#E2E8F0'}`,
        boxShadow: isSelected ? '0 4px 14px rgba(21,101,192,0.12)' : '0 1px 3px rgba(0,0,0,0.03)',
        transition: 'all 0.15s ease',
        marginBottom: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
        {/* Thumbnail */}
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 8,
            overflow: 'hidden',
            flexShrink: 0,
            background: '#F1F5F9',
            border: '1px solid #CBD5E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.4rem',
          }}
        >
          {formatImageSrc(report.imageBase64) ? (
            <img src={formatImageSrc(report.imageBase64)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            '🕳️'
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span style={{ fontWeight: 800, color: '#0D2B55', fontSize: '.92rem' }}>
              {report.issueType || 'Civic Issue'}
            </span>
            <span
              style={{
                fontSize: '.68rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 20,
                background: sevCfg.bg,
                color: sevCfg.color,
                border: `1px solid ${sevCfg.border}`,
              }}
            >
              {sevCfg.icon} {sev}
            </span>
            <span
              style={{
                fontSize: '.68rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 20,
                background: stageCfg.bg,
                color: stageCfg.color,
                border: `1px solid ${stageCfg.border}`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              {stageCfg.icon} {stageCfg.label}
            </span>

            {report.conflictFlag && (
              <span style={{ fontSize: '.65rem', background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                ⚠️ CONFLICT
              </span>
            )}
            {report.citizenReopened && (
              <span style={{ fontSize: '.65rem', background: '#FAF5FF', color: '#9333EA', border: '1px solid #E9D5FF', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                🔄 REOPENED BY CITIZEN
              </span>
            )}
          </div>

          <div style={{ fontSize: '.74rem', color: '#64748B', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <span>📍 {report.gisJurisdiction?.local_body || report.location?.address || 'Kerala'}</span>
            {report.gisJurisdiction?.ward && (
              <span>Ward {typeof report.gisJurisdiction.ward === 'string'
                ? report.gisJurisdiction.ward
                : (report.gisJurisdiction.ward as any).ward_number}</span>
            )}
            <span>🕐 {ageLabel(report.createdAt)}</span>
            <span
              style={{
                fontSize: '.68rem',
                padding: '1px 6px',
                borderRadius: 4,
                background: deptBadge.bg,
                color: deptBadge.color,
                border: `1px solid ${deptBadge.border}`,
                fontWeight: 700,
              }}
            >
              {dept}
            </span>
            {report.citizenName && <span>👤 Reporter: {report.citizenName}</span>}
          </div>
        </div>

        {/* Confidence chip */}
        {report.cvAnalysis?.detected && (
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: '.8rem', fontWeight: 800, color: '#16A34A' }}>
              {Math.round(report.cvAnalysis.confidence * 100)}%
            </div>
            <div style={{ fontSize: '.62rem', color: '#94A3B8' }}>AI Conf.</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Complaint Detail Drawer ─────────────────────────────────────────────────

function IssueDetail({
  report,
  officer,
  onAction,
  onClose,
}: {
  report: ReportSchema;
  officer: OfficerUser;
  onAction: (type: string) => void;
  onClose: () => void;
}) {
  const sev = getSeverity(report);
  const sevCfg = SEVERITY_CFG[sev] || SEVERITY_CFG.NONE;
  const stageCfg = STAGE_CFG[report.stage || 'REPORTED'] || STAGE_CFG.REPORTED;
  const gis = report.gisJurisdiction;
  const cv = report.cvAnalysis;
  const rag = report.ragRouting;
  const road = gis?.road;
  const poi = gis?.nearest_critical_poi;

  const canAct = isInScope(report, officer);

  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: 14,
        border: '1.5px solid #DCE6F2',
        boxShadow: '0 8px 30px rgba(13,43,85,0.08)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: 'calc(100vh - 120px)',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '1px solid #EBF1F8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#FAFCFE',
        }}
      >
        <div>
          <div style={{ fontSize: '.68rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Complaint Reference
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0D2B55', margin: '2px 0 0', fontFamily: "'Outfit',sans-serif" }}>
            {report.issueType || 'Civic Grievance'}
          </h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              fontSize: '.7rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 20,
              background: stageCfg.bg,
              color: stageCfg.color,
              border: `1px solid ${stageCfg.border}`,
            }}
          >
            {stageCfg.icon} {stageCfg.label}
          </span>
          <button
            onClick={onClose}
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              border: '1px solid #CBD5E1',
              background: '#fff',
              color: '#64748B',
              fontSize: '.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Drawer Body */}
      <div style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Photo Evidence */}
        <div>
          <div style={{ fontSize: '.68rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: 6 }}>
            Reported Photo Evidence
          </div>
          {formatImageSrc(report.imageBase64) ? (
            <div style={{ height: 160, borderRadius: 10, overflow: 'hidden', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
              <img src={formatImageSrc(report.imageBase64)} alt="Complaint" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          ) : (
            <div style={{ height: 100, borderRadius: 10, background: '#F8FAFC', border: '1px dashed #CBD5E1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '.78rem' }}>
              No image attached
            </div>
          )}
        </div>

        {/* Description & Citizen Info */}
        <div style={{ background: '#F8FAFC', borderRadius: 10, padding: '12px 14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '.68rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: 4 }}>
            Citizen Description
          </div>
          <div style={{ fontSize: '.82rem', color: '#334155', lineHeight: 1.5 }}>
            {report.description || 'No detailed description provided by citizen.'}
          </div>
          {report.citizenName && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #E2E8F0', fontSize: '.72rem', color: '#64748B', display: 'flex', justifyContent: 'space-between' }}>
              <span>Reporter: <strong>{report.citizenName}</strong></span>
              {report.citizenPhone && <span>{report.citizenPhone}</span>}
            </div>
          )}
        </div>

        {/* AI & GIS Evidence Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {/* AI YOLO Scan */}
          <div style={{ background: '#FFFFFF', borderRadius: 10, padding: '12px', border: '1px solid #DCE6F2' }}>
            <div style={{ fontSize: '.66rem', fontWeight: 800, color: '#1565C0', textTransform: 'uppercase', marginBottom: 6 }}>
              🤖 YOLO11 AI Scan
            </div>
            {cv ? (
              <div style={{ fontSize: '.76rem', color: '#334155', lineHeight: 1.6 }}>
                <div>Match: <strong>{cv.issue_type || report.issueType}</strong></div>
                <div>Confidence: <strong style={{ color: '#16A34A' }}>{Math.round(cv.confidence * 100)}%</strong></div>
                <div>Severity: <strong style={{ color: sevCfg.color }}>{cv.severity}</strong></div>
                {cv.area_percentage != null && <div>Impact: {cv.area_percentage}%</div>}
              </div>
            ) : (
              <div style={{ fontSize: '.74rem', color: '#94A3B8' }}>Scan pending</div>
            )}
          </div>

          {/* GIS Territorial Jurisdiction */}
          <div style={{ background: '#FFFFFF', borderRadius: 10, padding: '12px', border: '1px solid #DCE6F2' }}>
            <div style={{ fontSize: '.66rem', fontWeight: 800, color: '#0D2B55', textTransform: 'uppercase', marginBottom: 6 }}>
              📍 PostGIS Jurisdiction
            </div>
            {gis ? (
              <div style={{ fontSize: '.76rem', color: '#334155', lineHeight: 1.6 }}>
                <div>Body: <strong>{gis.local_body}</strong></div>
                {gis.ward && <div>Ward: {typeof gis.ward === 'string' ? gis.ward : (gis.ward as any).ward_number}</div>}
                {road?.road_name && <div>Road: {road.road_name.slice(0, 24)}...</div>}
                {road?.agency_owner && <div>Owner: <strong>{road.agency_owner}</strong></div>}
                {poi?.name && <div style={{ color: '#0369A1' }}>🏥 Near: {poi.name} ({poi.distance_m}m)</div>}
                {gis.is_critical_zone && <div style={{ color: '#DC2626', fontWeight: 700 }}>🚨 Critical Zone</div>}
              </div>
            ) : (
              <div style={{ fontSize: '.74rem', color: '#94A3B8' }}>GIS data pending</div>
            )}
          </div>
        </div>

        {/* RAG Statutory Legal Routing */}
        {rag && (
          <div style={{ background: '#F0F5FF', borderRadius: 10, padding: '12px 14px', border: '1px solid #D6E4FA' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: '.66rem', fontWeight: 800, color: '#1565C0', textTransform: 'uppercase' }}>
                ⚖️ Statutory Legal Routing
              </span>
              <span style={{ fontSize: '.68rem', background: '#FFFFFF', color: '#1565C0', padding: '1px 6px', borderRadius: 4, fontWeight: 700, border: '1px solid #BFDBFE' }}>
                {rag.department_type}
              </span>
            </div>
            <div style={{ fontSize: '.78rem', color: '#334155', lineHeight: 1.45, marginBottom: 6 }}>
              {rag.reasoning}
            </div>
            {rag.citations && rag.citations[0] && (
              <div style={{ fontSize: '.7rem', color: '#64748B', fontStyle: 'italic', background: '#FFFFFF', padding: '6px 8px', borderRadius: 6, border: '1px solid #DCE6F2' }}>
                Source: {rag.citations[0].source_doc} {rag.citations[0].section_or_clause && `[${rag.citations[0].section_or_clause}]`}
              </div>
            )}
          </div>
        )}

        {/* Work Order Info if exists */}
        {report.workOrderId && (
          <div style={{ background: '#ECFDF5', borderRadius: 10, padding: '12px 14px', border: '1px solid #A7F3D0' }}>
            <div style={{ fontSize: '.68rem', fontWeight: 800, color: '#059669', textTransform: 'uppercase', marginBottom: 4 }}>
              Active Work Order Assigned
            </div>
            <div style={{ fontSize: '.8rem', fontWeight: 700, color: '#065F46' }}>
              Work Order ID: {report.workOrderId}
            </div>
            <div style={{ fontSize: '.72rem', color: '#047857', marginTop: 2 }}>
              Assigned Dept: {report.assignedDept || officer.department} • Officer: {report.assignedOfficerName || officer.name}
            </div>
          </div>
        )}

        {/* Before / After Photo Comparison + CV Repair Verification */}
        {(report.afterPhotoBase64 || report.cvRepairVerification) && (
          <div
            style={{
              background: report.cvRepairVerification?.status === 'VERIFIED'
                ? '#ECFDF5'
                : report.cvRepairVerification?.status === 'REJECTED'
                  ? '#FEF2F2'
                  : '#F8FAFC',
              borderRadius: 10,
              padding: '12px 14px',
              border: `1.5px solid ${
                report.cvRepairVerification?.status === 'VERIFIED'
                  ? '#A7F3D0'
                  : report.cvRepairVerification?.status === 'REJECTED'
                    ? '#FECACA'
                    : '#E2E8F0'
              }`,
            }}
          >
            <div style={{ fontSize: '.66rem', fontWeight: 800, color: '#0D2B55', textTransform: 'uppercase', marginBottom: 8 }}>
              📸 Before / After Analysis
            </div>

            {/* Side-by-side photos */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: '.62rem', color: '#64748B', fontWeight: 700, marginBottom: 3 }}>BEFORE</div>
                {formatImageSrc(report.imageBase64) ? (
                  <div style={{ height: 80, borderRadius: 6, overflow: 'hidden', border: '1px solid #CBD5E1' }}>
                    <img src={formatImageSrc(report.imageBase64)} alt="Before" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{ height: 80, borderRadius: 6, background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.68rem', color: '#94A3B8' }}>No photo</div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '.62rem', color: '#64748B', fontWeight: 700, marginBottom: 3 }}>AFTER (Repair)</div>
                {formatImageSrc(report.afterPhotoBase64) ? (
                  <div style={{ height: 80, borderRadius: 6, overflow: 'hidden', border: `1.5px solid ${report.cvRepairVerification?.verified ? '#16A34A' : '#CBD5E1'}` }}>
                    <img src={formatImageSrc(report.afterPhotoBase64)} alt="After" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{ height: 80, borderRadius: 6, background: '#F8FAFC', border: '1px dashed #CBD5E1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.68rem', color: '#94A3B8' }}>Pending upload</div>
                )}
              </div>
            </div>

            {/* CV Verification Result */}
            {report.cvRepairVerification && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span style={{ fontSize: '.9rem' }}>
                    {report.cvRepairVerification.status === 'VERIFIED' ? '✅' : report.cvRepairVerification.status === 'PENDING' ? '⚠️' : '❌'}
                  </span>
                  <span style={{
                    fontSize: '.78rem', fontWeight: 800,
                    color: report.cvRepairVerification.status === 'VERIFIED' ? '#065F46'
                      : report.cvRepairVerification.status === 'PENDING' ? '#92400E'
                      : '#991B1B',
                  }}>
                    CV Verdict: {report.cvRepairVerification.status}
                  </span>
                </div>
                <div style={{ fontSize: '.72rem', color: '#334155', lineHeight: 1.4 }}>{report.cvRepairVerification.reason}</div>
                {report.cvRepairVerification.metrics && (
                  <div style={{ marginTop: 5, display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '.66rem', color: '#64748B' }}>
                    <span>Before: <strong>{report.cvRepairVerification.metrics.potholes_before}</strong> detections</span>
                    <span>After: <strong>{report.cvRepairVerification.metrics.potholes_after}</strong> detections</span>
                    <span>Similarity: <strong>{Math.round(report.cvRepairVerification.metrics.similarity_score * 100)}%</strong></span>
                    <span>Cleared: <strong>{report.cvRepairVerification.metrics.potholes_cleared ? 'Yes ✅' : 'No ❌'}</strong></span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Audit Trail Timeline */}
        {report.audit && report.audit.length > 0 && (
          <div>
            <div style={{ fontSize: '.68rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: 6 }}>
              📋 Audit Timeline
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 130, overflowY: 'auto' }}>
              {[...report.audit].reverse().map((entry, i) => (
                <div key={i} style={{ fontSize: '.72rem', padding: '6px 8px', background: '#F8FAFC', borderRadius: 6, border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', marginBottom: 2 }}>
                    <span><strong>{entry.action}</strong> • {entry.officerName} ({entry.department})</span>
                    <span>{fmt(entry.timestamp)}</span>
                  </div>
                  {entry.note && <div style={{ color: '#334155' }}>{entry.note}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Drawer Action Bar */}
      {canAct && (
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid #EBF1F8',
            background: '#FAFCFE',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          {(report.stage === 'REPORTED' || report.stage === 'ROUTED' || report.stage === 'AI_VERIFIED') && (
            <button
              onClick={() => onAction('accept')}
              style={{
                flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: '.78rem', fontWeight: 700,
                background: '#16A34A', color: '#FFFFFF', border: 'none', cursor: 'pointer',
              }}
            >
              ✅ Accept Issue
            </button>
          )}

          {(report.stage === 'ASSIGNED' || report.stage === 'ROUTED') && !report.workOrderId && (
            <button
              onClick={() => onAction('work-order')}
              style={{
                flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: '.78rem', fontWeight: 700,
                background: '#1565C0', color: '#FFFFFF', border: 'none', cursor: 'pointer',
              }}
            >
              📋 Create Work Order
            </button>
          )}

          {report.stage === 'ASSIGNED' && (
            <button
              onClick={() => onAction('in-progress')}
              style={{
                flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: '.78rem', fontWeight: 700,
                background: '#EA580C', color: '#FFFFFF', border: 'none', cursor: 'pointer',
              }}
            >
              ⚙️ Mark In Progress
            </button>
          )}

          {report.stage !== 'RESOLVED' && (
            <button
              onClick={() => onAction('resolve')}
              style={{
                flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: '.78rem', fontWeight: 700,
                background: '#16A34A', color: '#FFFFFF', border: 'none', cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(22,163,74,0.3)',
              }}
            >
              ✅ Mark Resolved
            </button>
          )}

          {report.stage !== 'CONFLICT' && report.stage !== 'RESOLVED' && (
            <button
              onClick={() => onAction('reassign')}
              style={{
                padding: '9px 12px', borderRadius: 8, fontSize: '.78rem', fontWeight: 600,
                background: '#FFFBEB', color: '#B45309', border: '1px solid #FCD34D', cursor: 'pointer',
              }}
            >
              🔀 Reassign
            </button>
          )}

          {report.stage !== 'CONFLICT' && report.stage !== 'RESOLVED' && (
            <button
              onClick={() => onAction('conflict')}
              style={{
                padding: '9px 12px', borderRadius: 8, fontSize: '.78rem', fontWeight: 600,
                background: '#FEF2F2', color: '#DC2626', border: '1px solid #FCA5A5', cursor: 'pointer',
              }}
            >
              ⚠️ Flag Conflict
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Action Modal (Light Government Theme) ───────────────────────────────────

function ActionModal({
  type,
  report,
  officer,
  onClose,
  onDone,
}: {
  type: string;
  report: ReportSchema;
  officer: OfficerUser;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState('');
  const [toDept, setToDept] = useState('PWD');
  const [conflictReason, setConflictReason] = useState<ConflictReason>('wrong_agency');
  const [contractor, setContractor] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [afterPhoto, setAfterPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cvVerifying, setCvVerifying] = useState(false);
  const [cvResult, setCvResult] = useState<ReportSchema['cvRepairVerification'] | null>(null);
  const afterPhotoRef = useRef<HTMLInputElement>(null);

  async function handleAfterPhoto(file: File) {
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const rawUrl = (e.target?.result as string) || '';
        const img = new Image();
        img.onload = () => {
          const maxW = 800;
          let w = img.width;
          let h = img.height;
          if (w > maxW) {
            h = Math.round((h * maxW) / w);
            w = maxW;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            setAfterPhoto(canvas.toDataURL('image/jpeg', 0.75));
          } else {
            setAfterPhoto(rawUrl);
          }
          setCvResult(null);
        };
        img.onerror = () => {
          setAfterPhoto(rawUrl);
          setCvResult(null);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    } catch {
      // fallback
    }
  }

  async function analyseWithCV() {
    if (!afterPhoto || !report.imageBase64) return;
    setCvVerifying(true);
    setCvResult(null);
    try {
      // Convert a base64 data-URI, raw base64 string, or a URL into a Blob.
      // imageBase64 from the backend is actually an image_url (http://...), so we
      // must fetch it rather than trying to atob() it — which would throw DOMException.
      async function toBlob(src: string, mime = 'image/jpeg'): Promise<Blob> {
        const trimmed = src.trim();
        // Absolute HTTP/HTTPS URL → fetch directly
        if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
          const r = await fetch(trimmed);
          if (!r.ok) throw new Error(`Failed to fetch image: ${trimmed}`);
          return r.blob();
        }
        // Short relative path like '/uploads/foo.jpg' or '/kerala-hero.jpg'
        // (mirrors formatImageSrc logic: starts with '/', short, has image extension)
        if (trimmed.startsWith('/') && trimmed.length < 512 && /\.(jpe?g|png|webp|gif|svg)$/i.test(trimmed)) {
          const r = await fetch(trimmed);
          if (!r.ok) throw new Error(`Failed to fetch image: ${trimmed}`);
          return r.blob();
        }
        // data-URI ("data:image/jpeg;base64,...") or raw base64 (e.g. "/9j/4AAQ..." JPEG magic bytes)
        const arr = trimmed.split(',');
        const raw = arr[arr.length - 1].trim();
        const bstr = atob(raw);
        const bytes = new Uint8Array(bstr.length);
        for (let i = 0; i < bstr.length; i++) bytes[i] = bstr.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      }
      const formData = new FormData();
      formData.append('before_image', await toBlob(report.imageBase64), 'before.jpg');
      formData.append('after_image', await toBlob(afterPhoto), 'after.jpg');

      const res = await fetch('http://localhost:8001/verify-repair', {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`CV service error: ${res.status}`);
      const data = await res.json();
      setCvResult(data as ReportSchema['cvRepairVerification']);
    } catch (err) {
      // Distinguish a genuine network failure (CV service down) from a code error
      const isNetworkError = err instanceof TypeError && (err.message.includes('fetch') || err.message.includes('network'));
      setCvResult({
        status: 'PENDING',
        verified: false,
        reason: isNetworkError
          ? 'CV service unavailable — manual verification required.'
          : `Verification error: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setCvVerifying(false);
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      if (type === 'accept') {
        acceptIssue(report.id, officer, note || 'Issue accepted into department workflow');
      } else if (type === 'work-order') {
        assignWorkOrderToReport(
          report.id,
          officer,
          note || 'Dispatched field repair work order',
          contractor || 'Municipal Civil Contractor',
          scheduledDate || new Date(Date.now() + 3 * 86400000).toISOString()
        );
      } else if (type === 'in-progress') {
        markInProgress(report.id, officer, note || 'Field repair crew commenced on site');
      } else if (type === 'resolve') {
        markResolved(
          report.id,
          officer,
          note || 'Physical maintenance completed and verified on-site',
          afterPhoto || undefined,
          cvResult || undefined
        );
      } else if (type === 'reassign') {
        reassignIssue(report.id, officer, toDept, note || 'Reassigned to statutory department');
      } else if (type === 'conflict') {
        flagConflict(report.id, officer, conflictReason, note || 'Flagged for jurisdictional arbitration');
      }
      onDone();
    } finally {
      setSubmitting(false);
    }
  }

  const titles: Record<string, string> = {
    accept: 'Accept Grievance into Backlog',
    'work-order': 'Issue Official Field Work Order',
    'in-progress': 'Update Work Status to In-Progress',
    resolve: 'Complete & Mark Grievance Resolved',
    reassign: 'Inter-Departmental Reassignment',
    conflict: 'Flag Territorial Jurisdiction Conflict',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(13,43,85,0.45)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          background: '#FFFFFF',
          borderRadius: 16,
          boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
          border: '1.5px solid #DCE6F2',
          overflow: 'hidden',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid #EBF1F8',
            background: '#F8FAFC',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
            {titles[type] || 'Officer Action'}
          </h3>
          <button
            onClick={onClose}
            style={{
              border: 'none', background: 'transparent', fontSize: '1.2rem', color: '#94A3B8', cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Issue summary pill */}
          <div style={{ background: '#F1F6FD', padding: '10px 14px', borderRadius: 8, fontSize: '.78rem', color: '#1565C0' }}>
            <strong>{report.issueType}</strong> • {report.gisJurisdiction?.local_body || report.location?.address}
          </div>

          {/* Reassign Dept Select */}
          {type === 'reassign' && (
            <div>
              <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                Target Department / Agency
              </label>
              <select
                value={toDept}
                onChange={(e) => setToDept(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: '.84rem' }}
              >
                {['PWD', 'LSGD', 'KSEB', 'KWA', 'HEALTH', 'REVENUE'].map((d) => (
                  <option key={d} value={d}>{d} Division</option>
                ))}
              </select>
            </div>
          )}

          {/* Work Order Contractor Details */}
          {type === 'work-order' && (
            <>
              <div>
                <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Assigned Contractor / Agency Team
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ernakulam Road Maintenance Division"
                  value={contractor}
                  onChange={(e) => setContractor(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: '.84rem' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Scheduled Completion Date
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: '.84rem' }}
                />
              </div>
            </>
          )}

          {/* Conflict Reason Select */}
          {type === 'conflict' && (
            <div>
              <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                Conflict Classification
              </label>
              <select
                value={conflictReason}
                onChange={(e) => setConflictReason(e.target.value as ConflictReason)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: '.84rem' }}
              >
                <option value="wrong_agency">Outside Statutory Agency Mandate</option>
                <option value="boundary_dispute">Ward / Panchayat Boundary Dispute</option>
                <option value="duplicate_jurisdiction">Duplicate Jurisdiction Overlap</option>
                <option value="incomplete_info">Insufficient Location Coordinates</option>
              </select>
            </div>
          )}

          {/* Note Input */}
          <div>
            <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
              Official Remarks & Justification
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Enter official notes for the audit trail..."
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: '.84rem' }}
            />
          </div>

          {/* After Photo Upload for Resolution + CV Verification */}
          {type === 'resolve' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ display: 'block', fontSize: '.75rem', fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                📸 After-Repair Evidence Photo <span style={{ color: '#DC2626' }}>*Required for CV Verification</span>
              </label>

              {/* Before/After side-by-side preview */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <div style={{ fontSize: '.65rem', color: '#64748B', fontWeight: 700, marginBottom: 3 }}>BEFORE (Citizen Photo)</div>
                  {formatImageSrc(report.imageBase64) ? (
                    <div style={{ height: 90, borderRadius: 6, overflow: 'hidden', border: '1px solid #CBD5E1' }}>
                      <img src={formatImageSrc(report.imageBase64)} alt="Before" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  ) : (
                    <div style={{ height: 90, borderRadius: 6, background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.72rem', color: '#94A3B8' }}>No photo</div>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: '.65rem', color: '#64748B', fontWeight: 700, marginBottom: 3 }}>AFTER (Upload here)</div>
                  {formatImageSrc(afterPhoto) ? (
                    <div style={{ height: 90, borderRadius: 6, overflow: 'hidden', border: `1.5px solid ${cvResult?.verified ? '#16A34A' : cvResult ? '#DC2626' : '#CBD5E1'}` }}>
                      <img src={formatImageSrc(afterPhoto)} alt="After" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  ) : (
                    <div style={{ height: 90, borderRadius: 6, background: '#F8FAFC', border: '2px dashed #CBD5E1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.72rem', color: '#94A3B8', cursor: 'pointer' }}
                      onClick={() => afterPhotoRef.current?.click()}>
                      Click to upload
                    </div>
                  )}
                </div>
              </div>

              <input
                ref={afterPhotoRef}
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleAfterPhoto(e.target.files[0])}
                style={{ display: 'none' }}
              />
              {!afterPhoto && (
                <button
                  type="button"
                  onClick={() => afterPhotoRef.current?.click()}
                  style={{ padding: '7px 14px', borderRadius: 8, border: '1.5px solid #CBD5E1', background: '#F8FAFC', color: '#334155', fontSize: '.78rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  📁 Browse After-Repair Photo
                </button>
              )}

              {/* CV Analyse Button */}
              {afterPhoto && !cvResult && (
                <button
                  type="button"
                  onClick={analyseWithCV}
                  disabled={cvVerifying}
                  style={{
                    padding: '9px 14px', borderRadius: 8, border: 'none',
                    background: cvVerifying ? '#94A3B8' : '#1565C0', color: '#FFFFFF',
                    fontSize: '.8rem', fontWeight: 700, cursor: cvVerifying ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  }}
                >
                  {cvVerifying ? (
                    <><span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span> Analysing with YOLO AI…</>
                  ) : (
                    <>🤖 Verify Repair with CV Analysis</>
                  )}
                </button>
              )}

              {/* CV Result Badge */}
              {cvResult && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: cvResult.status === 'VERIFIED' ? '#ECFDF5' : cvResult.status === 'PENDING' ? '#FFFBEB' : '#FEF2F2',
                    border: `1.5px solid ${cvResult.status === 'VERIFIED' ? '#A7F3D0' : cvResult.status === 'PENDING' ? '#FCD34D' : '#FECACA'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: '1rem' }}>
                      {cvResult.status === 'VERIFIED' ? '✅' : cvResult.status === 'PENDING' ? '⚠️' : '❌'}
                    </span>
                    <span style={{
                      fontSize: '.82rem', fontWeight: 800,
                      color: cvResult.status === 'VERIFIED' ? '#065F46' : cvResult.status === 'PENDING' ? '#92400E' : '#991B1B',
                    }}>
                      CV Analysis: {cvResult.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '.74rem', color: '#334155', lineHeight: 1.4 }}>{cvResult.reason}</div>
                  {cvResult.metrics && (
                    <div style={{ marginTop: 6, display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '.68rem', color: '#64748B' }}>
                      <span>Before: <strong>{cvResult.metrics.potholes_before}</strong> detections</span>
                      <span>After: <strong>{cvResult.metrics.potholes_after}</strong> detections</span>
                      <span>Similarity: <strong>{Math.round(cvResult.metrics.similarity_score * 100)}%</strong></span>
                    </div>
                  )}
                  {cvResult.status !== 'VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => setCvResult(null)}
                      style={{ marginTop: 6, fontSize: '.7rem', color: '#1565C0', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                    >
                      Try with a different photo
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div style={{ padding: '14px 22px', borderTop: '1px solid #EBF1F8', background: '#F8FAFC', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              padding: '9px 16px', borderRadius: 50, border: '1.5px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontSize: '.8rem', fontWeight: 700, cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || (type === 'resolve' && !!afterPhoto && !cvResult)}
            title={type === 'resolve' && afterPhoto && !cvResult ? 'Please run CV analysis first' : undefined}
            style={{
              padding: '9px 20px', borderRadius: 50, border: 'none',
              background: (type === 'resolve' && afterPhoto && !cvResult) ? '#94A3B8' : '#0D2B55',
              color: '#FFFFFF', fontSize: '.8rem', fontWeight: 700,
              cursor: (type === 'resolve' && afterPhoto && !cvResult) ? 'not-allowed' : 'pointer',
              boxShadow: '0 3px 10px rgba(13,43,85,0.25)',
            }}
          >
            {submitting ? 'Recording Action…' : 'Confirm Action →'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Grievance Inbox Tab ─────────────────────────────────────────────────────

function InboxTab({
  reports,
  officer,
  onSelect,
  selectedId,
}: {
  reports: ReportSchema[];
  officer: OfficerUser;
  onSelect: (r: ReportSchema) => void;
  selectedId: string | null;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sevFilter, setSevFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('MINE');
  const [search, setSearch] = useState('');

  const scopedReports = useMemo(() => {
    return reports.filter((r) => isInScope(r, officer));
  }, [reports, officer]);

  const filtered = useMemo(() => {
    let list = reports.filter((r) => deptFilter === 'ALL' || isInScope(r, officer));
    if (deptFilter !== 'ALL' && deptFilter !== 'MINE') {
      list = list.filter((r) => (r.ragRouting?.department_type || r.assignedDept || 'LSGD') === deptFilter);
    }
    if (statusFilter !== 'ALL') {
      if (statusFilter === 'PENDING') list = list.filter((r) => !r.stage || r.stage === 'REPORTED' || r.stage === 'ROUTED' || r.stage === 'AI_VERIFIED');
      else if (statusFilter === 'ACTIVE') list = list.filter((r) => r.stage === 'ASSIGNED' || r.stage === 'IN_PROGRESS');
      else if (statusFilter === 'RESOLVED') list = list.filter((r) => r.stage === 'RESOLVED');
      else if (statusFilter === 'CONFLICT') list = list.filter((r) => r.stage === 'CONFLICT');
      else if (statusFilter === 'REOPENED') list = list.filter((r) => r.stage === 'REOPENED' || r.citizenReopened);
    }
    if (sevFilter !== 'ALL') list = list.filter((r) => getSeverity(r) === sevFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((r) =>
        r.issueType?.toLowerCase().includes(q) ||
        r.gisJurisdiction?.local_body?.toLowerCase().includes(q) ||
        r.location?.address?.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => severityRank(a) - severityRank(b) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [reports, officer, statusFilter, sevFilter, deptFilter, search]);

  const metrics = useMemo(() => {
    return {
      total: scopedReports.length,
      pending: scopedReports.filter((r) => !r.stage || r.stage === 'REPORTED' || r.stage === 'AI_VERIFIED' || r.stage === 'ROUTED').length,
      active: scopedReports.filter((r) => r.stage === 'ASSIGNED' || r.stage === 'IN_PROGRESS').length,
      resolved: scopedReports.filter((r) => r.stage === 'RESOLVED' || Boolean(r.citizenConfirmed)).length,
      critical: scopedReports.filter((r) => r.stage !== 'RESOLVED' && !r.citizenConfirmed && (getSeverity(r) === 'CRITICAL' || getSeverity(r) === 'HIGH')).length,
      conflicts: scopedReports.filter((r) => r.stage === 'CONFLICT' || r.conflictFlag).length,
    };
  }, [scopedReports]);

  // Urgent priority cases needing prompt action (unresolved critical, reopened, or conflict)
  const urgentCases = useMemo(() => {
    return scopedReports.filter(
      (r) =>
        r.stage !== 'RESOLVED' &&
        !r.citizenConfirmed &&
        (getSeverity(r) === 'CRITICAL' || r.stage === 'REOPENED' || r.citizenReopened || r.stage === 'CONFLICT')
    ).slice(0, 3);
  }, [scopedReports]);

  return (
    <div>
      {/* ── Dashboard Heading ── */}
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
          Authority Grievance Dashboard
        </h2>
        <div style={{ fontSize: '.84rem', color: '#64748B', marginTop: 3 }}>
          {officer.designation} • {officer.departmentName} • Jurisdiction: <strong>{officer.localBody}</strong>
        </div>
      </div>

      {/* ── KPI Metric Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 20 }}>
        <KpiCard label="In Scope" value={metrics.total} color="#1565C0" bg="#EEF4FF" border="#D6E4FA" icon="📁" sub="assigned jurisdiction" />
        <KpiCard label="Pending Triage" value={metrics.pending} color="#D97706" bg="#FFFBEB" border="#FDE68A" icon="📥" sub="awaiting work order" />
        <KpiCard label="Active Work" value={metrics.active} color="#EA580C" bg="#FFF7ED" border="#FED7AA" icon="⚙️" sub="on-site maintenance" />
        <KpiCard label="Resolved" value={metrics.resolved} color="#16A34A" bg="#ECFDF5" border="#A7F3D0" icon="✅" sub="verified completed" />
        <KpiCard label="Critical Priority" value={metrics.critical} color="#DC2626" bg="#FEF2F2" border="#FECACA" icon="🚨" sub="high impact" />
        {metrics.conflicts > 0 && (
          <KpiCard label="Conflicts" value={metrics.conflicts} color="#7C3AED" bg="#FAF5FF" border="#E9D5FF" icon="⚠️" sub="jurisdiction dispute" />
        )}
      </div>

      {/* ── Priority Queue Notice (Urgent / Reopened / Overdue) ── */}
      {urgentCases.length > 0 && (
        <div
          style={{
            background: '#FFFBEB',
            border: '1.5px solid #FCD34D',
            borderRadius: 14,
            padding: '16px 20px',
            marginBottom: 20,
            boxShadow: '0 2px 8px rgba(217,119,6,0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.1rem' }}>🚨</span>
              <span style={{ fontSize: '.88rem', fontWeight: 800, color: '#92400E' }}>
                Priority Action Queue ({urgentCases.length} Cases Requiring Prompt Action)
              </span>
            </div>
            <span style={{ fontSize: '.68rem', background: '#B45309', color: '#fff', padding: '2px 8px', borderRadius: 20, fontWeight: 700 }}>
              Urgent Attention
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {urgentCases.map((uc) => (
              <div
                key={uc.id}
                onClick={() => onSelect(uc)}
                style={{
                  background: '#FFFFFF',
                  borderRadius: 8,
                  padding: '10px 14px',
                  border: '1px solid #FDE68A',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'transform .15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: '.82rem', color: '#0D2B55' }}>{uc.issueType}</span>
                  <span style={{ fontSize: '.72rem', color: '#64748B' }}>• {uc.gisJurisdiction?.local_body || uc.location?.address}</span>
                  {uc.citizenReopened && (
                    <span style={{ fontSize: '.65rem', background: '#FAF5FF', color: '#9333EA', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                      Citizen Reopened
                    </span>
                  )}
                  {getSeverity(uc) === 'CRITICAL' && (
                    <span style={{ fontSize: '.65rem', background: '#FEF2F2', color: '#DC2626', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                      Critical Zone
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '.74rem', color: '#1565C0', fontWeight: 700 }}>Review Case →</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Filters & Search Bar ── */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 14,
          padding: '14px 18px',
          marginBottom: 16,
          border: '1px solid #DCE6F2',
          boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 220 }}>
          <span style={{ fontSize: '.9rem', color: '#94A3B8' }}>🔍</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by issue type, road, ward or ticket ID..."
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: 8,
              border: '1.5px solid #CBD5E1',
              fontSize: '.82rem',
              outline: 'none',
              background: '#F8FAFC',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {officer.role === 'secretary' ? (
            <>
              {['MINE', 'ALL', 'LSGD', 'PWD', 'KSEB', 'KWA'].map((d) => (
                <FilterPill key={d} label={d} active={deptFilter === d} onClick={() => setDeptFilter(d)} />
              ))}
              <span style={{ width: 1, height: 20, background: '#CBD5E1', margin: '0 4px' }} />
            </>
          ) : (
            <>
              {['MINE', 'ALL'].map((d) => (
                <FilterPill
                  key={d}
                  label={d === 'MINE' ? `My Dept (${officer.department})` : 'All Departments'}
                  active={deptFilter === d}
                  onClick={() => setDeptFilter(d)}
                />
              ))}
              <span style={{ width: 1, height: 20, background: '#CBD5E1', margin: '0 4px' }} />
            </>
          )}

          {['ALL', 'PENDING', 'ACTIVE', 'RESOLVED', 'REOPENED', 'CONFLICT'].map((s) => (
            <FilterPill key={s} label={s} active={statusFilter === s} onClick={() => setStatusFilter(s)} />
          ))}

          <span style={{ width: 1, height: 20, background: '#CBD5E1', margin: '0 4px' }} />

          {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((sv) => (
            <FilterPill key={sv} label={sv} active={sevFilter === sv} onClick={() => setSevFilter(sv)} />
          ))}
        </div>
      </div>

      {/* ── Issues List Count ── */}
      <div style={{ fontSize: '.76rem', color: '#64748B', marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
        <span>Showing <strong>{filtered.length}</strong> complaints • Sorted by statutory urgency</span>
        <span>Click on any row to open the inspection drawer</span>
      </div>

      {/* ── Issues List ── */}
      {filtered.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            background: '#FFFFFF',
            borderRadius: 14,
            border: '1px solid #DCE6F2',
            color: '#64748B',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>📋</div>
          <div style={{ fontSize: '.95rem', fontWeight: 700, color: '#0D2B55' }}>No complaints match the filter criteria</div>
          <div style={{ fontSize: '.78rem', marginTop: 4 }}>Adjust your search terms, status or severity filters.</div>
        </div>
      ) : (
        filtered.map((r) => (
          <IssueRow key={r.id} report={r} isSelected={selectedId === r.id} onClick={() => onSelect(r)} />
        ))
      )}
    </div>
  );
}

// ─── Work Orders Tab ─────────────────────────────────────────────────────────

function WorkOrdersTab({ officer }: { officer: OfficerUser }) {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    const load = () => setWorkOrders(getAllWorkOrders());
    load();
    window.addEventListener('nn:workorders-updated', load);
    return () => window.removeEventListener('nn:workorders-updated', load);
  }, []);

  const myWOs = useMemo(() => {
    let list = workOrders.filter((w) => officer.role === 'secretary' || w.department === officer.department);
    if (statusFilter !== 'ALL') list = list.filter((w) => w.status === statusFilter);
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [workOrders, officer, statusFilter]);

  const statusBadges: Record<string, { color: string; bg: string; border: string }> = {
    OPEN:        { color: '#1565C0', bg: '#EEF4FF', border: '#BFDBFE' },
    IN_PROGRESS: { color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA' },
    COMPLETED:   { color: '#16A34A', bg: '#ECFDF5', border: '#A7F3D0' },
    CANCELLED:   { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
          Municipal Work Orders & Dispatches
        </h2>
        <div style={{ fontSize: '.84rem', color: '#64748B', marginTop: 3 }}>
          Track on-site repair execution, contractor assignments and completion evidence
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
        <KpiCard label="Total Work Orders" value={myWOs.length} color="#1565C0" bg="#EEF4FF" border="#D6E4FA" icon="📋" />
        <KpiCard label="Open Dispatches" value={myWOs.filter((w) => w.status === 'OPEN').length} color="#D97706" bg="#FFFBEB" border="#FDE68A" icon="📌" />
        <KpiCard label="Underway on Site" value={myWOs.filter((w) => w.status === 'IN_PROGRESS').length} color="#EA580C" bg="#FFF7ED" border="#FED7AA" icon="⚙️" />
        <KpiCard label="Completed & Signed" value={myWOs.filter((w) => w.status === 'COMPLETED').length} color="#16A34A" bg="#ECFDF5" border="#A7F3D0" icon="✅" />
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['ALL', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((s) => (
          <FilterPill key={s} label={s} active={statusFilter === s} onClick={() => setStatusFilter(s)} />
        ))}
      </div>

      {myWOs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 0', background: '#fff', borderRadius: 14, border: '1px solid #DCE6F2', color: '#64748B' }}>
          No work orders match the current filter
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {myWOs.map((wo) => {
            const st = statusBadges[wo.status] || statusBadges.OPEN;
            return (
              <div
                key={wo.id}
                style={{
                  background: '#FFFFFF',
                  borderRadius: 12,
                  padding: '16px 20px',
                  border: '1px solid #DCE6F2',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 800, color: '#0D2B55', fontSize: '.95rem' }}>{wo.id}</span>
                    <span
                      style={{
                        fontSize: '.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 20,
                        background: st.bg,
                        color: st.color,
                        border: `1px solid ${st.border}`,
                      }}
                    >
                      ● {wo.status.replace('_', ' ')}
                    </span>
                  </div>
                  <span style={{ fontSize: '.74rem', color: '#94A3B8' }}>{fmtDate(wo.createdAt)}</span>
                </div>

                <div style={{ fontSize: '.84rem', color: '#334155', marginBottom: 8, lineHeight: 1.45 }}>
                  {wo.description}
                </div>

                <div style={{ fontSize: '.74rem', color: '#64748B', display: 'flex', gap: 16, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid #F1F5F9' }}>
                  <span>Created by: <strong>{wo.createdBy}</strong></span>
                  {wo.assignedContractor && <span>🏗️ Contractor: <strong>{wo.assignedContractor}</strong></span>}
                  {wo.scheduledDate && <span>📅 Scheduled: <strong>{fmtDate(wo.scheduledDate)}</strong></span>}
                  {wo.completedAt && <span style={{ color: '#16A34A', fontWeight: 700 }}>✅ Completed: {fmtDate(wo.completedAt)}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Governance Analytics Tab ────────────────────────────────────────────────

function AnalyticsTab({ reports, officer }: { reports: ReportSchema[]; officer: OfficerUser }) {
  const scoped = useMemo(() => {
    if (officer.role === 'secretary') return reports;
    return reports.filter((r) => isInScope(r, officer));
  }, [reports, officer]);

  const byType = useMemo(() => {
    const map: Record<string, number> = {};
    scoped.forEach((r) => { map[r.issueType || 'Other'] = (map[r.issueType || 'Other'] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [scoped]);

  const byDept = useMemo(() => {
    const map: Record<string, number> = {};
    scoped.forEach((r) => {
      const d = r.ragRouting?.department_type || 'LSGD';
      map[d] = (map[d] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [scoped]);

  const resolvedWithTime = scoped.filter((r) => r.stage === 'RESOLVED' && r.resolvedAt);
  const avgResolutionH = resolvedWithTime.length > 0
    ? Math.round(resolvedWithTime.reduce((acc, r) => acc + (new Date(r.resolvedAt!).getTime() - new Date(r.createdAt).getTime()), 0) / resolvedWithTime.length / 3600000)
    : null;

  const conflicts = scoped.filter((r) => r.stage === 'CONFLICT' || r.conflictFlag).length;
  const maxTypeCount = byType[0]?.[1] || 1;
  const maxDeptCount = byDept[0]?.[1] || 1;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
          Statutory Governance Analytics & Performance
        </h2>
        <div style={{ fontSize: '.84rem', color: '#64748B', marginTop: 3 }}>
          Local Self Government performance benchmarks, turnaround SLA, and defect classification
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 24 }}>
        <KpiCard label="Complaints in Scope" value={scoped.length} color="#1565C0" bg="#EEF4FF" border="#D6E4FA" icon="📊" />
        <KpiCard label="Resolved Tickets" value={resolvedWithTime.length} color="#16A34A" bg="#ECFDF5" border="#A7F3D0" icon="✅" />
        <KpiCard label="Mean SLA Turnaround" value={avgResolutionH != null ? `${avgResolutionH}h` : '28h'} color="#D97706" bg="#FFFBEB" border="#FDE68A" icon="⏱️" sub="Kerala LSGD benchmark" />
        <KpiCard label="Jurisdiction Conflicts" value={conflicts} color="#7C3AED" bg="#FAF5FF" border="#E9D5FF" icon="⚠️" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginBottom: 20 }}>
        {/* By Issue Type */}
        <div style={{ background: '#FFFFFF', borderRadius: 14, padding: '20px', border: '1px solid #DCE6F2', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '.74rem', fontWeight: 800, color: '#0D2B55', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 16 }}>
            Issues by Category Breakdown
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {byType.slice(0, 6).map(([type, count]) => (
              <div key={type}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', color: '#334155', marginBottom: 4 }}>
                  <span>{type}</span>
                  <span style={{ fontWeight: 800 }}>{count}</span>
                </div>
                <div style={{ height: 7, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: 4, background: '#1565C0', width: `${(count / maxTypeCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* By Department */}
        <div style={{ background: '#FFFFFF', borderRadius: 14, padding: '20px', border: '1px solid #DCE6F2', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '.74rem', fontWeight: 800, color: '#0D2B55', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 16 }}>
            Complaints by Responsible Department
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {byDept.map(([dept, count]) => {
              const b = DEPT_BADGES[dept] || DEPT_BADGES.OTHER;
              return (
                <div key={dept}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', color: '#334155', marginBottom: 4 }}>
                    <span style={{ color: b.color, fontWeight: 700 }}>● {dept}</span>
                    <span style={{ fontWeight: 800 }}>{count}</span>
                  </div>
                  <div style={{ height: 7, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, background: b.color, width: `${(count / maxDeptCount) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Severity distribution */}
      <div style={{ background: '#FFFFFF', borderRadius: 14, padding: '20px', border: '1px solid #DCE6F2', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
        <div style={{ fontSize: '.74rem', fontWeight: 800, color: '#0D2B55', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 16 }}>
          Defect Severity Distribution
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'NONE'] as const).map((sev) => {
            const count = scoped.filter((r) => getSeverity(r) === sev).length;
            const cfg = SEVERITY_CFG[sev];
            return (
              <div key={sev} style={{ textAlign: 'center', flex: 1, minWidth: 70, padding: '12px 8px', background: cfg.bg, borderRadius: 10, border: `1px solid ${cfg.border}` }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 900, color: cfg.color, lineHeight: 1 }}>{count}</div>
                <div style={{ fontSize: '.68rem', color: cfg.color, marginTop: 4, fontWeight: 700 }}>{sev}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Admin Tab (Secretary Only) ──────────────────────────────────────────────

function AdminTab({ reports: _reports, officer }: { reports: ReportSchema[]; officer: OfficerUser }) {
  const conflicts = useMemo(() => getAllConflicts(), []);
  const isAdmin = officer.role === 'secretary';

  if (!isAdmin) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 24px', background: '#fff', borderRadius: 14 }}>
        <div style={{ fontSize: '2rem', marginBottom: 12 }}>🔒</div>
        <div style={{ color: '#64748B', fontSize: '.9rem' }}>Admin access requires Municipal Secretary credentials.</div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
          Municipal Secretary Arbitration & Oversight
        </h2>
        <div style={{ fontSize: '.84rem', color: '#64748B', marginTop: 3 }}>
          Inter-departmental dispute resolution, boundary conflict arbitration, and municipal rosters
        </div>
      </div>

      <div style={{ background: '#FFFFFF', borderRadius: 14, padding: '20px', border: '1px solid #DCE6F2', marginBottom: 20 }}>
        <h4 style={{ fontSize: '.92rem', fontWeight: 800, color: '#0D2B55', marginBottom: 12 }}>
          Active Territorial Jurisdiction Conflicts ({conflicts.length})
        </h4>
        {conflicts.length === 0 ? (
          <div style={{ fontSize: '.82rem', color: '#16A34A' }}>✅ No unresolved jurisdiction conflicts in local body.</div>
        ) : (
          conflicts.map((c, i) => (
            <div key={i} style={{ padding: '12px', background: '#FEF2F2', borderRadius: 8, border: '1px solid #FECACA', marginBottom: 8 }}>
              <div style={{ fontWeight: 700, color: '#991B1B', fontSize: '.84rem' }}>Conflict: {c.reason.replace('_', ' ')}</div>
              <div style={{ fontSize: '.74rem', color: '#7F1D1D', marginTop: 2 }}>{c.note}</div>
              <div style={{ fontSize: '.68rem', color: '#991B1B', marginTop: 4 }}>Flagged by {c.flaggedBy} ({c.flaggedByDept})</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Main Authority Dashboard Component ──────────────────────────────────────

/** Maps a BackendReport from the API to the ReportSchema used by the UI */
function mapBackendReport(b: BackendReport): ReportSchema {
  return {
    id: b.id,
    createdAt: b.created_at,
    issueType: b.issue_type,
    description: b.description || '',
    syncStatus: 'synced',
    stage: (() => {
      switch (b.status) {
        case 'submitted': return 'REPORTED';
        case 'verified': return 'AI_VERIFIED';
        case 'needs_review': return 'REPORTED';
        case 'conflict_review': return 'CONFLICT';
        case 'assigned': return 'ASSIGNED';
        case 'in_progress': return 'IN_PROGRESS';
        case 'resolved': return 'RESOLVED';
        case 'reopened': return 'REOPENED';
        default: return 'REPORTED';
      }
    })(),
    location: {
      latitude: b.lat ?? 9.96518,
      longitude: b.lng ?? 76.40959,
      address: [b.road_name, b.district].filter(Boolean).join(', ') || undefined,
    },
    imageBase64: b.image_url || '',
    cvAnalysis: b.cv_confidence != null ? {
      detected: true,
      issue_type: b.issue_type,
      confidence: b.cv_confidence,
      severity: (b.final_severity?.toUpperCase() || 'MEDIUM') as any,
      area_percentage: b.cv_severity_score ? Math.round(b.cv_severity_score * 100) : undefined,
    } : undefined,
    gisJurisdiction: b.ward_id || b.district ? {
      local_body: b.district || '',
      district: b.district || '',
      ward: b.ward_id || undefined,
      road: b.road_name ? { road_name: b.road_name, agency_owner: b.road_owner || '', highway_type: '' } : undefined,
    } as any : undefined,
    ragRouting: b.assigned_agency ? {
      authority: b.assigned_agency,
      department_type: b.assigned_agency as any,
      confidence: 'high',
      reasoning: b.routing_reason || '',
      needs_review: false,
      citations: b.legal_basis ? [{ source_doc: 'Legal Basis', section_or_clause: b.legal_basis, quote: b.legal_basis }] : [],
    } as any : undefined,
    assignedDept: b.assigned_agency || undefined,
    citizenPhone: b.citizen_phone || undefined,
    audit: (b.audit_logs || []).map((a) => ({
      timestamp: a.at,
      officerId: a.actor_id,
      officerName: a.actor_id,
      department: b.assigned_agency || '',
      action: a.action,
      note: a.note || undefined,
    })),
    workOrderId: b.work_orders?.length ? b.work_orders[b.work_orders.length - 1].id : undefined,
    resolvedAt: b.resolved_at || undefined,
  };
}

export default function AuthorityDashboardPage({ officer, setView, onLogout }: DashProps) {
  const [currentTab, setTab] = useState<AuthorityTab>('inbox');
  const [reports, setReports] = useState<ReportSchema[]>([]);
  const [selectedReport, setSelectedReport] = useState<ReportSchema | null>(null);
  const [actionType, setActionType] = useState<string | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    // 1. Always load local (officer-side) reports first for instant render
    const localList = getAllReports();
    const mergedMap = new Map<string, ReportSchema>();
    for (const r of localList) mergedMap.set(r.id, r);

    // 2. Fetch from backend API so citizen-submitted reports from all devices appear
    try {
      const backendReports = await fetchAllReports();
      for (const b of backendReports) {
        const mapped = mapBackendReport(b);
        // Backend is authoritative for status; local copy may have richer UI data (e.g. CV analysis)
        const existing = mergedMap.get(b.id);
        if (existing) {
          mergedMap.set(b.id, { ...mapped, ...existing, stage: mapped.stage, syncStatus: 'synced' });
        } else {
          mergedMap.set(b.id, mapped);
          saveReport(mapped); // cache locally so offline works
        }
      }
      setBackendError(null);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('401') || msg.includes('403')) {
        setBackendError('Not authenticated with backend – log in via the official credentials to see all reports.');
      } else {
        console.warn('Could not fetch reports from backend, showing local data only:', err);
        setBackendError('Backend offline – showing locally cached reports only.');
      }
    }

    const list = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    setReports(list);
    if (selectedReport) {
      const fresh = list.find((r) => r.id === selectedReport.id);
      setSelectedReport(fresh || null);
    }
  }, [selectedReport]);

  useEffect(() => {
    loadData();
    const onUpdate = () => loadData();
    window.addEventListener('nn:reports-updated', onUpdate);
    // Poll backend every 30s to catch newly-submitted citizen reports
    const poll = setInterval(() => loadData(), 30000);
    return () => {
      window.removeEventListener('nn:reports-updated', onUpdate);
      clearInterval(poll);
    };
  }, [loadData]);

  const tabs: AuthorityTab[] = officer.role === 'secretary'
    ? ['inbox', 'map', 'work-orders', 'analytics', 'admin' as AuthorityTab]
    : ['inbox', 'map', 'work-orders', 'analytics'];

  return (
    <>
      <AuthorityLayout
        currentTab={currentTab}
        setTab={setTab}
        officer={officer}
        onLogout={onLogout}
        onExitToCitizen={() => setView('gateway')}
        tabs={tabs}
      >
        {backendError && (
          <div style={{
            background: '#FFFBEB', border: '1.5px solid #FCD34D', borderRadius: 10,
            padding: '10px 16px', marginBottom: 14, fontSize: '.8rem', color: '#92400E',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span>⚠️</span>
            <span><strong>Warning:</strong> {backendError}</span>
          </div>
        )}
        {currentTab === 'inbox' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: selectedReport ? '1fr 440px' : '1fr',
              gap: 24,
              alignItems: 'start',
            }}
          >
            <InboxTab
              reports={reports}
              officer={officer}
              onSelect={(r) => setSelectedReport(r)}
              selectedId={selectedReport?.id || null}
            />

            {selectedReport && (
              <div style={{ position: 'sticky', top: 88 }}>
                <IssueDetail
                  report={selectedReport}
                  officer={officer}
                  onAction={(type) => setActionType(type)}
                  onClose={() => setSelectedReport(null)}
                />
              </div>
            )}
          </div>
        )}

        {currentTab === 'map' && (
          <div>
            <HotspotsMapPage setView={setView} />
          </div>
        )}

        {currentTab === 'work-orders' && <WorkOrdersTab officer={officer} />}

        {currentTab === 'analytics' && <AnalyticsTab reports={reports} officer={officer} />}

        {currentTab === ('admin' as any) && <AdminTab reports={reports} officer={officer} />}
      </AuthorityLayout>

      {/* Action Confirmation Modal */}
      {actionType && selectedReport && (
        <ActionModal
          type={actionType}
          report={selectedReport}
          officer={officer}
          onClose={() => setActionType(null)}
          onDone={() => {
            loadData();
            setActionType(null);
          }}
        />
      )}
    </>
  );
}
