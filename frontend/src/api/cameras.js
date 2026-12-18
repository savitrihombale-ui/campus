import api from './axios';
export const getCameras         = ()        => api.get('/cameras');
export const createCamera       = (data)    => api.post('/cameras', data);
export const updateCamera       = (id,data) => api.put(`/cameras/${id}`, data);
export const deleteCamera       = (id)      => api.delete(`/cameras/${id}`);
export const reportCameraCount  = (id,data) => api.post(`/cameras/${id}/report`, data);
