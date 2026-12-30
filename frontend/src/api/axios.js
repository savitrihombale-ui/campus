import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hcn_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally (preserve localStorage demo sessions when backend auth middleware rejects demo tokens)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const token = localStorage.getItem('hcn_token');
    if (err.response?.status === 401 && !(token && token.startsWith('local-demo-'))) {
      localStorage.removeItem('hcn_token');
      localStorage.removeItem('hcn_user');
    }
    return Promise.reject(err);
  }
);

export default api;
