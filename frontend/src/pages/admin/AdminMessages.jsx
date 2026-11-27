import React, { useState, useEffect } from 'react';
import { Search, Eye, MessageSquare, Trash2, RefreshCw } from 'lucide-react';
import { getMessages, updateMessageStatus, deleteMessage } from '../../api/contact';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';

export default function AdminMessages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msgSearch, setMsgSearch] = useState('');
  const [msgFilter, setMsgFilter] = useState('all');
  const [msgSort, setMsgSort] = useState('newest');
  const [viewMsg, setViewMsg] = useState(null);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (msgFilter !== 'all') params.status = msgFilter;
      params.sort = msgSort;
      setMessages((await getMessages(params)).data);
    } catch { showToast('Failed to load messages', 'error'); }
    finally { setLoading(false); }
  };

  const handleStatus = async (id, status) => {
    try {
      const updated = await updateMessageStatus(id, status);
      setMessages(ms => ms.map(m => m._id === id ? updated.data : m));
      if (viewMsg?._id === id) setViewMsg(updated.data);
      showToast(`Message marked as ${status}`, 'success');
    } catch { showToast('Failed to update status', 'error'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this message permanently?')) return;
    try {
      await deleteMessage(id);
      setMessages(ms => ms.filter(m => m._id !== id));
      if (viewMsg?._id === id) setViewMsg(null);
      showToast('Message deleted', 'info');
    } catch { showToast('Failed to delete message', 'error'); }
  };

  const filtered = messages.filter(m => {
    if (!msgSearch) return true;
    const q = msgSearch.toLowerCase();
    return m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q) || m.subject?.toLowerCase().includes(q);
  });

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">✉️ Contact Messages</div>
          <div className="page-header-subtitle">View and manage user contact submissions</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          <div className="admin__toolbar">
            <h3>Inbox ({messages.length} messages)</h3>
            <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
          </div>
          <div className="admin__msg-filters">
            <div className="admin__msg-search">
              <Search size={15} />
              <input className="form-input" placeholder="Search by name, email or subject..." value={msgSearch} onChange={e => setMsgSearch(e.target.value)} style={{paddingLeft: 32}} />
            </div>
            <select className="form-select" style={{width: 'auto'}} value={msgFilter} onChange={e => setMsgFilter(e.target.value)}>
              <option value="all">All Status</option>
              <option value="new">New</option>
              <option value="read">Read</option>
              <option value="replied">Replied</option>
            </select>
            <select className="form-select" style={{width: 'auto'}} value={msgSort} onChange={e => setMsgSort(e.target.value)}>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <button className="btn btn-sm btn-primary" onClick={load}>Apply</button>
          </div>
          {loading ? <div className="loading-container"><div className="spinner" /></div> : filtered.length === 0 ? (
            <div className="alert alert-info">No messages found.</div>
          ) : (
            <div className="admin__table-wrap">
              <table className="admin__table">
                <thead><tr><th>Name</th><th>Email</th><th>Subject</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {filtered.map(msg => (
                    <tr key={msg._id} className={msg.status === 'new' ? 'admin__row--new-msg' : ''}>
                      <td><strong>{msg.name}</strong></td>
                      <td style={{fontSize: '0.82rem'}}>{msg.email}</td>
                      <td>{msg.subject}</td>
                      <td style={{fontSize: '0.78rem', color: '#90a4ae', whiteSpace: 'nowrap'}}>{new Date(msg.submittedAt).toLocaleString()}</td>
                      <td>
                        <span className={`badge ${msg.status === 'new' ? 'badge-blue' : msg.status === 'read' ? 'badge-green' : 'badge-orange'}`}>
                          {msg.status === 'new' ? '🆕 New' : msg.status === 'read' ? '✅ Read' : '↩️ Replied'}
                        </span>
                      </td>
                      <td>
                        <button className="admin__icon-btn" title="View" onClick={() => { setViewMsg(msg); if (msg.status === 'new') handleStatus(msg._id, 'read'); }}><Eye size={15} /></button>
                        {msg.status !== 'replied' && <button className="admin__icon-btn" title="Mark replied" onClick={() => handleStatus(msg._id, 'replied')}><MessageSquare size={15} /></button>}
                        <button className="admin__icon-btn admin__icon-btn--danger" title="Delete" onClick={() => handleDelete(msg._id)}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <Modal isOpen={!!viewMsg} onClose={() => setViewMsg(null)} title={`Message from ${viewMsg?.name}`}>
        {viewMsg && (
          <div>
            <p><strong>Email:</strong> {viewMsg.email}</p>
            <p><strong>Subject:</strong> {viewMsg.subject}</p>
            <p><strong>Date:</strong> {new Date(viewMsg.submittedAt).toLocaleString()}</p>
            <p><strong>Status:</strong> {viewMsg.status}</p>
            <hr style={{margin: '12px 0'}} />
            <p style={{whiteSpace: 'pre-wrap'}}>{viewMsg.message}</p>
            <div style={{display: 'flex', gap: 8, marginTop: 16}}>
              {viewMsg.status !== 'replied' && <button className="btn btn-primary btn-sm" onClick={() => handleStatus(viewMsg._id, 'replied')}>Mark as Replied</button>}
              <button className="btn btn-danger btn-sm" onClick={() => handleDelete(viewMsg._id)}>Delete</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
