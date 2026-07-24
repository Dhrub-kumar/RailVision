import React, { useState } from 'react';
import {
  Brain, Sparkles, Send, Volume2, ShieldAlert,
  CheckCircle2, Cpu, AlertTriangle, Gauge, Layers
} from 'lucide-react';
import { api } from '../utils/api';
import { voiceSystem } from '../utils/voice';

const defaultAnalysis = {
  risk_level: 'CRITICAL',
  safe_speed_kmh: 0,
  reason: 'Immediate hazard! RED signal with Track Obstacle detected at 85m.',
  recommended_action: 'EMERGENCY BRAKING IMMEDIATELY',
  voice_alert: 'Obstacle detected. Reduce speed.',
  safety_explanation:
    'CRITICAL WARNING: Loco pilot must initiate emergency braking immediately. Signal is RED and a Track Obstacle is detected within stopping distance (85 meters). Current train speed of 68 km/h requires immediate deceleration.',
};

const RISK_BADGE = {
  CRITICAL: 'bg-red-500/20 text-red-400 border-red-500/30',
  HIGH:     'bg-orange-500/20 text-orange-400 border-orange-500/30',
  MEDIUM:   'bg-amber-500/20 text-amber-400 border-amber-500/30',
  LOW:      'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
};

export default function GeminiCopilot() {
  const [signalStatus,    setSignalStatus]    = useState('RED');
  const [obstacleLabel,   setObstacleLabel]   = useState('Track Obstacle');
  const [fogDensity,      setFogDensity]      = useState('HIGH');
  const [distanceM,       setDistanceM]       = useState(85);
  const [currentSpeed,    setCurrentSpeed]    = useState(68);
  const [trackCondition,  setTrackCondition]  = useState('WET');
  const [trainWeight,     setTrainWeight]     = useState(3000);
  const [brakingDistance, setBrakingDistance] = useState(800);

  const [loading,  setLoading]  = useState(false);
  const [analysis, setAnalysis] = useState(defaultAnalysis);
  const [error,    setError]    = useState(null);

  const handleRunAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeTelemetry({
        signal_status:      signalStatus,
        obstacle_label:     obstacleLabel,
        fog_density:        fogDensity,
        distance_m:         Number(distanceM),
        current_speed_kmh:  Number(currentSpeed),
        track_condition:    trackCondition,
        train_weight_tons:  Number(trainWeight),
        braking_distance_m: Number(brakingDistance),
        signal_position:    'AHEAD_LEFT',
      });
      setAnalysis(res);
      // Auto-speak voice alert on result
      if (res.voice_alert) voiceSystem.speak(res.voice_alert, true);
    } catch (e) {
      console.error(e);
      setError('Failed to connect to AI backend. Ensure backend is running on port 8000.');
    } finally {
      setLoading(false);
    }
  };

  const badgeClass = RISK_BADGE[analysis.risk_level] || RISK_BADGE.LOW;

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Brain className="w-6 h-6 text-amber-400" />
          <h1 className="text-2xl font-extrabold text-white">Gemini 2.5 Flash Safety Copilot</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-xs font-mono border border-amber-500/20">
            Module 8 • Free Google AI Studio API
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Evaluates structured telemetry (Signal, Obstacle, Fog, Train Weight, Track Condition, Braking Distance) and generates expert safety recommendations.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* INPUT PANEL */}
        <div className="lg:col-span-1 glass-card p-6 rounded-3xl border border-slate-800 space-y-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 border-b border-slate-800 pb-3">
            Vision Telemetry Input
          </h3>

          {/* Signal */}
          <div>
            <label className="text-xs font-mono text-slate-400 uppercase block mb-1.5">Signal Aspect</label>
            <div className="grid grid-cols-3 gap-2">
              {['RED', 'YELLOW', 'GREEN'].map((s) => (
                <button key={s} id={`signal-${s.toLowerCase()}`} onClick={() => setSignalStatus(s)}
                  className={`py-2 text-xs font-bold font-mono rounded-xl border transition-all ${
                    signalStatus === s
                      ? s === 'RED'    ? 'bg-red-600 text-white border-red-500'
                      : s === 'YELLOW' ? 'bg-amber-500 text-slate-950 border-amber-400'
                                       : 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}>{s}</button>
              ))}
            </div>
          </div>

          {/* Obstacle */}
          <div>
            <label className="text-xs font-mono text-slate-400 uppercase block mb-1.5">Detected Obstacle</label>
            <select id="obstacle-select" value={obstacleLabel} onChange={(e) => setObstacleLabel(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500">
              <option>Track Obstacle</option>
              <option>Human</option>
              <option>Animal</option>
              <option>Vehicle</option>
              <option>Fallen Tree</option>
              <option value="Clear">None / Clear</option>
            </select>
          </div>

          {/* Fog */}
          <div>
            <label className="text-xs font-mono text-slate-400 uppercase block mb-1.5">Fog Density</label>
            <div className="grid grid-cols-3 gap-2">
              {['LOW', 'MEDIUM', 'HIGH'].map((f) => (
                <button key={f} onClick={() => setFogDensity(f)}
                  className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                    fogDensity === f ? 'bg-blue-600 text-white border-blue-500' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}>{f}</button>
              ))}
            </div>
          </div>

          {/* Distance */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-mono text-slate-400">Obstacle Distance</span>
              <span className="font-mono font-bold text-cyan-400">{distanceM} m</span>
            </div>
            <input id="distance-slider" type="range" min="10" max="600" value={distanceM}
              onChange={(e) => setDistanceM(e.target.value)} className="w-full accent-blue-500" />
          </div>

          {/* Speed */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-mono text-slate-400">Current Train Speed</span>
              <span className="font-mono font-bold text-white">{currentSpeed} km/h</span>
            </div>
            <input id="speed-slider" type="range" min="0" max="120" value={currentSpeed}
              onChange={(e) => setCurrentSpeed(e.target.value)} className="w-full accent-blue-500" />
          </div>

          {/* Track Condition */}
          <div>
            <label className="text-xs font-mono text-slate-400 uppercase block mb-1.5">Track Condition</label>
            <div className="grid grid-cols-3 gap-2">
              {['DRY', 'WET', 'ICY'].map((c) => (
                <button key={c} onClick={() => setTrackCondition(c)}
                  className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                    trackCondition === c ? 'bg-purple-600 text-white border-purple-500' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}>{c}</button>
              ))}
            </div>
          </div>

          {/* Weight + Braking */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-mono text-slate-400">Train Weight</span>
                <span className="font-mono font-bold text-white">{(trainWeight/1000).toFixed(1)}k t</span>
              </div>
              <input type="range" min="1000" max="5000" step="100" value={trainWeight}
                onChange={(e) => setTrainWeight(e.target.value)} className="w-full accent-blue-500" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-mono text-slate-400">Braking Dist</span>
                <span className="font-mono font-bold text-white">{brakingDistance}m</span>
              </div>
              <input type="range" min="200" max="1500" step="50" value={brakingDistance}
                onChange={(e) => setBrakingDistance(e.target.value)} className="w-full accent-blue-500" />
            </div>
          </div>

          <button id="btn-run-analysis" onClick={handleRunAnalysis} disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-2 disabled:opacity-60">
            {loading ? <Sparkles className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{loading ? 'Reasoning…' : 'Generate AI Safety Analysis'}</span>
          </button>
        </div>

        {/* OUTPUT PANEL */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-6">

            {/* Title + Risk Badge */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Gemini Safety Decision Output</h3>
                  <p className="text-[11px] text-slate-400">Structured AI Reasoning Engine</p>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold font-mono uppercase border ${badgeClass}`}>
                Risk: {analysis.risk_level}
              </span>
            </div>

            {/* Voice Alert */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
              <Volume2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
              <p className="text-xs font-mono text-cyan-300 flex-1">"{analysis.voice_alert}"</p>
              <button onClick={() => voiceSystem.speak(analysis.voice_alert, true)}
                className="px-3 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-xs hover:bg-cyan-500/20">
                Speak
              </button>
            </div>

            {/* Recommended Action */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] font-mono uppercase text-slate-400">Loco Pilot Action</span>
              <p className="text-lg font-extrabold text-amber-400">{analysis.recommended_action}</p>
            </div>

            {/* Safe Speed + Reason */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl glass-card border border-slate-800">
                <span className="text-[10px] font-mono uppercase text-slate-400">Target Safe Speed</span>
                <p className="text-3xl font-extrabold font-mono text-emerald-400 mt-1">
                  {analysis.safe_speed_kmh} <span className="text-sm font-sans text-slate-400">km/h</span>
                </p>
              </div>
              <div className="p-4 rounded-2xl glass-card border border-slate-800">
                <span className="text-[10px] font-mono uppercase text-slate-400">Core Hazard Cause</span>
                <p className="text-xs text-slate-300 mt-1 font-medium leading-relaxed">{analysis.reason}</p>
              </div>
            </div>

            {/* Full Explanation */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Complete Safety Explanation</span>
                <button onClick={() => voiceSystem.speak(analysis.safety_explanation, true)}
                  className="px-3 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs flex items-center gap-1.5 hover:bg-blue-500/20">
                  <Volume2 className="w-3.5 h-3.5" /> Voice Readout
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-2xl border border-slate-800 font-mono">
                {analysis.safety_explanation}
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
