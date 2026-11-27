import api from './axios';

export const submitContact = (data) => api.post('/contact', data);
export const getMessages = (params) => api.get('/contact', { params });
export const updateMessageStatus = (id, status) => api.put(`/contact/${id}/status`, { status });
export const deleteMessage = (id) => api.delete(`/contact/${id}`);
