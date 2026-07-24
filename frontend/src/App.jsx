import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

import Home from './pages/Home';
import VideoStudio from './pages/VideoStudio';
import GeminiCopilot from './pages/GeminiCopilot';
import Analytics from './pages/Analytics';
import History from './pages/History';
import Simulation from './pages/Simulation';

import { api } from './utils/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [backendStatus, setBackendStatus] = useState('checking');

  useEffect(() => {
    async function checkBackend() {
      const res = await api.checkHealth();
      setBackendStatus(res.status === 'online' ? 'online' : 'offline');
    }
    checkBackend();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0d14] text-slate-100 font-['Inter',sans-serif]">
      {/* Navigation Header */}
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        backendStatus={backendStatus}
      />

      {/* Main Workspace Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 pt-8">
        {activeTab === 'home' && <Home setActiveTab={setActiveTab} />}
        {activeTab === 'studio' && <VideoStudio setActiveTab={setActiveTab} />}
        {activeTab === 'gemini' && <GeminiCopilot />}
        {activeTab === 'analytics' && <Analytics />}
        {activeTab === 'history' && <History />}
        {activeTab === 'simulation' && <Simulation />}
      </main>

      {/* Footer */}
      <Footer setActiveTab={setActiveTab} />
    </div>
  );
}
