import { useEffect, useRef } from 'react';
import { Platform, View, StyleSheet } from 'react-native';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color?: string; // hex
  emoji?: string;
}

interface Props {
  center: { lat: number; lng: number };
  zoom?: number;
  markers: MapMarker[];
  userLocation?: { lat: number; lng: number } | null;
  onMarkerPress?: (id: string) => void;
  height?: number;
}

export default function WebMap({ center, zoom = 13, markers, userLocation, onMarkerPress, height = 350 }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Dynamically load Leaflet CSS + JS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const loadLeaflet = (): Promise<any> => {
      if ((window as any).L) return Promise.resolve((window as any).L);
      return new Promise((resolve) => {
        if (document.getElementById('leaflet-js')) {
          const check = setInterval(() => {
            if ((window as any).L) { clearInterval(check); resolve((window as any).L); }
          }, 50);
          return;
        }
        const script = document.createElement('script');
        script.id = 'leaflet-js';
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.onload = () => resolve((window as any).L);
        document.head.appendChild(script);
      });
    };

    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !containerRef.current) return;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      const map = L.map(containerRef.current).setView([center.lat, center.lng], zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 18,
      }).addTo(map);
      mapRef.current = map;
      markersLayerRef.current = L.layerGroup().addTo(map);
    });

    return () => { cancelled = true; };
  }, []);

  // Update markers
  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    markersLayerRef.current.clearLayers();

    // User location marker
    if (userLocation) {
      const userIcon = L.divIcon({
        html: '<div style="width:16px;height:16px;background:#3b82f6;border:3px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(59,130,246,0.6)"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        className: '',
      });
      L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
        .addTo(markersLayerRef.current)
        .bindPopup('<b>Tu ubicación</b>');
    }

    // Professional markers
    markers.forEach((m) => {
      const markerColor = m.color || '#f5a623';
      const icon = L.divIcon({
        html: `<div style="display:flex;flex-direction:column;align-items:center">
          <div style="width:36px;height:36px;background:${markerColor};border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:18px">${m.emoji || '✂️'}</div>
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:6px solid ${markerColor};margin-top:-1px"></div>
        </div>`,
        iconSize: [36, 44],
        iconAnchor: [18, 44],
        className: '',
      });
      const marker = L.marker([m.lat, m.lng], { icon })
        .addTo(markersLayerRef.current)
        .bindPopup(`<b style="font-size:14px">${m.label}</b>`);
      marker.on('click', () => { onMarkerPress?.(m.id); });
    });

    // Fit bounds if markers exist
    const allPoints: [number, number][] = markers.map(m => [m.lat, m.lng]);
    if (userLocation) allPoints.push([userLocation.lat, userLocation.lng]);
    if (allPoints.length > 1) {
      mapRef.current.fitBounds(allPoints, { padding: [40, 40], maxZoom: 14 });
    } else if (allPoints.length === 1) {
      mapRef.current.setView(allPoints[0], zoom);
    }
  }, [markers, userLocation, onMarkerPress]);

  if (Platform.OS !== 'web') {
    return <View style={[styles.placeholder, { height }]} />;
  }

  return (
    <View style={[styles.container, { height }]}>
      <div ref={containerRef as any} style={{ width: '100%', height: '100%', borderRadius: 16, overflow: 'hidden' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#1c1714' },
  placeholder: { borderRadius: 16, backgroundColor: '#1c1714', justifyContent: 'center', alignItems: 'center' },
});
