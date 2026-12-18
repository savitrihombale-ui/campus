import api from './axios';
export const getElevators         = ()        => api.get('/elevators');
export const createElevator       = (data)    => api.post('/elevators', data);
export const updateElevator       = (id,data) => api.put(`/elevators/${id}`, data);
export const deleteElevator       = (id)      => api.delete(`/elevators/${id}`);
export const getPublicElevators   = ()        => api.get('/elevators/public');
