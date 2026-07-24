import React, { useState } from 'react';
import { 
  Eye, 
  Video, 
  Brain, 
  BarChart3, 
  History as HistoryIcon, 
  Activity, 
  Volume2, 
  VolumeX,
  Radio,
  Train
} from 'lucide-react';
import { voiceSystem } from '../utils/voice';

export default function Navbar({ activeTab, setActiveTab, backendStatus }) {
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const toggleVoice = () => {
    const status = voiceSystem.toggleVoice();
    setVoiceEnabled(status);
    if (status) {
      voiceSystem.speak("Voice Alert System Activated", true);
    }
  };

  const navItems = [
    { id: 'home', label: 'Home', icon: Eye },
    { id: 'studio', label: 'Live Vision Studio', icon: Video },
    { id: 'gemini', label: 'Gemini Copilot', icon: Brain },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'history', label: 'Detection Logs', icon: HistoryIcon },
    { id: 'simulation', label: 'Loco Telemetry', icon: Activity },
  ];

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-800 px-4 lg:px-8 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Brand Logo */}
        <div 
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="p-2.5 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-xl shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <Train className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-blue-400">
                RailVision <span className="text-blue-500">AI</span>
              </h1>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                IIT Jammu
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium hidden sm:block">Smart Fog Vision & Signal Assistance</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-900/70 p-1.5 rounded-2xl border border-slate-800">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Action Controls & Status */}
        <div className="flex items-center gap-3">
          {/* Backend Status Indicator */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs">
            <Radio className={`w-3.5 h-3.5 ${backendStatus === 'online' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span className="text-slate-300 font-mono text-[11px]">
              {backendStatus === 'online' ? 'CV Engine Online' : 'Local Fallback'}
            </span>
          </div>

          {/* Voice Mute/Unmute Button */}
          <button
            onClick={toggleVoice}
            className={`p-2.5 rounded-xl border transition-all flex items-center gap-2 text-xs font-medium ${
              voiceEnabled
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-400 hover:bg-blue-500/20'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
            title={voiceEnabled ? "Mute Voice Alerts" : "Enable Voice Alerts"}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-blue-400" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden lg:inline">{voiceEnabled ? "Voice ON" : "Muted"}</span>
          </button>
        </div>

      </div>
    </header>
  );
}
