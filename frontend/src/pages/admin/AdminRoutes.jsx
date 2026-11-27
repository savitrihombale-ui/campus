import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, RefreshCw } from 'lucide-react';
import { getPathways, blockPathway, unblockPathway, createPathway, updatePathway, deletePathway } from '../../api/pathways';
import { useToastContext } from '../../context/ToastContext';

export default function AdminRoutes() {
  const [pathways, setPathways] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try { setPathways((await getPathways()).data); }
    catch { showToast('Failed to load pathways', 'error'); }
    finally { setLoading(false); }
  };

  const toggleBlock = async (pw) => {
    try {
      if (pw.blocked) await unblockPathway(pw._id);
      else await blockPathway(pw._id);
      setPathways(ps => ps.map(p => p._id === pw._id ? { ...p, blocked: !pw.blocked } : p));
      showToast(pw.blocked ? '✅ Pathway unblocked' : '🚫 Pathway blocked — A* will reroute', pw.blocked ? 'success' : 'warning');
    } catch { showToast('Failed to update pathway', 'error'); }
  };

  const deletePw = async (id) => {
    if (!window.confirm('Delete this pathway?')) return;
    try {
      await deletePathway(id);
      setPathways(ps => ps.filter(p => p._id !== id));
      showToast('Pathway deleted', 'info');
    } catch { showToast('Failed to delete', 'error'); }
  };

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">🛤️ Route Management</div>
          <div className="page-header-subtitle">Manage pathways and corridor access — changes immediately affect A* routing</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          <div className="alert alert-info" style={{marginBottom: 16}}>
            ⚠️ <strong>Warning:</strong> Blocking a pathway immediately affects A* routing — all future route requests will automatically avoid blocked paths.
          </div>
          <div className="admin__toolbar">
            <h3>Pathways ({pathways.length})</h3>
            <div style={{display: 'flex', gap: 8}}>
              <span className="badge badge-red">{pathways.filter(p => p.blocked).length} blocked</span>
              <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
            </div>
          </div>
          {loading ? <div className="loading-container"><div className="spinner" /></div> : (
            <div className="admin__table-wrap">
              <table className="admin__table">
                <thead><tr><th>From</th><th>To</th><th>Distance</th><th>Type</th><th>Accessible</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {pathways.map(pw => (
                    <tr key={pw._id} className={pw.blocked ? 'admin__row--blocked' : ''}>
                      <td>{pw.from?.name || pw.from}</td>
                      <td>{pw.to?.name || pw.to}</td>
                      <td>{pw.distance}m</td>
                      <td><span className="badge badge-blue" style={{fontSize: '0.72rem'}}>{pw.type}</span></td>
                      <td>{pw.accessible ? '♿ Yes' : '🚫 No'}</td>
                      <td><span className={`badge ${pw.blocked ? 'badge-red' : 'badge-green'}`}>{pw.blocked ? '🚫 Blocked' : '✅ Open'}</span></td>
                      <td>
                        <button className={`btn btn-sm ${pw.blocked ? 'btn-success' : 'btn-danger'}`} onClick={() => toggleBlock(pw)}>
                          {pw.blocked ? 'Unblock' : 'Block'}
                        </button>
                        <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => deletePw(pw._id)} style={{marginLeft: 6}}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
