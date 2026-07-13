import axios from 'axios';

// Create axios instance pointing to the proxy/backend API base
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to inject JWT bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('mediflow_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle unauthorized alerts
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('mediflow_token');
      localStorage.removeItem('mediflow_role');
      // Redirect to landing
      window.location.hash = '#/';
    }
    return Promise.reject(error);
  }
);

export default api;
