import api from './axios';

export const getCrowdReports = (params) => api.get('/crowd', { params });
export const getMyCrowdReports = () => api.get('/crowd/my-reports');
export const getCrowdPrediction = () => api.get('/crowd/prediction');
export const submitCrowdReport = (data) => {
  if (data instanceof FormData) {
    return api.post('/crowd', data, { headers: { 'Content-Type': 'multipart/form-data' } });
  }
  return api.post('/crowd', data);
};
export const updateCrowdReportStatus = (id, data) => api.put(`/crowd/${id}/status`, data);
export const deleteCrowdReport = (id) => api.delete(`/crowd/${id}`);
export const getCrowdAvoidRoute = (data) => api.post('/crowd/avoid-route', data);
export const fixStuckCrowdStatuses = () => api.post('/crowd/fix-stuck-statuses');
