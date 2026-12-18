import api from './axios';

export const getMyNotifications = () => api.get('/notifications/my');
export const markNotificationRead = (id) => api.put(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.put('/notifications/read-all');
