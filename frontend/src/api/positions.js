import api from './axios';
export const submitPosition       = (data)       => api.post('/positions', data);
export const getActivePositions   = ()           => api.get('/positions/active');
export const getVisitorPosition   = (visitorId)  => api.get(`/positions/visitor/${visitorId}`);
export const deleteExpiredPositions = ()         => api.delete('/positions/expired');
