import api from './axios';

export const startSession  = (data) => api.post('/sessions/start', data);
export const updateSession = (data) => api.put('/sessions/update', data);
export const endSession    = (data) => api.post('/sessions/end', data);
export const getActiveSessions = () => api.get('/sessions/active');
export const getSessionCount   = () => api.get('/sessions/count');
