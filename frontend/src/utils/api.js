import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

export const api = {

  checkHealth: async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/health`, { timeout: 3000 });
      return res.data;
    } catch {
      return { status: 'offline', gemini_api_active: false };
    }
  },

  processFrame: async (videoName = 'sample_foggy_railway.mp4', imageB64 = null, speed = 68.5) => {
    const res = await axios.post(`${API_BASE_URL}/process`, {
      video_name:    videoName,
      image_b64:     imageB64,
      current_speed: speed,
    });
    return res.data;
  },

  analyzeTelemetry: async (telemetry) => {
    const res = await axios.post(`${API_BASE_URL}/analyze`, telemetry);
    return res.data;
  },

  getHistory: async (risk = null, search = null, limit = 100) => {
    try {
      const params = { limit };
      if (risk)   params.risk   = risk;
      if (search) params.search = search;
      const res = await axios.get(`${API_BASE_URL}/history`, { params });
      return Array.isArray(res.data) ? res.data : [];
    } catch (e) {
      console.error('Get history API error', e);
      return [];
    }
  },

  getDashboardStats: async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/dashboard`);
      return res.data;
    } catch (e) {
      console.error('Dashboard stats API error', e);
      return null;
    }
  },

  getSimulation: async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/simulate`);
      return res.data;
    } catch (e) {
      console.error('Simulation API error', e);
      return null;
    }
  },

  uploadVideo: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await axios.post(`${API_BASE_URL}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000, // 60s for large files
    });
    return res.data; // expects { filename, status, path }
  },

  getSamples: async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/sample-list`);
      return res.data;
    } catch (e) {
      console.error('getSamples API error', e);
      return { samples: ['test_pattern', 'webcam'] };
    }
  },

};
