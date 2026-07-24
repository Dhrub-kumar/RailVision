import React, { useState, useEffect } from 'react';
import { Activity, Gauge, MapPin, Wind, RefreshCw, Train, Thermometer, Eye } from 'lucide-react';
import { api } from '../utils/api';

export default function Simulation() {
  const [telemetry, setTelemetry] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSimulation();
    const interval = setInterval(fetchSimulation, 2000);
    return () => clearInterval(interval);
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

  const speed = telemetry?.current_speed_kmh ?? 68.5;
  const braking = telemetry?.calculated_braking_distance_m ?? 225.4;
  const lat = telemetry?.gps?.latitude ?? 32.7266;
  const lng = telemetry?.gps?.longitude ?? 74.857;
  const temp = telemetry?.weather?.ambient_temp_c ?? 6.5;
  const humidity = telemetry?.weather?.humidity_percent ?? 94;
  const visibility = telemetry?.weather?.visibility_m ?? 80;
  const condition = telemetry?.weather?.condition ?? 'Dense Winter Fog';

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Activity className="w-6 h-6 text-cyan-400" />
          <h1 className="text-2xl font-extrabold text-white">Locomotive Telemetry Simulator</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-mono border border-cyan-500/20 uppercase font-bold">
            Module 13 • Simulated Telemetry
          </span>
          {!loading && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs border border-emerald-500/20 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              LIVE (2s refresh)
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400">
          Simulates real-time locomotive telemetry from edge AI hardware (NVIDIA Jetson), GPS modules, and weather sensors on the Jammu Tawi – Udhampur corridor.
        </p>
      </div>

      {/* Cards Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        {/* Locomotive Identity */}
        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Train className="w-4 h-4 text-blue-400" />
            <span>Locomotive Identity</span>
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-extrabold text-white">{telemetry?.locomotive_number || 'WAP-7 #30281'}</h3>
            <p className="text-xs text-slate-400 font-mono">{telemetry?.section || 'Jammu Tawi – Udhampur Railway Line'}</p>
            <span className="inline-block px-2.5 py-1 rounded bg-slate-900 text-cyan-400 font-mono text-[11px] border border-slate-800">
              Track ID: {telemetry?.track_id || 'TRK-JAMMU-NORTH-402'}
            </span>
          </div>
        </div>

        {/* Speed & Braking */}
        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Gauge className="w-4 h-4 text-amber-400" />
            <span>Speed &amp; Braking Model</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase">Live Speed</p>
              <p className="text-3xl font-extrabold font-mono text-white">
                {speed} <span className="text-xs text-slate-400 font-sans">km/h</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase">Braking Distance</p>
              <p className="text-3xl font-extrabold font-mono text-cyan-400">
                {braking} <span className="text-xs text-slate-400 font-sans">m</span>
              </p>
            </div>
          </div>
          <p className="text-[10px] text-slate-500 font-mono">d = v² / (2a) where a ≈ 0.8 m/s²</p>
        </div>

        {/* GPS */}
        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>GPS Position</span>
          </div>
          <div className="space-y-1 font-mono text-sm text-slate-300">
            <p>Lat: <span className="text-emerald-400 font-bold">{lat.toFixed(5)} N</span></p>
            <p>Lng: <span className="text-emerald-400 font-bold">{lng.toFixed(5)} E</span></p>
          </div>
          <p className="text-slate-400 text-[11px]">{telemetry?.gps?.location_name || 'IIT Jammu Railway Corridor, J&K'}</p>
        </div>
      </div>

      {/* Cards Row 2 - Weather */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Thermometer className="w-4 h-4 text-orange-400" />
            <span>Ambient Temp</span>
          </div>
          <p className="text-2xl font-extrabold font-mono text-orange-400">{temp}°C</p>
          <p className="text-[11px] text-slate-500">Cabin air temperature</p>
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
          <p className="text-2xl font-extrabold font-mono text-amber-400">{visibility} <span className="text-sm font-sans">m</span></p>
          <p className="text-[11px] text-slate-500">Forward track visibility</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono">
            <Activity className="w-4 h-4 text-red-400" />
            <span>Condition</span>
          </div>
          <p className="text-base font-extrabold text-red-400">{condition}</p>
          <p className="text-[11px] text-slate-500">Weather summary</p>
        </div>
      </div>

    </div>
  );
}
