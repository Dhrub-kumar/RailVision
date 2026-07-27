import React, { useState, useEffect } from 'react';
import { Activity, Gauge, MapPin, Wind, RefreshCw, Train, Thermometer, Eye } from 'lucide-react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from '../utils/api';

// Fix Leaflet default marker icons broken by Vite bundler
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Simulated route: Jammu Tawi → Udhampur (real geographic coordinates)
const ROUTE = [
  [32.7266, 74.8570],
  [32.7380, 74.8620],
  [32.7490, 74.8700],
  [32.7600, 74.8820],
  [32.7700, 74.8960],
  [32.7810, 74.9100],
  [32.7920, 74.9260],
  [32.8030, 74.9400],
  [32.8140, 74.9550],
  [32.8250, 74.9700],
];

const trainIcon = L.divIcon({
  html: '<div style="width:26px;height:26px;background:linear-gradient(135deg,#3b82f6,#8b5cf6);border:2px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 0 12px rgba(59,130,246,.8)">🚂</div>',
  iconSize:   [26, 26],
  iconAnchor: [13, 13],
  className:  '',
});

function MovingMarker({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, map.getZoom(), { animate: true });
  }, [position, map]);
  if (!position) return null;
  return (
    <Marker position={position} icon={trainIcon}>
      <Popup>
        <strong>WAP-7 #30281</strong><br />
        <span style={{ fontSize: 11, color: '#64748b' }}>Simulated GPS — IIT Jammu Corridor</span><br />
        {position[0].toFixed(5)}° N, {position[1].toFixed(5)}° E
      </Popup>
    </Marker>
  );
}

export default function Simulation() {
  const [telemetry, setTelemetry] = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [tick,      setTick]      = useState(0);   // drives GPS animation

  useEffect(() => {
    fetchSimulation();
    const dataIv = setInterval(fetchSimulation, 2000);
    const tickIv = setInterval(() => setTick(t => t + 1), 500);
    return () => { clearInterval(dataIv); clearInterval(tickIv); };
  }, []);

  const fetchSimulation = async () => {
    try {
      const res = await api.getSimulation();
      setTelemetry(res);
    } catch (e) {
      console.error('Simulation fetch error:', e);
    } finally {
      setLoading(false);
    }
  };

  // Interpolated GPS position along route — advances every 500ms tick
  const segIdx = Math.floor(tick / 8) % (ROUTE.length - 1);
  const frac   = (tick % 8) / 8;
  const gpsPos = [
    ROUTE[segIdx][0] + (ROUTE[segIdx + 1][0] - ROUTE[segIdx][0]) * frac,
    ROUTE[segIdx][1] + (ROUTE[segIdx + 1][1] - ROUTE[segIdx][1]) * frac,
  ];

  const speed    = telemetry?.current_speed_kmh   ?? 68.5;
  const braking  = telemetry?.calculated_braking_distance_m ?? 225.4;
  const temp     = telemetry?.weather?.ambient_temp_c    ?? 6.5;
  const humidity = telemetry?.weather?.humidity_percent  ?? 94;
  const vis      = telemetry?.weather?.visibility_m      ?? 80;
  const cond     = telemetry?.weather?.condition         ?? 'Dense Winter Fog';

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800">
        <div className="flex items-center gap-2 flex-wrap">
          <Activity className="w-6 h-6 text-cyan-400" />
          <h1 className="text-2xl font-extrabold text-white">Locomotive Telemetry Simulator</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-mono border border-cyan-500/20 uppercase font-bold">
            Module 13 · Simulated
          </span>
          {!loading && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs border border-emerald-500/20 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              LIVE — 2 s refresh
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400 mt-1.5">
          Edge AI hardware (NVIDIA Jetson) · GPS module · Weather sensors · Jammu Tawi – Udhampur Railway Corridor
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Train className="w-4 h-4 text-blue-400" />
            <span>Locomotive Identity</span>
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-white">{telemetry?.locomotive_number || 'WAP-7 #30281'}</h3>
            <p className="text-xs text-slate-400 font-mono mt-1">{telemetry?.section || 'Jammu Tawi – Udhampur Railway Line'}</p>
            <span className="inline-block mt-2 px-2.5 py-1 rounded bg-slate-900 text-cyan-400 font-mono text-[11px] border border-slate-800">
              Track ID: {telemetry?.track_id || 'TRK-JAMMU-NORTH-402'}
            </span>
          </div>
        </div>

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Gauge className="w-4 h-4 text-amber-400" />
            <span>Speed & Braking Model</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase">Live Speed</p>
              <p className="text-3xl font-extrabold font-mono text-white">
                {speed} <span className="text-xs text-slate-400 font-sans">km/h</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase">Braking Dist</p>
              <p className="text-3xl font-extrabold font-mono text-cyan-400">
                {braking} <span className="text-xs text-slate-400 font-sans">m</span>
              </p>
            </div>
          </div>
          <p className="text-[10px] text-slate-500 font-mono">d = v² / (2a) where a ≈ 0.8 m/s²</p>
        </div>

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>GPS Position (Simulated)</span>
          </div>
          <div className="space-y-1 font-mono text-sm text-slate-300">
            <p>Lat: <span className="text-emerald-400 font-bold">{gpsPos[0].toFixed(5)}° N</span></p>
            <p>Lng: <span className="text-emerald-400 font-bold">{gpsPos[1].toFixed(5)}° E</span></p>
          </div>
          <p className="text-slate-400 text-[11px]">{telemetry?.gps?.location_name || 'IIT Jammu Railway Corridor, J&K'}</p>
        </div>
      </div>

      {/* Weather row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Thermometer className="w-4 h-4 text-orange-400" />
            <span>Temp</span>
          </div>
          <p className="text-2xl font-extrabold font-mono text-orange-400">{temp}°C</p>
          <p className="text-[11px] text-slate-500">Ambient air temp</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Wind className="w-4 h-4 text-blue-400" />
            <span>Humidity</span>
          </div>
          <p className="text-2xl font-extrabold font-mono text-blue-400">{humidity}%</p>
          <p className="text-[11px] text-slate-500">Relative humidity</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Eye className="w-4 h-4 text-amber-400" />
            <span>Visibility</span>
          </div>
          <p className="text-2xl font-extrabold font-mono text-amber-400">{vis}<span className="text-sm font-sans ml-1">m</span></p>
          <p className="text-[11px] text-slate-500">Forward track visibility</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Activity className="w-4 h-4 text-red-400" />
            <span>Condition</span>
          </div>
          <p className="text-base font-extrabold text-red-400 leading-tight">{cond}</p>
          <p className="text-[11px] text-slate-500">Weather summary</p>
        </div>
      </div>

      {/* Leaflet GPS Map */}
      <div className="glass-panel rounded-3xl border border-slate-800 overflow-hidden">
        <div className="flex items-center gap-2 p-4 border-b border-slate-800">
          <MapPin className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">GPS Track — Jammu Tawi → Udhampur</span>
          <span className="ml-auto text-[10px] text-amber-400 font-mono border border-amber-500/20 rounded px-2 py-0.5 bg-amber-500/10">
            ⚠ Simulated GPS — not real hardware
          </span>
        </div>
        <div style={{ height: 320 }}>
          <MapContainer
            center={ROUTE[0]}
            zoom={13}
            style={{ height: '100%', width: '100%', background: '#0e111c' }}
            scrollWheelZoom={false}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            />
            <Polyline positions={ROUTE} color="#3b82f6" weight={3} opacity={0.85} />
            <MovingMarker position={gpsPos} />
          </MapContainer>
        </div>
      </div>

    </div>
  );
}
