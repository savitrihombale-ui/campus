import api from './axios';
export const getRisks        = (params) => api.get('/risks', { params });
export const getRiskSummary  = ()       => api.get('/risks/summary');
export const createRisk      = (data)   => api.post('/risks', data);
export const updateRisk      = (id,data)=> api.put(`/risks/${id}`, data);
export const deleteRisk      = (id)     => api.delete(`/risks/${id}`);
export const autoAnalyzeRisks= ()       => api.post('/risks/auto-analyze');
