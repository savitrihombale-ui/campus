import api from './axios';

export const startEmergency      = (data)      => api.post('/ward-emergency/start', data);
export const updateCaseStatus    = (id, data)  => api.put(`/ward-emergency/${id}/status`, data);
export const doctorAck           = (id, data)  => api.put(`/ward-emergency/${id}/doctor-ack`, data);
export const escalateCase        = (id)        => api.post(`/ward-emergency/${id}/escalate`);
export const addInstruction      = (id, text)  => api.post(`/ward-emergency/${id}/instruction`, { text });
export const recalcRoute         = (id, data)  => api.post(`/ward-emergency/${id}/route`, data);
export const getEmergencyCases   = (params)    => api.get('/ward-emergency', { params });
export const getEmergencyCase    = (id)        => api.get(`/ward-emergency/${id}`);
