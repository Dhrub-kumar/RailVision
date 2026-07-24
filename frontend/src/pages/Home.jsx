import React from 'react';
import { motion } from 'framer-motion';
import { 
  Eye, 
  ShieldAlert, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  Zap, 
  Volume2, 
  BarChart2, 
  CloudFog,
  Radio,
  Sparkles,
  Layers,
  Train,
  Activity,
  Navigation,
  RadioTower
} from 'lucide-react';

export default function Home({ setActiveTab }) {
  return (
    <div className="space-y-16 pb-16">
      
      {/* HERO SECTION */}
      <section className="relative pt-10 pb-16 overflow-hidden">
        {/* Ambient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-blue-600/15 blur-[120px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 lg:px-8 text-center relative z-10 space-y-8">
          
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider"
          >
            <RadioTower className="w-4 h-4 text-blue-400" />
            <span>Locomotive Safety & Real-Time Decision Support</span>
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl md:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight"
          >
            AI-Based Smart <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-400">Fog Vision & Signal</span> Assistance System
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-slate-300 text-base md:text-lg max-w-3xl mx-auto font-normal leading-relaxed"
          >
            Eliminates winter fog train delays and eliminates the dangerous need for loco pilots to step out of locomotives. Combines AI vision signal recognition, fog removal, obstacle detection, distance prediction, dynamic safe speed calculation, and automated hands-free voice alerts.
          </motion.p>

          {/* CTA Button Group */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-wrap justify-center gap-4 pt-2"
          >
            <button
              onClick={() => setActiveTab('studio')}
              className="px-7 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-sm shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-[1.02] transition-all flex items-center gap-2"
            >
              <Eye className="w-5 h-5" />
              <span>Launch Live Vision Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTab('gemini')}
              className="px-7 py-4 rounded-xl glass-panel text-slate-200 hover:text-white font-semibold text-sm border border-slate-700 hover:border-slate-500 transition-all flex items-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span>Explore Gemini Copilot</span>
            </button>
          </motion.div>

          {/* Key System Capabilities */}
          <div className="pt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
            <div className="glass-card p-4 rounded-2xl border border-slate-800 text-center space-y-1">
              <p className="text-2xl font-extrabold font-mono text-emerald-400">&lt; 30ms</p>
              <p className="text-xs text-slate-400">Onboard Edge AI Inference</p>
            </div>
            <div className="glass-card p-4 rounded-2xl border border-slate-800 text-center space-y-1">
              <p className="text-2xl font-extrabold font-mono text-blue-400">0 Meter Stop</p>
              <p className="text-xs text-slate-400">Loco Pilot Stays Inside Cab</p>
            </div>
            <div className="glass-card p-4 rounded-2xl border border-slate-800 text-center space-y-1">
              <p className="text-2xl font-extrabold font-mono text-amber-400">Full Sync</p>
              <p className="text-xs text-slate-400">Live Control Room Integration</p>
            </div>
          </div>

        </div>
      </section>

      {/* REAL-WORLD PROBLEM & ADVANTAGES SOLVED */}
      <section className="max-w-7xl mx-auto px-4 lg:px-8 space-y-8">
        
        {/* Problem Card */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400">
              <CloudFog className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Real-World Railway Problem Addressed</h2>
              <p className="text-xs text-slate-400">Dense Winter Fog Operations & Signal Blindness</p>
            </div>
          </div>
          
          <p className="text-sm text-slate-300 leading-relaxed">
            During heavy winter fog in northern railway sectors, visibility drops to near zero. Loco pilots often have to step down from the locomotive to visually confirm physical signal aspects, causing severe train delays, track congestion, and major safety hazards.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
              <span className="font-bold text-amber-400">Signal Recognition Failure</span>
              <p className="text-slate-400">Red/Yellow/Green optical signals and Speed Restriction Boards become invisible in dense fog.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
              <span className="font-bold text-red-400">Early Track Obstacle Warning</span>
              <p className="text-slate-400">Cattle, fallen trees, level crossings, and vehicles are detected before emergency braking threshold.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
              <span className="font-bold text-blue-400">Dynamic Speed Recommendation</span>
              <p className="text-slate-400">Calculates optimum safe train speed based on train weight, gradient, braking distance, and fog density.</p>
            </div>
          </div>
        </div>

        {/* System Advantages */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>Key Operational Advantages</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-xs">
              <Zap className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200">Reduces Winter Train Delays</span>
                <p className="text-slate-400">Enables trains to maintain optimized, confident safe speeds instead of complete halts.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-xs">
              <ShieldAlert className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200">Keeps Loco Pilot Inside Cab</span>
                <p className="text-slate-400">Eliminates the dangerous requirement for loco pilots to physically exit the train cab to check signals.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-xs">
              <Volume2 className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200">Hands-Free Automated Voice Alerts</span>
                <p className="text-slate-400">Speaks clear distance and action warnings ("Red Signal Ahead - 500 meters", "Obstacle Detected").</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-xs">
              <RadioTower className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200">Railway Control Room Integration</span>
                <p className="text-slate-400">Streams live train location, fog intensity, camera feeds, and AI alert history to zonal control centers.</p>
              </div>
            </div>
          </div>
        </div>

      </section>

    </div>
  );
}
