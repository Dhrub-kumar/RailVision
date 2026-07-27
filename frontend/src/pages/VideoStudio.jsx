import React, { useState, useEffect, useRef } from 'react';
import {
  Eye, Upload, Play, Pause, RefreshCw, AlertTriangle,
  Volume2, VolumeX, Gauge, CloudFog, Sparkles, CheckCircle,
  XCircle, Brain, Wifi, WifiOff, MessageSquare, Zap
} from 'lucide-react';
import RiskMeter from '../components/RiskMeter';
import { api } from '../utils/api';
import { voiceSystem } from '../utils/voice';
import useTelemetrySocket from '../hooks/useTelemetrySocket';
import { GlowGauge } from '../components/GlowGauge';

const RISK_COLORS = {
  CRITICAL: 'bg-red-500/10 border-red-500/30 text-red-400',
  HIGH:     'bg-orange-500/10 border-orange-500/30 text-orange-400',
  MEDIUM:   'bg-amber-500/10 border-amber-500/30 text-amber-400',
  LOW:      'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
};

const SIG_COLORS = { RED: '#EF4444', YELLOW: '#F59E0B', GREEN: '#10B981', BOARD: '#3B82F6', NONE: '#6B7280' };

export default function VideoStudio() {
  const [isProcessing,   setIsProcessing]   = useState(false);
  const [voiceEnabled,   setVoiceEnabled]   = useState(true);
  const [uploadStatus,   setUploadStatus]   = useState(null);
  const [uploadedLabel,  setUploadedLabel]  = useState('');
  const [uploadedFile,   setUploadedFile]   = useState('test_pattern');
  const [currentSpeed,   setCurrentSpeed]   = useState(68.5);
  const [fogIntensity,   setFogIntensity]   = useState(60);
  const [hfStatus,       setHfStatus]       = useState(null);
  const [useWebSocket,   setUseWebSocket]   = useState(true);
  // REST polling fallback state
  const [restFrameData,  setRestFrameData]  = useState(null);
  const [restError,      setRestError]      = useState(null);
  const [sampleOptions,  setSampleOptions]  = useState(['test_pattern', 'webcam']);

  const fileInputRef   = useRef(null);
  const prevAlertRef   = useRef('');

  // ── WebSocket stream ────────────────────────────────────────────────────
  const { telemetry: wsData, connected } = useTelemetrySocket({
    source: uploadedFile,
    fogPct: fogIntensity,
    running: isProcessing && useWebSocket,
  });

  // Merge WS and REST data into a single display object
  const frameData = useWebSocket ? wsData : restFrameData;

  // ── Voice alert on new WS data ──────────────────────────────────────────
  useEffect(() => {
    if (!isProcessing || !voiceEnabled) return;
    const alert = frameData?.alert || frameData?.ai_analysis?.voice_alert || frameData?.action;
    if (!alert || alert === prevAlertRef.current) return;
    
    // Stop any currently playing voice before speaking new one to avoid overlap
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    
    voiceSystem.speak(alert, true);
    prevAlertRef.current = alert;
  }, [frameData, isProcessing, voiceEnabled]);

  // ── HF status & video samples polling ───────────────────────────────────
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch('http://localhost:8000/api/hf-status');
        const data = await res.json();
        setHfStatus(data);
      } catch { /* backend may not be up yet */ }
    };
    const fetchSamples = async () => {
      try {
        const res = await api.getSamples();
        if (res && res.samples) {
          const list = [...res.samples];
          if (!list.includes('test_pattern')) list.unshift('test_pattern');
          if (!list.includes('webcam')) list.push('webcam');
          setSampleOptions(list);
        }
      } catch { /* ignore */ }
    };
    poll();
    fetchSamples();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  // ── REST polling fallback (when WS is off) ──────────────────────────────
  useEffect(() => {
    if (!isProcessing || useWebSocket) return;
    const doFrame = async () => {
      try {
        setRestError(null);
        const data = await api.processFrame(uploadedFile, null, currentSpeed);
        setRestFrameData(data);
        if (data?.ai_analysis?.voice_alert && voiceEnabled) {
          const { risk_level, voice_alert } = data.ai_analysis;
          if (['CRITICAL', 'HIGH'].includes(risk_level)) voiceSystem.speak(voice_alert, true);
        }
      } catch (e) {
        setRestError('Backend vision server unreachable. Check Python server on port 8000.');
        setIsProcessing(false);
      }
    };
    doFrame();
    const iv = setInterval(doFrame, 1600);
    return () => clearInterval(iv);
  }, [isProcessing, useWebSocket, uploadedFile, currentSpeed, voiceEnabled]);

  // ── Upload handler ──────────────────────────────────────────────────────
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadStatus('uploading');
    setUploadedLabel(file.name);
    try {
      const res = await api.uploadVideo(file);
      const filename = res.filename;
      setUploadedFile(filename);
      
      // Update samples options list dynamically
      setSampleOptions(prev => {
        if (!prev.includes(filename)) {
          return [...prev, filename];
        }
        return prev;
      });

      setUploadStatus('success');
      setIsProcessing(true);
    } catch {
      setUploadStatus('error');
    }
    e.target.value = '';
  };

  // ── Derived display values ──────────────────────────────────────────────
  const signal      = frameData?.signal;
  const obstacle    = frameData?.obstacle;
  const distM       = frameData?.estimated_distance_m;
  const fogDensity  = frameData?.fog_density || 'HIGH';
  const fogPct      = frameData?.fog_density_pct;
  const fogIndex    = frameData?.fog_index;
  const aiAnalysis  = frameData?.ai_analysis;
  const safeSpeed   = frameData?.safe_speed_kmh ?? aiAnalysis?.safe_speed_kmh;
  const rulesFired  = frameData?.rules_fired || [];
  const alert       = frameData?.alert || aiAnalysis?.recommended_action || 'EMERGENCY BRAKING IMMEDIATELY';
  const caption     = frameData?.scene_caption;
  const hfObstacles = frameData?.hf_obstacles || [];
  const riskLevel   = aiAnalysis?.risk_level || 'CRITICAL';
  const riskColor   = RISK_COLORS[riskLevel] || RISK_COLORS.CRITICAL;

  return (
    <div className="space-y-6 pb-16">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-3xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-extrabold text-white">Live Vision Studio & AI Dashboard</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-xs font-mono border border-blue-500/20">
              DETR · Depth-Anything-V2 · BLIP · Gemini
            </span>
            {isProcessing && (
              <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border animate-pulse ${
                connected
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              }`}>
                {connected ? <Wifi className="w-3 h-3" /> : <RefreshCw className="w-3 h-3 animate-spin" />}
                {connected ? 'LIVE WS' : 'CONNECTING…'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real Dark Channel Prior dehazing · DETR obstacle detection · Depth Anything V2 distance · BLIP scene captioning
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Video / Pattern Source Dropdown */}
          <select
            id="video-source-select"
            value={uploadedFile}
            onChange={(e) => {
              setUploadedFile(e.target.value);
              setIsProcessing(true);
            }}
            className="px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 text-xs font-semibold focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
          >
            {sampleOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'test_pattern' ? '🎪 Test Pattern' : opt === 'webcam' ? '📹 Realtime Webcam' : `🎞️ ${opt}`}
              </option>
            ))}
          </select>

          {/* WS / REST toggle */}
          <button
            onClick={() => setUseWebSocket(v => !v)}
            className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 ${
              useWebSocket
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
            title="Toggle WebSocket / REST polling"
          >
            {useWebSocket ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {useWebSocket ? 'WebSocket' : 'REST Poll'}
          </button>

          <button
            id="btn-toggle-processing"
            onClick={() => setIsProcessing(v => !v)}
            className={`px-4 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center gap-2 ${
              isProcessing
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 hover:bg-blue-500'
            }`}
          >
            {isProcessing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isProcessing ? 'Pause' : 'Start Live Feed'}
          </button>

          <button
            id="btn-upload-video"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl glass-card text-slate-300 hover:text-white border border-slate-700 text-xs font-medium flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-blue-400" />
            Upload Video
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="video/*" className="hidden" />

          <button
            id="btn-toggle-voice"
            onClick={() => { const s = voiceSystem.toggleVoice(); setVoiceEnabled(s); }}
            className={`p-2.5 rounded-xl border text-xs transition-all ${
              voiceEnabled
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20'
                : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-white'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ── HF Model Status Bar ──────────────────────────────────────────── */}
      {hfStatus && (
        <div className="glass-card p-4 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">HuggingFace Model Status</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(hfStatus).map(([key, info]) => (
              <div key={key} className={`flex items-center gap-3 p-3 rounded-xl border text-xs ${
                info.ready   ? 'bg-emerald-500/5 border-emerald-500/20' :
                info.loading ? 'bg-amber-500/5 border-amber-500/20' :
                               'bg-red-500/5 border-red-500/20'
              }`}>
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  info.ready ? 'bg-emerald-400' : info.loading ? 'bg-amber-400 animate-pulse' : 'bg-red-400'
                }`} />
                <div>
                  <p className="font-bold text-white uppercase">{key}</p>
                  <p className={`font-mono ${info.ready ? 'text-emerald-400' : info.loading ? 'text-amber-400' : 'text-red-400'}`}>
                    {info.ready ? 'Ready' : info.loading ? 'Loading…' : `Error: ${info.error?.slice(0, 30)}`}
                  </p>
                  <p className="text-slate-500 text-[10px]">{info.model}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Controls bar ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Train Speed</span>
            </div>
            <span className="font-mono font-extrabold text-white">{currentSpeed} <span className="text-xs text-slate-400">km/h</span></span>
          </div>
          <input id="speed-slider" type="range" min="0" max="120" step="0.5"
            value={currentSpeed} onChange={(e) => setCurrentSpeed(parseFloat(e.target.value))}
            className="w-full accent-blue-500" />
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CloudFog className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Synthetic Fog Intensity</span>
            </div>
            <span className="font-mono font-extrabold text-white">{fogIntensity}<span className="text-xs text-slate-400">%</span></span>
          </div>
          <input id="fog-slider" type="range" min="0" max="100" step="5"
            value={fogIntensity} onChange={(e) => setFogIntensity(parseInt(e.target.value))}
            className="w-full accent-blue-500" />
          <p className="text-[10px] text-slate-500 mt-1">Drag to add / remove synthetic winter fog for DCP demo</p>
        </div>
      </div>

      {/* ── Upload Status / Error ─────────────────────────────────────────── */}
      {uploadStatus && (
        <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${
          uploadStatus === 'uploading' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' :
          uploadStatus === 'success'   ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                                         'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {uploadStatus === 'uploading' && <RefreshCw className="w-4 h-4 animate-spin" />}
          {uploadStatus === 'success'   && <CheckCircle className="w-4 h-4" />}
          {uploadStatus === 'error'     && <XCircle className="w-4 h-4" />}
          <span>
            {uploadStatus === 'uploading' && `Uploading "${uploadedLabel}"…`}
            {uploadStatus === 'success'   && `"${uploadedLabel}" uploaded. Processing started.`}
            {uploadStatus === 'error'     && `Upload failed for "${uploadedLabel}". Check backend.`}
          </span>
          <button onClick={() => setUploadStatus(null)} className="ml-auto text-slate-500 hover:text-white">✕</button>
        </div>
      )}
      {restError && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <span>{restError}</span>
          </div>
        </div>
      )}

      {/* ── Dual Video Panels ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudFog className="w-4 h-4 text-slate-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Original Foggy Stream</h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-400">
              Fog: {fogIntensity}% | Source: {uploadedFile}
            </span>
          </div>
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
            {frameData?.original_image_b64
              ? <img src={frameData.original_image_b64} alt="Original" className="w-full h-full object-cover" />
              : <div className="text-center p-6 space-y-2">
                  <CloudFog className="w-10 h-10 text-slate-600 mx-auto animate-pulse" />
                  <p className="text-xs text-slate-500">Press "Start Live Feed" to begin</p>
                </div>
            }
          </div>
        </div>

        <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Dark Channel Prior · DETR HUD</h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-[10px] font-mono text-blue-400 border border-blue-500/30">
              DCP Dehazing Active
            </span>
          </div>
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-blue-500/30 flex items-center justify-center">
            {frameData?.enhanced_image_b64
              ? <img src={frameData.enhanced_image_b64} alt="Dehazed" className="w-full h-full object-cover" />
              : <div className="text-center p-6 space-y-2">
                  <RefreshCw className="w-10 h-10 text-blue-500/40 mx-auto animate-spin" />
                  <p className="text-xs text-slate-500">Awaiting dehazed frame…</p>
                </div>
            }
          </div>
          {/* BLIP scene caption */}
          {caption && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800">
              <MessageSquare className="w-3.5 h-3.5 text-purple-400 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-slate-300 italic">"{caption}"</p>
              <span className="ml-auto text-[9px] text-purple-400 font-mono whitespace-nowrap">BLIP</span>
            </div>
          )}
        </div>
      </div>

      {/* ── DETR obstacle results ─────────────────────────────────────────── */}
      {hfObstacles.length > 0 && (
        <div className="glass-card p-5 rounded-2xl border border-purple-500/20 space-y-3">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">DETR Real Object Detection</span>
            <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px] font-mono border border-purple-500/20">facebook/detr-resnet-50</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {hfObstacles.map((obs, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs">
                <span className="text-white font-semibold">{obs.label}</span>
                <span className="text-purple-400 font-mono">{Math.round(obs.confidence * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Futuristic Control Room Gauges Grid ────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <GlowGauge 
          value={fogPct != null ? Math.round(fogPct) : (fogIndex != null ? Math.round(fogIndex * 100) : 60)} 
          max={100} 
          label={`Fog Density (${fogDensity})`} 
          suffix="%" 
          glowColor="cyan" 
        />
        <GlowGauge 
          value={frameData?.collision_probability_pct != null ? frameData.collision_probability_pct : (obstacle ? 78.5 : 0)} 
          max={100} 
          label="Collision Probability" 
          suffix="%" 
          glowColor="red" 
        />
        <GlowGauge 
          value={frameData?.risk_score != null ? frameData.risk_score : (riskLevel === 'CRITICAL' ? 95 : riskLevel === 'HIGH' ? 70 : 15)} 
          max={100} 
          label="Risk Threat Score" 
          suffix="/100" 
          glowColor="orange" 
        />
        <GlowGauge 
          value={frameData?.ai_confidence != null ? Math.round(frameData.ai_confidence) : (signal ? Math.round(signal.confidence * 100) : 92)} 
          max={100} 
          label="AI Pipeline Confidence" 
          suffix="%" 
          glowColor="purple" 
        />
      </div>

      {/* ── Auxiliary Telemetry Strip ────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-4 rounded-2xl border border-slate-800 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Visibility Distance (MOR)</span>
          <h4 className="text-lg font-extrabold text-cyan-400 font-mono">
            {frameData?.visibility_m ?? (fogDensity === 'HIGH' ? 85.0 : fogDensity === 'MEDIUM' ? 220.0 : 450.0)} <span className="text-xs text-slate-500">m</span>
          </h4>
          <p className="text-[9px] text-slate-500">DCP transmission estimate</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-slate-800 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Active Signal Aspect</span>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full animate-ping" style={{ backgroundColor: SIG_COLORS[signal?.status] || SIG_COLORS.RED }} />
            <h4 className="text-sm font-extrabold text-white">{signal?.label || 'No Signal'}</h4>
          </div>
          <p className="text-[9px] text-slate-500">HSV aspect classification</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-slate-800 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Estimated Obstacle Dist</span>
          <h4 className="text-lg font-extrabold text-amber-400 font-mono">
            {distM != null ? `${distM} m` : 'Clear'}
          </h4>
          <p className="text-[9px] text-slate-500">{frameData?.depth_source || 'Depth-Anything-V2'}</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-slate-800 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Active Hazard Tracker</span>
          <h4 className="text-sm font-extrabold text-white truncate">
            {obstacle ? obstacle.label : 'None Detected'}
          </h4>
          <p className="text-[9px] text-slate-500">YOLOS Transformer target</p>
        </div>
      </div>

      {/* ── Risk + Speed + Advisory ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <RiskMeter riskLevel={riskLevel} />
        </div>

        <div className="glass-card p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-blue-400" />
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Speed Telemetry</h3>
          </div>
          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase">Current Speed</p>
              <p className="text-2xl font-extrabold font-mono text-white">{currentSpeed} <span className="text-xs text-slate-400">km/h</span></p>
            </div>
            <div className="p-3 bg-blue-950/40 rounded-xl border border-blue-500/30">
              <p className="text-[10px] text-blue-400 uppercase font-semibold">Recommended</p>
              <p className="text-2xl font-extrabold font-mono text-emerald-400">
                {safeSpeed ?? '—'} <span className="text-xs text-slate-400">km/h</span>
              </p>
            </div>
          </div>
          {/* Rule explainability */}
          {rulesFired.length > 0 && (
            <div className="space-y-1">
              {rulesFired.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px] text-slate-400">
                  <Zap className="w-3 h-3 text-amber-400 flex-shrink-0" />
                  <span>{r}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-6 rounded-2xl border border-slate-800 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">AI Advisory</h3>
            </div>
            <button
              id="btn-speak-alert"
              onClick={() => voiceSystem.speak(alert, true)}
              className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20"
              title="Speak Alert"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
          <div className={`p-3 border rounded-xl font-bold text-sm ${riskColor}`}>
            {alert}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed italic">
            "{aiAnalysis?.reason || frameData?.ai_analysis?.safety_explanation?.slice(0, 120) || 'Real-time AI safety assessment active.'}"
          </p>
        </div>
      </div>

    </div>
  );
}
