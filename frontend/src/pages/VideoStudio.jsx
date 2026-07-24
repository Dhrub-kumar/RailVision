import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Eye, Upload, Play, Pause, RefreshCw, AlertTriangle,
  Volume2, VolumeX, Gauge, CloudFog, Sparkles, CheckCircle, XCircle
} from 'lucide-react';
import RiskMeter from '../components/RiskMeter';
import { api } from '../utils/api';
import { voiceSystem } from '../utils/voice';

const RISK_ACTION_COLORS = {
  CRITICAL: 'bg-red-500/10 border-red-500/30 text-red-400',
  HIGH:     'bg-orange-500/10 border-orange-500/30 text-orange-400',
  MEDIUM:   'bg-amber-500/10 border-amber-500/30 text-amber-400',
  LOW:      'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
};

export default function VideoStudio() {
  const [uploadedFileName, setUploadedFileName] = useState('sample_foggy_railway.mp4');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingError, setProcessingError] = useState(null);
  const [frameData, setFrameData] = useState(null);
  const [currentSpeed, setCurrentSpeed] = useState(68.5);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [uploadedLabel, setUploadedLabel] = useState('');

  const fileInputRef = useRef(null);

  // Keep latest values accessible in stable callback via refs
  const uploadedFileNameRef = useRef(uploadedFileName);
  const currentSpeedRef = useRef(currentSpeed);
  const voiceEnabledRef = useRef(voiceEnabled);
  useEffect(() => { uploadedFileNameRef.current = uploadedFileName; }, [uploadedFileName]);
  useEffect(() => { currentSpeedRef.current = currentSpeed; }, [currentSpeed]);
  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);

  const handleProcessFrame = useCallback(async () => {
    try {
      setProcessingError(null);
      const data = await api.processFrame(uploadedFileNameRef.current, null, currentSpeedRef.current);
      setFrameData(data);

      if (data?.ai_analysis && voiceEnabledRef.current) {
        const { risk_level, voice_alert } = data.ai_analysis;
        if (risk_level === 'CRITICAL' || risk_level === 'HIGH') {
          voiceSystem.speak(voice_alert || 'Reduce speed.', true);
        }
      }
    } catch (e) {
      console.error('Frame processing error:', e);
      setProcessingError('Unable to reach backend vision server. Ensure Python backend is running on port 8000.');
      setIsProcessing(false);
    }
  }, []);

  // Polling interval — restart whenever isProcessing toggles
  useEffect(() => {
    if (!isProcessing) return;
    handleProcessFrame(); // fire immediately
    const interval = setInterval(handleProcessFrame, 1500);
    return () => clearInterval(interval);
  }, [isProcessing, handleProcessFrame]);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadStatus('uploading');
    setUploadedLabel(file.name);
    try {
      const res = await api.uploadVideo(file);
      setUploadedFileName(res.filename);
      uploadedFileNameRef.current = res.filename;
      setUploadStatus('success');
      setIsProcessing(true);
    } catch (err) {
      console.error('Upload error:', err);
      setUploadStatus('error');
    }
    e.target.value = '';
  };

  const toggleProcessing = () => {
    setIsProcessing((prev) => !prev);
  };

  const toggleVoice = () => {
    const newState = voiceSystem.toggleVoice();
    setVoiceEnabled(newState);
  };

  const riskColor = RISK_ACTION_COLORS[frameData?.ai_analysis?.risk_level] || RISK_ACTION_COLORS.CRITICAL;

  return (
    <div className="space-y-6 pb-16">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-3xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-extrabold text-white">Live Vision Studio &amp; AI Dashboard</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-xs font-mono border border-blue-500/20">
              Module 2–10
            </span>
            {isProcessing && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs border border-emerald-500/20 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                LIVE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Side-by-side fog enhancement, AI object detection HUD, LiDAR distance estimation, and Gemini safety advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            id="btn-toggle-processing"
            onClick={toggleProcessing}
            className={`px-4 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center gap-2 ${
              isProcessing
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 hover:bg-blue-500'
            }`}
          >
            {isProcessing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isProcessing ? 'Pause Live Feed' : 'Start Live Processing'}</span>
          </button>

          <button
            id="btn-upload-video"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl glass-card text-slate-300 hover:text-white border border-slate-700 text-xs font-medium flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-blue-400" />
            <span>Upload Video</span>
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="video/*" className="hidden" />

          <button
            id="btn-toggle-voice"
            onClick={toggleVoice}
            title={voiceEnabled ? 'Mute Voice Alerts' : 'Enable Voice Alerts'}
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

      {/* Upload Status */}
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
            {uploadStatus === 'success'   && `"${uploadedLabel}" uploaded and processing started.`}
            {uploadStatus === 'error'     && `Upload failed for "${uploadedLabel}". Please check the backend.`}
          </span>
          <button onClick={() => setUploadStatus(null)} className="ml-auto text-slate-500 hover:text-white">✕</button>
        </div>
      )}

      {/* Error Banner */}
      {processingError && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <span>{processingError}</span>
          </div>
          <button onClick={() => { setProcessingError(null); handleProcessFrame(); }} className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-500">Retry</button>
        </div>
      )}

      {/* Speed Control */}
      <div className="glass-card p-5 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Current Train Speed Input</span>
          </div>
          <span className="font-mono font-extrabold text-white text-lg">
            {currentSpeed} <span className="text-xs text-slate-400 font-sans">km/h</span>
          </span>
        </div>
        <input
          id="speed-slider"
          type="range" min="0" max="120" step="0.5"
          value={currentSpeed}
          onChange={(e) => setCurrentSpeed(parseFloat(e.target.value))}
          className="w-full accent-blue-500"
        />
        <div className="flex justify-between text-[10px] font-mono text-slate-600 mt-1">
          <span>0 km/h</span><span>60 km/h</span><span>120 km/h</span>
        </div>
      </div>

      {/* Dual Video */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudFog className="w-4 h-4 text-slate-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Original Foggy Video Stream</h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-400">Raw Input</span>
          </div>
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
            {frameData?.original_image_b64 ? (
              <img src={frameData.original_image_b64} alt="Original Foggy Feed" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6 space-y-2">
                <CloudFog className="w-10 h-10 text-slate-600 mx-auto animate-pulse" />
                <p className="text-xs text-slate-500">Click "Start Live Processing" to initiate vision stream</p>
              </div>
            )}
          </div>
        </div>

        <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">AI-Enhanced Vision &amp; Detection HUD</h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-[10px] font-mono text-blue-400 border border-blue-500/30">DehazeNet Active</span>
          </div>
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-blue-500/30 flex items-center justify-center">
            {frameData?.enhanced_image_b64 ? (
              <img src={frameData.enhanced_image_b64} alt="Enhanced Feed" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6 space-y-2">
                <RefreshCw className="w-10 h-10 text-blue-500/40 mx-auto animate-spin" />
                <p className="text-xs text-slate-500">Awaiting enhanced image frame…</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Railway Signal</span>
          <div className="flex items-center justify-between pt-1">
            <h4 className="text-base font-extrabold text-white">{frameData?.signal?.label || 'Red Signal'}</h4>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono text-white"
              style={{ backgroundColor: frameData?.signal?.color || '#EF4444' }}>
              {frameData?.signal?.status || 'RED'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Confidence: {frameData?.signal ? Math.round(frameData.signal.confidence * 100) : 94}%
          </p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Track Obstacle</span>
          <div className="flex items-center justify-between pt-1">
            <h4 className="text-base font-extrabold text-amber-400">{frameData?.obstacle?.label || 'Track Obstacle'}</h4>
            <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-xs font-mono border border-amber-500/30">Detected</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Confidence: {frameData?.obstacle ? Math.round(frameData.obstacle.confidence * 100) : 88}%
          </p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Obstacle Distance</span>
          <div className="pt-1">
            <h4 className="text-2xl font-extrabold font-mono text-cyan-400">
              {frameData?.estimated_distance_m || 85.5} <span className="text-sm text-slate-400 font-sans">m</span>
            </h4>
          </div>
          <p className="text-[11px] text-slate-500">LiDAR + GPS + AI Vision</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Fog Density</span>
          <div className="flex items-center justify-between pt-1">
            <h4 className="text-lg font-extrabold text-blue-400">{frameData?.fog_density || 'HIGH'}</h4>
            <span className="text-xs font-mono text-slate-400">
              {frameData?.fog_index != null ? frameData.fog_index.toFixed(2) : '0.72'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">Laplacian Variance Metric</p>
        </div>
      </div>

      {/* Risk + Speed + Advisory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <RiskMeter riskLevel={frameData?.ai_analysis?.risk_level || 'CRITICAL'} />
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
              <p className="text-[10px] text-blue-400 uppercase font-semibold">AI Recommended</p>
              <p className="text-2xl font-extrabold font-mono text-emerald-400">
                {frameData?.ai_analysis?.safe_speed_kmh ?? '—'} <span className="text-xs text-slate-400">km/h</span>
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl border border-slate-800 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Gemini AI Advisory</h3>
            </div>
            <button
              id="btn-speak-alert"
              onClick={() => voiceSystem.speak(frameData?.ai_analysis?.voice_alert || 'Obstacle detected.', true)}
              className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20"
              title="Speak Voice Alert"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className={`p-3 border rounded-xl font-bold text-sm ${riskColor}`}>
            {frameData?.ai_analysis?.recommended_action || 'EMERGENCY BRAKING IMMEDIATELY'}
          </div>

          <p className="text-xs text-slate-400 leading-relaxed italic">
            "{frameData?.ai_analysis?.reason || 'Immediate hazard detected. Red signal with obstacle on track.'}"
          </p>
        </div>
      </div>

    </div>
  );
}
