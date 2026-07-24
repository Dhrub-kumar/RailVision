import React from 'react';
import { Train, ShieldAlert, Cpu, RadioTower } from 'lucide-react';

export default function Footer({ setActiveTab }) {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950/80 mt-16 pt-12 pb-8 text-slate-400">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        
        {/* Col 1 */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Train className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-white tracking-tight text-lg">RailVision AI</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            AI-Powered Smart Fog Vision & Signal Assistance System for Indian Railways. Restores signal visibility, detects track obstacles, and calculates dynamic safe speed.
          </p>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-800/40 w-fit">
            <RadioTower className="w-3.5 h-3.5" /> Railway Control Room Integration
          </div>
        </div>

        {/* Col 2 */}
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Core Capabilities</h4>
          <ul className="space-y-2 text-xs">
            <li><button onClick={() => setActiveTab('studio')} className="hover:text-blue-400 transition-colors">OpenCV Fog Removal</button></li>
            <li><button onClick={() => setActiveTab('studio')} className="hover:text-blue-400 transition-colors">AI Signal Recognition</button></li>
            <li><button onClick={() => setActiveTab('studio')} className="hover:text-blue-400 transition-colors">Obstacle & Distance Prediction</button></li>
            <li><button onClick={() => setActiveTab('gemini')} className="hover:text-blue-400 transition-colors">Predictive Speed Recommendation</button></li>
          </ul>
        </div>

        {/* Col 3 */}
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Technologies Used</h4>
          <ul className="space-y-2 text-xs text-slate-400">
            <li className="flex items-center gap-2"><Cpu className="w-3.5 h-3.5 text-blue-400" /> React 18 + Vite + Tailwind</li>
            <li className="flex items-center gap-2"><Cpu className="w-3.5 h-3.5 text-emerald-400" /> Python FastAPI + OpenCV</li>
            <li className="flex items-center gap-2"><Cpu className="w-3.5 h-3.5 text-purple-400" /> Gemini 2.5 Flash Decision Engine</li>
            <li className="flex items-center gap-2"><Cpu className="w-3.5 h-3.5 text-amber-400" /> SQLite + Web Speech Synthesis</li>
          </ul>
        </div>

        {/* Col 4 */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">Locomotive Safety</h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Eliminates signal blindness during winter fog, protects track maintenance crews, and provides hands-free voice alerts inside the train cab.
          </p>
          <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-900">
            © 2026 RailVision AI System
          </div>
        </div>

      </div>
    </footer>
  );
}
