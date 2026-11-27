import api from './axios';

export const getFacilities = (params) => api.get('/facilities', { params });
export const getNearestFacility = (fromCode, type, wheelchair) =>
  api.get('/facilities/nearest', { params: { fromCode, type, wheelchair } });
export const createFacility = (data) => api.post('/facilities', data);
export const updateFacility = (id, data) => api.put(`/facilities/${id}`, data);
export const deleteFacility = (id) => api.delete(`/facilities/${id}`);
