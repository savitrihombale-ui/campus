// Shared helpers

export const getLocationColor = (type) => {
  switch (type) {
    case 'emergency':
    case 'first-aid':
    case 'icu':
      return { fill: '#ffcdd2', stroke: '#d32f2f', text: '#b71c1c' };
    case 'elevator':
      return { fill: '#e1f5fe', stroke: '#0288d1', text: '#01579b' };
    case 'stairs':
      return { fill: '#eceff1', stroke: '#78909c', text: '#455a64' };
    case 'washroom':
      return { fill: '#e0f2f1', stroke: '#00897b', text: '#004d40' };
    case 'pharmacy':
    case 'laboratory':
    case 'bloodbank':
      return { fill: '#e0f7fa', stroke: '#00acc1', text: '#006064' };
    case 'cafeteria':
    case 'atm':
      return { fill: '#fff3e0', stroke: '#fb8c00', text: '#e65100' };
    case 'reception':
    case 'registration':
    case 'entrance':
    case 'waiting':
      return { fill: '#e3f2fd', stroke: '#1565c0', text: '#0d47a1' };
    case 'radiology':
    case 'xray':
    case 'ctscan':
    case 'mri':
    case 'operation-theater':
      return { fill: '#ede7f6', stroke: '#5e35b1', text: '#4527a0' };
    case 'physiotherapy':
      return { fill: '#f1f8e9', stroke: '#689f38', text: '#33691e' };
    default:
      return { fill: '#e8eaf6', stroke: '#3949ab', text: '#1a237e' }; // rooms, offices
  }
};

export const getLocationIcon = (type) => {
  const icons = {
    emergency: '⚠️', icu: '❤️', pharmacy: '💊', laboratory: '🔬', radiology: 'X',
    elevator: '🛗', stairs: '🪜', washroom: '🚻', cafeteria: '☕', atm: '💳',
    bloodbank: '🩸', entrance: '🏥', reception: '🛎️', waiting: '🪑',
    'first-aid': '🩹', registration: '📝', 'operation-theater': '🏥',
  };
  return icons[type] || '📍';
};

export const floorName = (floor) => {
  const names = { 1: 'Ground Floor (Floor 1)', 2: 'First Floor (Floor 2)', 3: 'Second Floor (Floor 3)' };
  return names[floor] || `Floor ${floor}`;
};

export const formatTime = (minutes) => {
  if (minutes < 1) return '< 1 min';
  return `${Math.round(minutes)} min`;
};

export const formatDate = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export const validatePassword = (pw) => pw.length >= 8;
export const validateRequired = (val) => val && val.trim().length > 0;

export const API_BASE = '/api';

export const getVisitorSessionId = (user) => {
  let tabId = sessionStorage.getItem('hcn_visitor_tab_id');
  if (!tabId) {
    tabId = Math.random().toString(36).substring(2, 6).toUpperCase();
    sessionStorage.setItem('hcn_visitor_tab_id', tabId);
  }
  const prefix = user?.name ? user.name.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '') : 'Visitor';
  return `${prefix}-${tabId}`;
};
