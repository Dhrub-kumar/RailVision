import React, { useState, useEffect } from 'react';
import { BarChart3, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend, ArcElement, PointElement, LineElement
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import { api } from '../utils/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

const CHART_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#94a3b8' } } },
};

const BAR_OPTS = {
  ...CHART_OPTS,
  scales: {
    y: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
    x: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
  },
};

export default function Analytics() {
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardStats();
      if (data) setStats(data);
      else setError('No data returned from backend.');
    } catch (e) {
      console.error('Analytics fetch error:', e);
      setError('Failed to connect to backend. Ensure the Python server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const sd = stats?.signal_distribution   || {};
  const od = stats?.obstacle_distribution || {};
  const rd = stats?.risk_distribution     || {};
  const fd = stats?.fog_distribution      || {};

  const signalData = {
    labels: ['Red Signal', 'Yellow Signal', 'Green Signal', 'Board'],
    datasets: [{
      label: 'Detections',
      data: [sd['RED'] || 0, sd['YELLOW'] || 0, sd['GREEN'] || 0, sd['BOARD'] || 0],
      backgroundColor: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6'],
    }],
  };

  const obstacleData = {
    labels: ['Track Obstacle', 'Human', 'Animal', 'Vehicle', 'Fallen Tree', 'Level Crossing'],
    datasets: [{
      label: 'Obstacle Count',
      data: [
        od['Track Obstacle'] || 0, od['Human'] || 0, od['Animal'] || 0,
        od['Vehicle'] || 0, od['Fallen Tree'] || 0, od['Level Crossing Gate'] || 0,
      ],
      backgroundColor: ['#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ec4899', '#06b6d4'],
    }],
  };

  const riskData = {
    labels: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    datasets: [{
      data: [rd['LOW'] || 0, rd['MEDIUM'] || 0, rd['HIGH'] || 0, rd['CRITICAL'] || 0],
      backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#ef4444'],
    }],
  };

  const fogData = {
    labels: ['LOW Fog', 'MEDIUM Fog', 'HIGH Fog'],
    datasets: [{
      data: [fd['LOW'] || 0, fd['MEDIUM'] || 0, fd['HIGH'] || 0],
      backgroundColor: ['#22d3ee', '#60a5fa', '#818cf8'],
    }],
  };

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-blue-400" />
          <div>
            <h1 className="text-2xl font-extrabold text-white">Detection Analytics</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Statistical distribution of railway signals, obstacles, fog, and risk levels.
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-xs font-mono border border-blue-500/20 ml-2">
            Module 12
          </span>
        </div>
        <button onClick={loadData}
          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all"
          title="Refresh stats">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Stats Summary */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-card p-5 rounded-2xl border border-slate-800 text-center">
            <p className="text-3xl font-extrabold font-mono text-white">{stats.total_detections}</p>
            <p className="text-xs text-slate-400 mt-1">Total Detections</p>
          </div>
          <div className="glass-card p-5 rounded-2xl border border-red-500/20 text-center">
            <p className="text-3xl font-extrabold font-mono text-red-400">{stats.high_risk_count}</p>
            <p className="text-xs text-slate-400 mt-1">High / Critical Events</p>
          </div>
          <div className="glass-card p-5 rounded-2xl border border-slate-800 text-center">
            <p className="text-3xl font-extrabold font-mono text-amber-400">{rd['CRITICAL'] || 0}</p>
            <p className="text-xs text-slate-400 mt-1">CRITICAL Risk Events</p>
          </div>
          <div className="glass-card p-5 rounded-2xl border border-slate-800 text-center">
            <p className="text-3xl font-extrabold font-mono text-emerald-400">{rd['LOW'] || 0}</p>
            <p className="text-xs text-slate-400 mt-1">LOW Risk Events</p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error} Run the Live Vision Studio first to generate detection logs.</span>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Railway Signal Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            <Pie data={signalData} options={CHART_OPTS} />
          </div>
        </div>

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Safety Risk Breakdown</h3>
          <div className="h-64 flex items-center justify-center">
            <Pie data={riskData} options={CHART_OPTS} />
          </div>
        </div>

        <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Fog Density Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            <Pie data={fogData} options={CHART_OPTS} />
          </div>
        </div>

        <div className="md:col-span-1 glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Track Obstacle Frequencies</h3>
          <div className="h-64">
            <Bar data={obstacleData} options={BAR_OPTS} />
          </div>
        </div>

      </div>

    </div>
  );
}
