import api from './axios';

export const getFloors = () => api.get('/floors');
export const createFloor = (data) => api.post('/floors', data);
export const updateFloor = (id, data) => api.put(`/floors/${id}`, data);
export const deleteFloor = (id) => api.delete(`/floors/${id}`);
