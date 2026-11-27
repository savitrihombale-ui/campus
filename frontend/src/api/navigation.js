import api from './axios';

export const findAstarPath = (data) => api.post('/navigation/astar', data);
export const findMultiPath = (data) => api.post('/navigation/multi', data);
export const saveHistory = (data) => api.post('/navigation/history', data);
export const getHistory = () => api.get('/navigation/history');
