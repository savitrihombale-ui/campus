import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, User, Mail, Phone, Lock } from 'lucide-react';
import { loginUser, registerUser } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Auth({ mode = 'login' }) {
  const [tab, setTab] = useState(mode); // 'login' | 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', confirmPassword: '', role: 'user', staffId: '' });
  const [errors, setErrors] = useState({});
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const validate = () => {
    const e = {};
    if (tab === 'register' && !form.name.trim()) e.name = 'Name is required';
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Valid email required';
    if (!form.password) e.password = 'Password is required';
    if (tab === 'register' && form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';
    if (tab === 'register' && (form.role === 'staff' || form.role === 'security') && !form.staffId.trim()) {
      e.staffId = 'Staff / Security ID is required';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const res = tab === 'login'
        ? await loginUser({ email: form.email, password: form.password })
        : await registerUser({
            name: form.name,
            email: form.email,
            password: form.password,
            phone: form.phone,
            role: form.role,
            staffId: form.role === 'user' ? '' : form.staffId.trim(),
          });
      login(res.data.token, res.data.user);
      navigate(res.data.user.role === 'admin' ? '/admin' : from, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Something went wrong. Please try again.';
      setApiError(msg);
    } finally {
      setLoading(false);
    }
  };

  const setField = (key, val) => { setForm(f => ({ ...f, [key]: val })); setErrors(e => ({ ...e, [key]: '' })); };

  return (
    <div className="auth-page page-wrapper">
      <div className="auth-container">
        <div className="auth-visual">
          <div className="auth-visual__content">
            <div className="auth-logo">
              <svg viewBox="0 0 48 48" width="56" height="56">
                <rect width="48" height="48" rx="14" fill="url(#authLogo)" />
                <path d="M24 10v28M10 24h28" stroke="white" strokeWidth="5" strokeLinecap="round" />
                <defs>
                  <linearGradient id="authLogo" x1="0" y1="0" x2="48" y2="48">
                    <stop stopColor="#1565c0" /><stop offset="1" stopColor="#42a5f5" />
                  </linearGradient>
                </defs>
              </svg>
              <div>
                <div className="auth-logo__title">Campus Navigator</div>
                <div className="auth-logo__sub">Smart Hospital Navigation</div>
              </div>
            </div>
            <h2>Navigate with Confidence</h2>
            <p>Your smart companion for hospital navigation using the A* shortest-path algorithm.</p>
            <ul className="auth-features">
              <li>🗺️ Interactive 3-floor hospital map</li>
              <li>🚨 Emergency room finder</li>
              <li>♿ Wheelchair accessible routes</li>
              <li>🎙️ Kannada & English voice guidance</li>
            </ul>
          </div>
        </div>

        <div className="auth-form-panel">
          <div className="auth-tabs">
            <button className={`auth-tab${tab === 'login' ? ' auth-tab--active' : ''}`} onClick={() => { setTab('login'); setErrors({}); setApiError(''); }}>Sign In</button>
            <button className={`auth-tab${tab === 'register' ? ' auth-tab--active' : ''}`} onClick={() => { setTab('register'); setErrors({}); setApiError(''); }}>Register</button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <h3 className="auth-form__title">{tab === 'login' ? 'Welcome back' : 'Create account'}</h3>
            <p className="auth-form__sub">{tab === 'login' ? 'Sign in to your account to continue' : 'Register to book appointments and save routes'}</p>

            {apiError && <div className="alert alert-error">{apiError}</div>}

            {tab === 'register' && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <div className="auth-input-wrapper">
                  <User size={18} className="auth-input-icon" />
                  <input className={`form-input auth-input${errors.name ? ' error' : ''}`} type="text" placeholder="Enter your full name" value={form.name} onChange={e => setField('name', e.target.value)} />
                </div>
                {errors.name && <div className="form-error">{errors.name}</div>}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="auth-input-wrapper">
                <Mail size={18} className="auth-input-icon" />
                <input className={`form-input auth-input${errors.email ? ' error' : ''}`} type="email" placeholder="your@email.com" value={form.email} onChange={e => setField('email', e.target.value)} />
              </div>
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>

            {tab === 'register' && (
              <div className="form-group">
                <label className="form-label">Phone (optional)</label>
                <div className="auth-input-wrapper">
                  <Phone size={18} className="auth-input-icon" />
                  <input className="form-input auth-input" type="tel" placeholder="Your phone number" value={form.phone} onChange={e => setField('phone', e.target.value)} />
                </div>
              </div>
            )}

            {tab === 'register' && (
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Account Type</label>
                  <select className="form-select" value={form.role} onChange={e => setField('role', e.target.value)}>
                    <option value="user">Visitor / Patient</option>
                    <option value="staff">Hospital Staff</option>
                    <option value="security">Hospital Security</option>
                  </select>
                </div>
                {(form.role === 'staff' || form.role === 'security') && (
                  <div className="form-group">
                    <label className="form-label">{form.role === 'security' ? 'Security ID *' : 'Staff ID *'}</label>
                    <input
                      className={`form-input${errors.staffId ? ' error' : ''}`}
                      type="text"
                      placeholder={form.role === 'security' ? 'e.g. SEC-2002' : 'e.g. STF-1002'}
                      value={form.staffId}
                      onChange={e => setField('staffId', e.target.value)}
                    />
                    {errors.staffId && <div className="form-error">{errors.staffId}</div>}
                  </div>
                )}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="auth-input-wrapper">
                <Lock size={18} className="auth-input-icon" />
                <input className={`form-input auth-input${errors.password ? ' error' : ''}`} type={showPass ? 'text' : 'password'} placeholder="Enter your password" value={form.password} onChange={e => setField('password', e.target.value)} />
                <button type="button" className="auth-toggle-pass" onClick={() => setShowPass(!showPass)}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <div className="form-error">{errors.password}</div>}
            </div>

            {tab === 'register' && (
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <div className="auth-input-wrapper">
                  <Lock size={18} className="auth-input-icon" />
                  <input className={`form-input auth-input${errors.confirmPassword ? ' error' : ''}`} type={showPass ? 'text' : 'password'} placeholder="Repeat password" value={form.confirmPassword} onChange={e => setField('confirmPassword', e.target.value)} />
                </div>
                {errors.confirmPassword && <div className="form-error">{errors.confirmPassword}</div>}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
              {loading ? <><div className="spinner" style={{ width: 18, height: 18 }} /> Processing...</> : tab === 'login' ? '🔐 Sign In' : '✅ Create Account'}
            </button>

            {tab === 'login' && (
              <div className="auth-hint">
                <strong>Demo credentials:</strong><br />
                Staff: staff@hospital.com / Staff@123<br />
                Security: security@hospital.com / Security@123
              </div>
            )}

            {tab === 'login' && (
              <div className="auth-demo-btns-only">
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: '#e65100', color: '#fff', flex: 1, justifyContent: 'center' }}
                  disabled={loading}
                  onClick={() => {
                    setField('email', 'admin@hospital.com');
                    setField('password', 'Admin@123');
                    setApiError('');
                    setErrors({});
                  }}
                >
                  🛡️ Admin Demo
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: '#1565c0', color: '#fff', flex: 1, justifyContent: 'center' }}
                  disabled={loading}
                  onClick={() => {
                    setField('email', 'john@example.com');
                    setField('password', 'Patient@123');
                    setApiError('');
                    setErrors({});
                  }}
                >
                  👤 User Demo
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
