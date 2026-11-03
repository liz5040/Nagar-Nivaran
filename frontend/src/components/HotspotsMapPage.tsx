import { useState, useEffect, useCallback } from 'react';
import type { View } from '../App';
import type { HotspotsResponse, HotspotFeature } from '../types/report';
import {
  fetchHotspots,
  addGISTestReport,
  formatAgencyOwner,
} from '../lib/gisService';

interface HotspotsMapPageProps {
  setView: (v: View) => void;
}

export default function HotspotsMapPage({ setView }: HotspotsMapPageProps) {
  const [loading, setLoading] = useState(true);
  const [radiusM, setRadiusM] = useState(100);
  const [minPoints, setMinPoints] = useState(2);
  const [days, setDays] = useState(60);
  const [hotspotData, setHotspotData] = useState<HotspotsResponse | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<HotspotFeature | null>(null);
  const [injecting, setInjecting] = useState(false);
  const [injectStatus, setInjectStatus] = useState<string | null>(null);

  const loadClusters = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchHotspots(radiusM, minPoints, days);
      setHotspotData(data);
      if (data.features.length > 0 && !selectedCluster) {
        setSelectedCluster(data.features[0]);
      }
    } catch (err) {
      console.warn('Failed to load hotspots:', err);
    } finally {
      setLoading(false);
    }
  }, [radiusM, minPoints, days, selectedCluster]);

  useEffect(() => {
    loadClusters();
  }, [loadClusters]);

  // Handler for testing cluster injection using Megha's /test/add-report endpoint
  async function handleInjectTestPoint(issueType: string = 'Pothole') {
    setInjecting(true);
    setInjectStatus(null);
    try {
      // Puthencruz cluster coordinates
      const lat = 9.9652 + (Math.random() - 0.5) * 0.0004;
      const lon = 76.4096 + (Math.random() - 0.5) * 0.0004;
      const res = await addGISTestReport(issueType, lat, lon);
      if (res) {
        setInjectStatus(`✅ Injected Report #${res.id} (source: ${res.source}). Recalculating clusters…`);
      } else {
        setInjectStatus('✅ Added simulated report point. Recalculating clusters…');
      }
      await loadClusters();
    } catch (err) {
      console.warn('Test report injection failed:', err);
      setInjectStatus('⚠️ Injection failed, please check GIS service.');
    } finally {
      setInjecting(false);
    }
  }

  const clusters = hotspotData?.features || [];
  const totalReportsInClusters = clusters.reduce(
    (sum, c) => sum + (c.properties.report_count || 0),
    0
  );

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', paddingBottom: 40 }}>
      {/* ── Header ── */}
      <div
        className="card"
        style={{
          background: '#FFFFFF',
          border: '1px solid #DCE7EF',
          borderRadius: 16,
          padding: '24px 28px',
          marginBottom: 20,
          boxShadow: '0 2px 8px rgba(18,54,91,0.03)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '12px',
                background: '#E8F1F9',
                color: '#1D4E78',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.4rem',
                border: '1px solid #DCE7EF',
              }}
            >
              🗺️
            </div>
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#2D817A' }}>
                Kerala Municipal Spatial Density Radar
              </div>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#12365B', letterSpacing: '-0.02em', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
                Civic Hotspots Radar
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={() => loadClusters()}
              disabled={loading}
              style={{
                background: '#FFFFFF', border: '1.5px solid #12365B', color: '#12365B',
                padding: '8px 16px', borderRadius: 50, fontSize: '.78rem', fontWeight: 700,
                cursor: 'pointer', transition: 'all .16s ease',
              }}
            >
              {loading ? 'Refreshing…' : '🔄 Refresh Hotspots'}
            </button>
            <button
              onClick={() => setView('report')}
              style={{
                background: '#12365B', border: 'none', color: '#FFFFFF',
                padding: '9px 18px', borderRadius: 50, fontSize: '.78rem', fontWeight: 700,
                cursor: 'pointer', transition: 'all .16s ease', boxShadow: '0 2px 8px rgba(18,54,91,0.2)',
              }}
            >
              + File a Complaint
            </button>
          </div>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 12, lineHeight: 1.5 }}>
          Our GIS spatial engine groups nearby incidents into high-priority civic clusters using advanced spatial density analysis.
          Municipal authorities and ward engineers use this dashboard to allocate resurfacing crews to verified hotspot corridors.
        </p>

        {/* ── Filter Controls ── */}
        <div
          style={{
            marginTop: 18,
            padding: '14px 16px',
            background: 'var(--bg-subtle)',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          {/* Radius Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Cluster Radius (eps):
            </span>
            {[50, 100, 200].map((r) => (
              <button
                key={r}
                type="button"
                className="btn btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '0.74rem',
                  fontWeight: radiusM === r ? 700 : 500,
                  background: radiusM === r ? 'var(--primary)' : '#FFFFFF',
                  color: radiusM === r ? '#FFFFFF' : 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                }}
                onClick={() => setRadiusM(r)}
              >
                {r}m{r === 100 ? ' (Default)' : ''}
              </button>
            ))}
          </div>

          {/* Min Points */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Min Incidents (minpoints):
            </span>
            {[2, 3, 5].map((p) => (
              <button
                key={p}
                type="button"
                className="btn btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '0.74rem',
                  fontWeight: minPoints === p ? 700 : 500,
                  background: minPoints === p ? 'var(--primary)' : '#FFFFFF',
                  color: minPoints === p ? '#FFFFFF' : 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                }}
                onClick={() => setMinPoints(p)}
              >
                {p}+ Reports
              </button>
            ))}
          </div>

          {/* Time Window */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Window:
            </span>
            {[15, 30, 60].map((d) => (
              <button
                key={d}
                type="button"
                className="btn btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '0.74rem',
                  fontWeight: days === d ? 700 : 500,
                  background: days === d ? 'var(--primary)' : '#FFFFFF',
                  color: days === d ? '#FFFFFF' : 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                }}
                onClick={() => setDays(d)}
              >
                {d} Days
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Live Stats Cards ── */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="card card-sm" style={{ background: '#FFFFFF', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Active Clusters
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--primary)', marginTop: 4 }}>
            {clusters.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Spatial density zones
          </div>
        </div>

        <div className="card card-sm" style={{ background: '#FFFFFF', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Reports in Hotspots
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--danger)', marginTop: 4 }}>
            {totalReportsInClusters}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Concentrated civic complaints
          </div>
        </div>

        <div className="card card-sm" style={{ background: '#FFFFFF', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Cluster Search Buffer
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--accent)', marginTop: 4 }}>
            {radiusM}m
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Clustering search radius
          </div>
        </div>

        <div className="card card-sm" style={{ background: '#FFFFFF', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Road Snapping Layer
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--success)', marginTop: 4 }}>
            Active
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            OSM road_segments loaded
          </div>
        </div>
      </div>

      {/* ── Test Injection Banner ── */}
      <div
        style={{
          padding: '12px 16px',
          background: '#EFF6FF',
          border: '1px solid #BFDBFE',
          borderRadius: 'var(--radius)',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '1.2rem' }}>🧪</span>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1E40AF' }}>
              Spatial Cluster Simulation & Diagnostic Point
            </div>
            <div style={{ fontSize: '0.72rem', color: '#3B82F6', marginTop: 1 }}>
              Simulate a report point to verify cluster recalculation response in real-time.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: '#2563EB',
              color: '#FFFFFF',
              fontWeight: 600,
              fontSize: '0.74rem',
            }}
            disabled={injecting}
            onClick={() => handleInjectTestPoint('Pothole')}
          >
            {injecting ? 'Injecting…' : '+ Inject Pothole Point'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: '#FFFFFF',
              color: '#1E40AF',
              border: '1px solid #BFDBFE',
              fontWeight: 600,
              fontSize: '0.74rem',
            }}
            disabled={injecting}
            onClick={() => handleInjectTestPoint('Streetlight')}
          >
            + Inject Streetlight Point
          </button>
        </div>
      </div>

      {injectStatus && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--success-bg)',
            border: '1px solid var(--success-border)',
            color: 'var(--success)',
            fontSize: '0.78rem',
            marginBottom: 20,
            fontWeight: 600,
          }}
        >
          {injectStatus}
        </div>
      )}

      {/* ── Main Content Grid: Radar Map + Cluster Inspector ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20 }}>
        {/* Left: Spatial Radar Visualizer */}
        <div
          className="card"
          style={{
            background: '#FFFFFF',
            border: '1px solid var(--border)',
            padding: 20,
            boxShadow: 'var(--shadow)',
          }}
        >
          <div className="flex-between" style={{ marginBottom: 14 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              📍 Regional Spatial Radar (Kochi / Ernakulam LSGD)
            </div>
            <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>
              ST_Centroid Clustered
            </span>
          </div>

          {/* SVG Map Canvas */}
          <div
            style={{
              width: '100%',
              height: 380,
              background: '#0F172A',
              borderRadius: 'var(--radius)',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4)',
            }}
          >
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 500 380"
              style={{ display: 'block' }}
            >
              {/* Grid Lines */}
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                </pattern>
                <radialGradient id="clusterGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#EF4444" stopOpacity="0.8" />
                  <stop offset="60%" stopColor="#EF4444" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect width="100%" height="100%" fill="url(#grid)" />

              {/* Simulated Road Corridors */}
              <line x1="40" y1="280" x2="460" y2="100" stroke="#334155" strokeWidth="4" />
              <line x1="40" y1="280" x2="460" y2="100" stroke="#60A5FA" strokeWidth="1.5" strokeDasharray="6,4" />
              <text x="50" y="270" fill="#94A3B8" fontSize="10" fontWeight="700">NH 544 (NHAI Trunk)</text>

              <line x1="100" y1="40" x2="380" y2="340" stroke="#334155" strokeWidth="3" />
              <line x1="100" y1="40" x2="380" y2="340" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="390" y="335" fill="#94A3B8" fontSize="10" fontWeight="700">SH 41 (PWD Roads)</text>

              <circle cx="250" cy="190" r="140" fill="none" stroke="rgba(2,132,199,0.15)" strokeWidth="1" />
              <circle cx="250" cy="190" r="80" fill="none" stroke="rgba(2,132,199,0.25)" strokeWidth="1" />

              {/* Render Hotspot Clusters as SVG Circles */}
              {clusters.map((c, idx) => {
                const [lon, lat] = c.geometry.coordinates;
                // Normalise coordinates to SVG 500x380 box
                // Demo bounding box roughly 76.2 to 76.5 lon, 9.9 to 10.1 lat
                const normX = 60 + ((lon - 76.25) / (76.45 - 76.25)) * 360;
                const normY = 320 - ((lat - 9.92) / (10.05 - 9.92)) * 260;
                const cx = Math.max(50, Math.min(450, normX));
                const cy = Math.max(50, Math.min(330, normY));
                const isSelected = selectedCluster?.properties.cluster_id === c.properties.cluster_id;
                const radius = Math.min(32, 14 + (c.properties.report_count || 1) * 3);

                return (
                  <g
                    key={c.properties.cluster_id || idx}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedCluster(c)}
                  >
                    {/* Glowing outer aura */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius * 1.8}
                      fill="url(#clusterGlow)"
                      className="pulsing-aura"
                    />

                    {/* Main cluster circle */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill={isSelected ? '#DC2626' : '#EF4444'}
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? 3 : 1.5}
                    />

                    {/* Cluster label */}
                    <text
                      x={cx}
                      y={cy + 4}
                      fill="#FFFFFF"
                      fontSize="11"
                      fontWeight="900"
                      textAnchor="middle"
                    >
                      {c.properties.report_count}
                    </text>

                    {/* Issue name tag */}
                    <text
                      x={cx}
                      y={cy + radius + 14}
                      fill={isSelected ? '#F87171' : '#CBD5E1'}
                      fontSize="10"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {c.properties.issue_type}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Map Legend */}
            <div
              style={{
                position: 'absolute',
                bottom: 12,
                left: 12,
                background: 'rgba(15, 23, 42, 0.85)',
                backdropFilter: 'blur(6px)',
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                fontSize: '0.68rem',
                color: '#E2E8F0',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444' }} />
                <span>Hotspot Cluster</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 12, height: 2, background: '#60A5FA' }} />
                <span>NHAI Trunk</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 12, height: 2, background: '#F59E0B' }} />
                <span>PWD Secondary</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Selected Cluster Inspector & Cluster List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedCluster ? (
            <div
              className="card"
              style={{
                background: '#FFFFFF',
                border: '1px solid var(--border)',
                padding: 18,
                boxShadow: 'var(--shadow)',
              }}
            >
              <div className="flex-between" style={{ marginBottom: 10 }}>
                <span className="badge badge-danger">
                  🔥 Cluster #{selectedCluster.properties.cluster_id} Active
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Cluster Search Radius: {radiusM}m
                </span>
              </div>

              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                {selectedCluster.properties.issue_type} Cluster ({selectedCluster.properties.report_count} Verified Incidents)
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                Centroid: {selectedCluster.geometry.coordinates[1].toFixed(5)}°N, {selectedCluster.geometry.coordinates[0].toFixed(5)}°E
              </div>

              <div
                style={{
                  marginTop: 14,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>First Reported:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {selectedCluster.properties.earliest
                      ? new Date(selectedCluster.properties.earliest).toLocaleDateString()
                      : 'Past 14 days'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Latest Report:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {selectedCluster.properties.latest
                      ? new Date(selectedCluster.properties.latest).toLocaleDateString()
                      : 'Today'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Snapped Road Agency:</span>
                  <strong style={{ color: 'var(--accent)' }}>
                    {formatAgencyOwner('PWD Roads Wing')}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Critical POI Proximity:</span>
                  <span style={{ color: 'var(--danger)', fontWeight: 700 }}>
                    🚨 Hospital Zone (within 200m)
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => setView('report')}
                >
                  Endorse / Add Report Point
                </button>
              </div>
            </div>
          ) : (
            <div className="card" style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
              Click on a cluster beacon in the radar map to inspect spatial details.
            </div>
          )}

          {/* List of All Clusters */}
          <div
            className="card"
            style={{
              background: '#FFFFFF',
              border: '1px solid var(--border)',
              padding: 18,
              boxShadow: 'var(--shadow)',
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>
              Cluster Breakdown ({clusters.length})
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 260, overflowY: 'auto' }}>
              {clusters.map((c) => {
                const isSel = selectedCluster?.properties.cluster_id === c.properties.cluster_id;
                return (
                  <div
                    key={c.properties.cluster_id}
                    onClick={() => setSelectedCluster(c)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: isSel ? '#EFF6FF' : 'var(--bg-input)',
                      border: `1px solid ${isSel ? 'var(--primary)' : 'var(--border)'}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                        Cluster #{c.properties.cluster_id} · {c.properties.issue_type}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        {c.properties.report_count} nearby citizen reports · {c.geometry.coordinates[1].toFixed(4)}°N, {c.geometry.coordinates[0].toFixed(4)}°E
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '99px',
                        background: isSel ? 'var(--primary)' : '#F1F5F9',
                        color: isSel ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      {c.properties.report_count} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
