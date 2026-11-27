import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send } from 'lucide-react';
import { submitContact } from '../api/contact';
import './Contact.css';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [apiError, setApiError] = useState('');

  const setField = (k, v) => {
    setForm(f => ({ ...f, [k]: v }));
    setErrors(e => ({ ...e, [k]: '' }));
    setApiError('');
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Valid email is required';
    if (!form.subject.trim()) e.subject = 'Subject is required';
    if (form.message.trim().length < 10)
      e.message = 'Message must be at least 10 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setLoading(true);
    try {
      await submitContact(form);
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      const msg =
        err.response?.data?.errors?.[0]?.msg ||
        err.response?.data?.message ||
        'Failed to send message. Please try again.';
      setApiError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="contact page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">✉️ Contact Us</div>
          <div className="page-header-subtitle">
            We're here to help with any questions or feedback
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="contact__layout">
            {/* Info panel */}
            <div className="contact__info">
              <div className="contact__item">
                <MapPin size={20} />
                <div>
                  <strong>Address</strong>
                  <p>123 Medical Campus Road, Bengaluru, Karnataka 560001</p>
                </div>
              </div>
              <div className="contact__item">
                <Phone size={20} />
                <div>
                  <strong>Phone</strong>
                  <p>+91 80 1234 5678</p>
                </div>
              </div>
              <div className="contact__item">
                <Mail size={20} />
                <div>
                  <strong>Email</strong>
                  <p>info@hospitalnavigator.demo</p>
                </div>
              </div>
              <div className="contact__item">
                <Clock size={20} />
                <div>
                  <strong>Visiting Hours</strong>
                  <p>Mon–Sat: 8:00 AM – 8:00 PM<br />Sunday: Emergency only</p>
                </div>
              </div>
              <div className="contact__emergency">
                🚨 <strong>Emergency: 112</strong><br />24/7 Emergency Room access
              </div>
            </div>

            {/* Form panel */}
            <div className="contact__form card" style={{ padding: 28 }}>
              <h3>Send us a Message</h3>

              {sent && (
                <div className="alert alert-success">
                  ✅ Message sent successfully! We'll get back to you soon.
                </div>
              )}

              {apiError && (
                <div className="alert alert-error">{apiError}</div>
              )}

              {!sent && (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="form-group">
                    <label className="form-label">Name *</label>
                    <input
                      className={`form-input${errors.name ? ' error' : ''}`}
                      value={form.name}
                      onChange={e => setField('name', e.target.value)}
                      placeholder="Your full name"
                      disabled={loading}
                    />
                    {errors.name && <div className="form-error">{errors.name}</div>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Email *</label>
                    <input
                      className={`form-input${errors.email ? ' error' : ''}`}
                      type="email"
                      value={form.email}
                      onChange={e => setField('email', e.target.value)}
                      placeholder="your@email.com"
                      disabled={loading}
                    />
                    {errors.email && <div className="form-error">{errors.email}</div>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Subject *</label>
                    <input
                      className={`form-input${errors.subject ? ' error' : ''}`}
                      value={form.subject}
                      onChange={e => setField('subject', e.target.value)}
                      placeholder="Message subject"
                      disabled={loading}
                    />
                    {errors.subject && <div className="form-error">{errors.subject}</div>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Message *</label>
                    <textarea
                      className={`form-textarea${errors.message ? ' error' : ''}`}
                      value={form.message}
                      onChange={e => setField('message', e.target.value)}
                      placeholder="Your message (minimum 10 characters)..."
                      rows={5}
                      disabled={loading}
                    />
                    {errors.message && <div className="form-error">{errors.message}</div>}
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={loading}
                  >
                    {loading ? (
                      <><div className="spinner" style={{ width: 18, height: 18 }} /> Sending...</>
                    ) : (
                      <><Send size={16} /> Send Message</>
                    )}
                  </button>
                </form>
              )}

              {sent && (
                <button
                  className="btn btn-outline"
                  style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}
                  onClick={() => setSent(false)}
                >
                  Send another message
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
