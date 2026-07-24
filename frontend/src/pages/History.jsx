import React, { useState, useEffect } from 'react';
import { History as HistoryIcon, Search, RefreshCw, Volume2 } from 'lucide-react';
import { api } from '../utils/api';
import { voiceSystem } from '../utils/voice';

const RISK_CLASS = {
  CRITICAL: 'bg-red-600 text-white',
  HIGH:     'bg-orange-500 text-slate-950',
  MEDIUM:   'bg-amber-500 text-slate-950',
  LOW:      'bg-emerald-500 text-slate-950',
};

const SIGNAL_CLASS = {
  RED:    'bg-red-500/20 text-red-400',
  YELLOW: 'bg-amber-500/20 text-amber-400',
  GREEN:  'bg-emerald-500/20 text-emerald-400',
};

export default function History() {
  const [logs, setLogs] = useState([]);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, [riskFilter]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await api.getHistory(riskFilter === 'ALL' ? null : riskFilter, searchQuery || null);
      setLogs(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('History fetch error:', e);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadHistory();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') loadHistory();
  };

  const formatTime = (ts) => {
    if (!ts) return '—';
    try {
      const d = new Date(ts);
      return d.toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: 'short' });
    } catch {
      return ts;
    }
  };

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <HistoryIcon className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-extrabold text-white">Detection Audit Logs</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-mono border border-indigo-500/20">
              Module 11 • SQLite DB
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Search and audit historical signal and obstacle detections stored in SQLite.
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="history-search"
              type="text"
              placeholder="Search signal / obstacle…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-blue-500 w-52"
            />
          </form>

          <select
            id="risk-filter"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>

          <button
            onClick={loadHistory}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card rounded-3xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900/90 text-slate-400 font-mono uppercase text-[10px]">
              <tr>
                <th className="p-4">Timestamp</th>
                <th className="p-4">Signal</th>
                <th className="p-4">Obstacle</th>
                <th className="p-4">Distance</th>
                <th className="p-4">Fog</th>
                <th className="p-4">Risk Level</th>
                <th className="p-4">Safe Speed</th>
                <th className="p-4">Action</th>
                <th className="p-4">Voice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="p-4 text-slate-400 font-sans text-[11px]">{formatTime(log.timestamp)}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SIGNAL_CLASS[log.signal_status] || 'bg-slate-800 text-slate-400'}`}>
                        {log.signal_status} ({Math.round((log.signal_confidence || 0) * 100)}%)
                      </span>
                    </td>
                    <td className="p-4 text-white font-medium font-sans">{log.obstacle_label}</td>
                    <td className="p-4 text-cyan-400">{log.distance_m} m</td>
                    <td className="p-4 text-slate-400">{log.fog_density}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${RISK_CLASS[log.risk_level] || 'bg-slate-700 text-white'}`}>
                        {log.risk_level}
                      </span>
                    </td>
                    <td className="p-4 text-emerald-400 font-bold">{log.safe_speed_kmh} km/h</td>
                    <td className="p-4 text-slate-200 font-sans">{log.recommended_action}</td>
                    <td className="p-4">
                      <button
                        onClick={() => voiceSystem.speak(log.recommended_action, true)}
                        className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20"
                        title="Speak Action"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-slate-500 font-sans">
                    {loading
                      ? 'Loading SQLite detection logs…'
                      : 'No detection logs yet. Start the Live Vision Studio to generate telemetry.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
