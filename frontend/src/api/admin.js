import api from './axios';

export const getAdminStats = () => api.get('/admin/stats');
export const getAdminAnalytics = () => api.get('/admin/analytics');
export const getAdminNotifications = () => api.get('/admin/notifications');
export const getActivity = () => api.get('/admin/activity');
export const getUsers = () => api.get('/admin/users');
export const updateUserRole = (id, role) => api.put(`/admin/users/${id}/role`, { role });
export const getPathways = () => api.get('/pathways');
export const blockPathway = (id) => api.post(`/pathways/${id}/block`);
export const unblockPathway = (id) => api.post(`/pathways/${id}/unblock`);
export const getDepartments = () => api.get('/departments');
