import api from './axios';

export const getPathways = () => api.get('/pathways');
export const createPathway = (data) => api.post('/pathways', data);
export const updatePathway = (id, data) => api.put(`/pathways/${id}`, data);
export const deletePathway = (id) => api.delete(`/pathways/${id}`);
export const blockPathway = (id) => api.post(`/pathways/${id}/block`);
export const unblockPathway = (id) => api.post(`/pathways/${id}/unblock`);
