import api from './axios';

export const getQRCodes = () => api.get('/qrcodes');
export const generateQR = (locationId) => api.post(`/qrcodes/generate/${locationId}`);
export const scanQR = (qrData) => api.post('/qrcodes/scan', { qrData });
