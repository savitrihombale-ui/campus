import api from './axios';

export const getAppointments = () => api.get('/appointments');
export const createAppointment = (data) => api.post('/appointments', data);
export const cancelAppointment = (id) => api.put(`/appointments/${id}/cancel`);
