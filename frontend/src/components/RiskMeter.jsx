import React from 'react';
import { AlertTriangle, ShieldCheck, AlertOctagon, Info } from 'lucide-react';

export default function RiskMeter({ riskLevel = 'LOW', score = 25 }) {
  const getRiskColor = () => {
    switch (riskLevel?.toUpperCase()) {
      case 'CRITICAL':
        return { bg: 'bg-red-500', text: 'text-red-400', border: 'border-red-500/50', glow: 'glow-red', icon: AlertOctagon };
      case 'HIGH':
        return { bg: 'bg-orange-500', text: 'text-orange-400', border: 'border-orange-500/50', glow: 'shadow-orange-500/30', icon: AlertTriangle };
      case 'MEDIUM':
        return { bg: 'bg-amber-500', text: 'text-amber-400', border: 'border-amber-500/50', glow: 'shadow-amber-500/30', icon: Info };
      default:
        return { bg: 'bg-emerald-500', text: 'text-emerald-400', border: 'border-emerald-500/50', glow: 'glow-green', icon: ShieldCheck };
    }
  };

  const config = getRiskColor();
  const Icon = config.icon;

  const percentageMap = {
    'LOW': 20,
    'MEDIUM': 50,
    'HIGH': 75,
    'CRITICAL': 95
  };

  const percentage = percentageMap[riskLevel?.toUpperCase()] || 20;

  return (
    <div className={`glass-card p-5 rounded-2xl border ${config.border} relative overflow-hidden transition-all duration-300`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className={`w-5 h-5 ${config.text}`} />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Safety Risk Level</span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-mono uppercase bg-slate-900 ${config.text} border ${config.border}`}>
          {riskLevel}
        </span>
      </div>

      {/* Visual Gauge Bar */}
      <div className="w-full bg-slate-900 rounded-full h-3.5 p-0.5 border border-slate-800 relative overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ${config.bg}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-2 uppercase">
        <span>Low</span>
        <span>Medium</span>
        <span>High</span>
        <span>Critical</span>
      </div>
    </div>
  );
}
