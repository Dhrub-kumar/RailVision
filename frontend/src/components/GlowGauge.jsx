import React from 'react';

export function GlowGauge({ value, max = 100, label, suffix = '', glowColor = 'cyan' }) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const strokeDashoffset = 220 - (220 * percentage) / 100;
  
  const colorMap = {
    cyan: { stroke: 'stroke-cyan-400', glow: 'shadow-cyan-500/50', text: 'text-cyan-400' },
    red: { stroke: 'stroke-red-500 animate-pulse', glow: 'shadow-red-500/50', text: 'text-red-400' },
    orange: { stroke: 'stroke-amber-500', glow: 'shadow-amber-500/50', text: 'text-amber-400' },
    purple: { stroke: 'stroke-purple-500', glow: 'shadow-purple-500/50', text: 'text-purple-400' },
  };

  const scheme = colorMap[glowColor] || colorMap.cyan;

  return (
    <div className="flex flex-col items-center justify-center p-4 rounded-3xl bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 shadow-2xl relative overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
      <div className="relative w-28 h-28 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="35" className="stroke-slate-800 fill-none" strokeWidth="6" />
          <circle 
            cx="50" 
            cy="50" 
            r="35" 
            className={`fill-none ${scheme.stroke} transition-all duration-500`} 
            strokeWidth="7" 
            strokeDasharray="220" 
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-xl font-black font-mono tracking-tight text-white">
            {value != null ? value : '—'}
            <span className="text-xs font-normal text-slate-400 ml-0.5">{suffix}</span>
          </span>
        </div>
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-2 block">{label}</span>
    </div>
  );
}
