// Temporary academic demonstration authentication using browser localStorage.
// Note: Client-side localStorage auth is for demo use only and is not production-secure.

const USERS_STORAGE_KEY = 'hcn_registered_users';
const CURRENT_USER_KEY = 'hcn_user';

const DEMO_USERS = [
  {
    id: 'demo-admin-1',
    name: 'Admin User',
    email: 'admin@hospital.com',
    password: 'Admin@123',
    phone: '9876543210',
    role: 'admin',
    staffId: 'ADM-001',
  },
  {
    id: 'demo-staff-1',
    name: 'Dr. Meera Staff',
    email: 'staff@hospital.com',
    password: 'Staff@123',
    phone: '9876543213',
    role: 'staff',
    staffId: 'STF-1001',
  },
  {
    id: 'demo-security-1',
    name: 'Vikram Security',
    email: 'security@hospital.com',
    password: 'Security@123',
    phone: '9876543214',
    role: 'security',
    staffId: 'SEC-2001',
  },
  {
    id: 'demo-user-1',
    name: 'John Patient',
    email: 'john@example.com',
    password: 'Patient@123',
    phone: '9876543211',
    role: 'user',
    staffId: '',
  },
  {
    id: 'demo-user-2',
    name: 'Priya Visitor',
    email: 'priya@example.com',
    password: 'Visitor@123',
    phone: '9876543212',
    role: 'user',
    staffId: '',
  },
];

function createAuthError(message, status = 400) {
  const err = new Error(message);
  err.response = { status, data: { message } };
  return err;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role || 'user',
    staffId: user.staffId || '',
  };
}

function getStoredUsers() {
  const raw = localStorage.getItem(USERS_STORAGE_KEY);
  if (raw === null) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEMO_USERS));
    return [...DEMO_USERS];
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fall back to demo users if storage was corrupted
  }
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEMO_USERS));
  return [...DEMO_USERS];
}

function saveStoredUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

export const registerUser = async (data) => {
  const name = String(data?.name || '').trim();
  const email = String(data?.email || '').trim().toLowerCase();
  const password = String(data?.password || '');
  const phone = String(data?.phone || '').trim();
  const allowedRoles = ['user', 'staff', 'security'];
  const role = allowedRoles.includes(data?.role) ? data.role : 'user';
  const staffId = role === 'user' ? '' : String(data?.staffId || '').trim();

  if (!name) throw createAuthError('Name is required');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createAuthError('Valid email required');
  }
  if (!password) throw createAuthError('Password is required');
  if ((role === 'staff' || role === 'security') && !staffId) {
    throw createAuthError('Staff/Security ID is required for Staff and Security accounts');
  }

  const users = getStoredUsers();
  const exists = users.some((u) => String(u.email || '').toLowerCase() === email);
  if (exists) {
    throw createAuthError('Email already registered');
  }

  const newUser = {
    id: `local-${Date.now()}`,
    name,
    email,
    password,
    phone,
    role,
    staffId,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveStoredUsers(users);

  return {
    data: {
      token: `local-demo-token-${newUser.id}`,
      user: sanitizeUser(newUser),
    },
  };
};

export const loginUser = async (data) => {
  const email = String(data?.email || '').trim().toLowerCase();
  const password = String(data?.password || '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createAuthError('Valid email required');
  }
  if (!password) throw createAuthError('Password required');

  const users = getStoredUsers();
  const matched = users.find(
    (u) => String(u.email || '').toLowerCase() === email && u.password === password
  );

  if (!matched) {
    throw createAuthError('Invalid credentials', 401);
  }

  return {
    data: {
      token: `local-demo-token-${matched.id}`,
      user: sanitizeUser(matched),
    },
  };
};

export const getProfile = async () => {
  const rawUser = localStorage.getItem(CURRENT_USER_KEY);
  if (!rawUser) {
    throw createAuthError('Not authenticated', 401);
  }

  let currentUser;
  try {
    currentUser = JSON.parse(rawUser);
  } catch {
    throw createAuthError('Invalid session', 401);
  }

  const users = getStoredUsers();
  const matched = users.find(
    (u) =>
      (currentUser.id && u.id === currentUser.id) ||
      (currentUser.email && String(u.email || '').toLowerCase() === String(currentUser.email).toLowerCase())
  );

  return { data: sanitizeUser(matched || currentUser) };
};

export const updateProfile = async (data) => {
  const rawUser = localStorage.getItem(CURRENT_USER_KEY);
  if (!rawUser) {
    throw createAuthError('Not authenticated', 401);
  }

  let currentUser;
  try {
    currentUser = JSON.parse(rawUser);
  } catch {
    throw createAuthError('Invalid session', 401);
  }

  const updatedFields = {
    name: data?.name !== undefined ? String(data.name).trim() : currentUser.name,
    phone: data?.phone !== undefined ? String(data.phone).trim() : (currentUser.phone || ''),
  };

  const users = getStoredUsers();
  let updatedUser = { ...currentUser, ...updatedFields };

  const idx = users.findIndex(
    (u) =>
      (currentUser.id && u.id === currentUser.id) ||
      (currentUser.email && String(u.email || '').toLowerCase() === String(currentUser.email).toLowerCase())
  );

  if (idx !== -1) {
    users[idx] = { ...users[idx], ...updatedFields };
    saveStoredUsers(users);
    updatedUser = sanitizeUser(users[idx]);
  }

  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
  return { data: updatedUser };
};
