import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LiveLocationMapProps {
  lat: number;
  lng: number;
  accuracy?: number | null;
  roadName?: string | null;
  onLocationChange?: (newLat: number, newLng: number) => void;
  height?: number | string;
}

type MapLayerType = 'streets' | 'satellite';

export const LiveLocationMap: React.FC<LiveLocationMapProps> = ({
  lat,
  lng,
  accuracy,
  roadName,
  onLocationChange,
  height = '100%',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [mapLayer, setMapLayer] = useState<MapLayerType>('streets');

  const onLocationChangeRef = useRef(onLocationChange);
  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const satelliteLabelsRef = useRef<L.TileLayer | null>(null);

  // Custom High-Visibility Red Pin SVG Icon
  const createRedPinIcon = () => {
    return L.divIcon({
      className: 'custom-live-red-pin',
      html: `
        <div style="position: relative; width: 38px; height: 48px; transform: translate(-19px, -46px); cursor: grab;">
          <!-- Drop Shadow on ground -->
          <div style="
            position: absolute;
            bottom: 0px;
            left: 50%;
            transform: translateX(-50%);
            width: 20px;
            height: 9px;
            background: rgba(185, 28, 28, 0.4);
            border-radius: 50%;
            filter: blur(2px);
          "></div>
          <!-- Red Marker Pin SVG -->
          <svg viewBox="0 0 38 48" width="38" height="48" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 8px rgba(0,0,0,0.35));">
            <path d="M19 0C8.50659 0 0 8.50659 0 19C0 29.5 15.2 45 18.1 47.4C18.65 47.8 19.35 47.8 19.9 47.4C22.8 45 38 29.5 38 19C38 8.50659 29.4934 0 19 0Z" fill="#DC2626"/>
            <path d="M19 2C9.61116 2 2 9.61116 2 19C2 28.2 16.5 42.8 19 45.2C21.5 42.8 36 28.2 36 19C36 9.61116 28.3888 2 19 2Z" fill="url(#pinLinearGrad)"/>
            <!-- White Ring & Center Dot -->
            <circle cx="19" cy="18" r="7" fill="#FFFFFF"/>
            <circle cx="19" cy="18" r="3.5" fill="#DC2626"/>
            <defs>
              <linearGradient id="pinLinearGrad" x1="19" y1="2" x2="19" y2="46" gradientUnits="userSpaceOnUse">
                <stop stop-color="#EF4444"/>
                <stop offset="1" stop-color="#991B1B"/>
              </linearGradient>
            </defs>
          </svg>
        </div>
      `,
      iconSize: [38, 48],
      iconAnchor: [19, 48],
      popupAnchor: [0, -46],
    });
  };

  const getTileLayer = (layerType: MapLayerType) => {
    if (layerType === 'satellite') {
      // 100% Free Esri World Imagery (No API key needed)
      return L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: '&copy; Esri World Imagery',
        }
      );
    }
    // 100% Free Official OpenStreetMap Standard Tiles (No API key needed)
    return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c'],
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
  };

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize Map if not already created
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 17,
        zoomControl: false,
        attributionControl: false,
      });

      // Add Tile Layer
      const initialTileLayer = getTileLayer(mapLayer);
      initialTileLayer.addTo(map);
      tileLayerRef.current = initialTileLayer;

      // Add Zoom Control to bottom-right
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // Red Pin Marker
      const redPin = L.marker([lat, lng], {
        icon: createRedPinIcon(),
        draggable: true,
      }).addTo(map);

      // Popup
      redPin.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; line-height: 1.4; padding: 2px;">
          <div style="font-weight: 700; color: #DC2626; margin-bottom: 2px;">📍 Incident Location</div>
          <div style="color: #475569; font-size: 11px;">${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E</div>
          ${roadName ? `<div style="color: #1E293B; font-weight: 600; margin-top: 4px;">🛣️ ${roadName}</div>` : ''}
          <div style="font-size: 10px; color: #64748B; margin-top: 4px;">Click anywhere on map or drag pin to position</div>
        </div>
      `);

      redPin.on('dragend', () => {
        const pos = redPin.getLatLng();
        onLocationChangeRef.current?.(pos.lat, pos.lng);
      });

      map.on('click', (e: any) => {
        redPin.setLatLng(e.latlng);
        onLocationChangeRef.current?.(e.latlng.lat, e.latlng.lng);
      });

      // Accuracy circle if accuracy is known
      if (accuracy && accuracy > 5 && accuracy < 500) {
        const circle = L.circle([lat, lng], {
          radius: accuracy,
          color: '#3B82F6',
          fillColor: '#60A5FA',
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(map);
        accuracyCircleRef.current = circle;
      }

      mapInstanceRef.current = map;
      markerRef.current = redPin;
    } else {
      // Update existing map & marker
      const map = mapInstanceRef.current;
      map.setView([lat, lng], map.getZoom() || 17);

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        markerRef.current.setPopupContent(`
          <div style="font-family: inherit; font-size: 12px; line-height: 1.4; padding: 2px;">
            <div style="font-weight: 700; color: #DC2626; margin-bottom: 2px;">📍 Detected Incident Spot</div>
            <div style="color: #475569; font-size: 11px;">${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E</div>
            ${roadName ? `<div style="color: #1E293B; font-weight: 600; margin-top: 4px;">🛣️ ${roadName}</div>` : ''}
            <div style="font-size: 10px; color: #64748B; margin-top: 4px;">Drag pin or click map to move</div>
          </div>
        `);
      }

      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }

      if (accuracy && accuracy > 5 && accuracy < 500) {
        accuracyCircleRef.current = L.circle([lat, lng], {
          radius: accuracy,
          color: '#3B82F6',
          fillColor: '#60A5FA',
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(map);
      }

      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    }
  }, [lat, lng, accuracy, roadName]);

  // Handle layer change (Streets vs Satellite)
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    if (satelliteLabelsRef.current) {
      map.removeLayer(satelliteLabelsRef.current);
      satelliteLabelsRef.current = null;
    }

    const newLayer = getTileLayer(mapLayer);
    newLayer.addTo(map);
    tileLayerRef.current = newLayer;

    // In satellite mode, overlay hybrid place & road labels
    if (mapLayer === 'satellite') {
      const labelsOverlay = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      );
      labelsOverlay.addTo(map);
      satelliteLabelsRef.current = labelsOverlay;
    }
  }, [mapLayer]);

  // Cleanup on final component unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], 17, { animate: true });
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        minHeight: 330,
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid #CBD5E1',
        boxShadow: '0 2px 4px rgba(0,0,0,0.06)',
      }}
    >
      {/* Leaflet DOM container */}
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', minHeight: 330 }} />

      {/* Top Left: Map Style Switcher (Streets vs Satellite) */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 400,
          display: 'flex',
          background: '#FFFFFF',
          borderRadius: 8,
          border: '1px solid #CBD5E1',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          overflow: 'hidden',
        }}
      >
        <button
          type="button"
          onClick={() => setMapLayer('streets')}
          style={{
            padding: '4px 9px',
            fontSize: '0.70rem',
            fontWeight: mapLayer === 'streets' ? 700 : 500,
            background: mapLayer === 'streets' ? '#0F172A' : '#FFFFFF',
            color: mapLayer === 'streets' ? '#FFFFFF' : '#475569',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          🗺️ Streets
        </button>
        <button
          type="button"
          onClick={() => setMapLayer('satellite')}
          style={{
            padding: '4px 9px',
            fontSize: '0.70rem',
            fontWeight: mapLayer === 'satellite' ? 700 : 500,
            background: mapLayer === 'satellite' ? '#0F172A' : '#FFFFFF',
            color: mapLayer === 'satellite' ? '#FFFFFF' : '#475569',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          🛰️ Satellite
        </button>
      </div>

      {/* Top Right: Re-center Map on Red Pin */}
      <button
        type="button"
        onClick={handleRecenter}
        title="Re-center map on red pin"
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 400,
          background: '#FFFFFF',
          border: '1px solid #CBD5E1',
          borderRadius: 8,
          padding: '5px 10px',
          fontSize: '0.70rem',
          fontWeight: 600,
          color: '#1E293B',
          cursor: 'pointer',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        🎯 Re-center Pin
      </button>

      {/* Bottom Floating Legend */}
      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          zIndex: 400,
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(4px)',
          border: '1px solid #E2E8F0',
          borderRadius: 6,
          padding: '3px 8px',
          fontSize: '0.67rem',
          fontWeight: 600,
          color: '#334155',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <span>🔴</span>
        <span>Red Pin: Pothole / Issue Location</span>
      </div>
    </div>
  );
};
