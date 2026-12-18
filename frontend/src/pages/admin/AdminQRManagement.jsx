/**
 * Admin QR Code Management
 * Generate URL-based QR codes for all hospital locations.
 * Each QR encodes: https://your-domain/scan?loc=LOCATION_CODE&role=auto
 * Phone camera scans → opens website → sets from/to → A* route.
 */
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, Download, RefreshCw, CheckCircle, Loader, ArrowLeft, Search, Printer } from 'lucide-react';
import { getLocations } from '../../api/locations';
import api from '../../api/axios';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const BASE_URL = window.location.origin;

function buildScanUrl(locationCode, role = 'auto') {
  return `${BASE_URL}/scan?loc=${encodeURIComponent(locationCode)}&role=${role}`;
}

export default function AdminQRManagement() {
  const [locations, setLocations]   = useState([]);
  const [qrcodes, setQrcodes]       = useState({});    // locationId → { imageUrl, generatedAt }
  const [loading, setLoading]       = useState(true);
  const [genAll, setGenAll]         = useState(false);
  const [search, setSearch]         = useState('');
  const [floorFilter, setFloorFilter] = useState('all');
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [locRes, qrRes] = await Promise.all([
        getLocations(),
        api.get('/qrcodes'),
      ]);
      setLocations(locRes.data.filter(l => l.type !== 'corridor'));

      // Map by location._id
      const map = {};
      for (const qr of (qrRes.data || [])) {
        if (qr.location?._id) map[qr.location._id] = qr;
      }
      setQrcodes(map);
    } catch { showToast('Failed to load data', 'error'); }
    finally { setLoading(false); }
  };

  const generateOne = async (loc) => {
    try {
      const res = await api.post(`/qrcodes/generate/${loc._id}`, { role: 'auto' });
      setQrcodes(prev => ({ ...prev, [loc._id]: res.data }));
      showToast(`QR generated for ${loc.name}`, 'success');
    } catch { showToast(`Failed to generate QR for ${loc.name}`, 'error'); }
  };

  const generateAll = async () => {
    setGenAll(true);
    try {
      const res = await api.post('/qrcodes/generate-all');
      showToast(`Generated ${res.data.generated} QR codes`, 'success');
      await load();
    } catch { showToast('Bulk generation failed', 'error'); }
    finally { setGenAll(false); }
  };

  const printAll = () => window.print();

  const filtered = locations.filter(l => {
    const matchSearch = !search || l.name.toLowerCase().includes(search.toLowerCase()) || l.code.toLowerCase().includes(search.toLowerCase());
    const matchFloor  = floorFilter === 'all' || String(l.floor) === floorFilter;
    return matchSearch && matchFloor;
  });

  const generatedCount = Object.keys(qrcodes).length;

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header" style={{ background: 'linear-gradient(135deg, #1a237e, #283593)' }}>
        <Link to="/admin" className="btn btn-sm btn-secondary" style={{ marginBottom: 12, display: 'inline-flex', gap: 6 }}>
          <ArrowLeft size={14} /> Back to Admin Hub
        </Link>
        <div className="adv-header__title"><QrCode size={22} /> QR Code Management</div>
        <div className="adv-header__sub">
          Generate URL-based QR codes for phone scanning. Each QR opens your website directly when scanned with any phone Camera app.
        </div>
      </div>

      <div className="adv-body">
        {/* How it works */}
        <div className="adv-notice adv-notice--info">
          <span className="adv-notice__icon">📱</span>
          <div>
            <strong>QR Code Format:</strong> Each QR encodes a URL like:
            <code style={{ display: 'block', background: 'rgba(21,101,192,0.1)', padding: '4px 10px', borderRadius: 6, marginTop: 6, fontSize: '0.82rem', wordBreak: 'break-all' }}>
              {BASE_URL}/scan?loc=LOCATION_CODE&amp;role=auto
            </code>
            When scanned with a phone Camera app → opens your website → automatically sets the starting or destination location → runs A* route calculation.
          </div>
        </div>

        {/* Stats + bulk actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 16 }}>
            <div className="adv-stat" style={{ '--sc': '#1565c0', minWidth: 120 }}>
              <div className="adv-stat__icon"><QrCode size={18} /></div>
              <div><span className="adv-stat__val">{generatedCount}</span><span className="adv-stat__label">Generated</span></div>
            </div>
            <div className="adv-stat" style={{ '--sc': '#2e7d32', minWidth: 120 }}>
              <div className="adv-stat__icon"><CheckCircle size={18} /></div>
              <div><span className="adv-stat__val">{locations.length}</span><span className="adv-stat__label">Locations</span></div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /> Refresh</button>
            <button className="btn btn-primary btn-sm" onClick={generateAll} disabled={genAll}>
              {genAll ? <><Loader size={13} className="qrsh__spin" /> Generating…</> : <><QrCode size={13} /> Generate All</>}
            </button>
            <button className="btn btn-sm btn-outline" onClick={printAll}><Printer size={13} /> Print All</button>
          </div>
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#90a4ae' }} />
            <input className="form-input" style={{ paddingLeft: 30, height: 36 }}
              placeholder="Search locations…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-select" style={{ width: 'auto', height: 36 }} value={floorFilter} onChange={e => setFloorFilter(e.target.value)}>
            <option value="all">All Floors</option>
            <option value="1">Floor 1</option><option value="2">Floor 2</option><option value="3">Floor 3</option>
          </select>
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /></div>
        ) : (
          <div className="adv-table-wrap">
            <table className="adv-table">
              <thead>
                <tr>
                  <th>Location</th>
                  <th>Code</th>
                  <th>Floor</th>
                  <th>Type</th>
                  <th>QR Code</th>
                  <th>Scan URL</th>
                  <th>Generated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(loc => {
                  const qr  = qrcodes[loc._id];
                  const url = buildScanUrl(loc.code, 'auto');
                  return (
                    <tr key={loc._id}>
                      <td><strong>{loc.name}</strong></td>
                      <td><code style={{ fontSize: '0.78rem', background: '#f0f4f8', padding: '2px 6px', borderRadius: 4 }}>{loc.code}</code></td>
                      <td>{loc.floor}</td>
                      <td><span className="badge badge-blue" style={{ fontSize: '0.72rem' }}>{loc.type}</span></td>

                      {/* QR image */}
                      <td style={{ textAlign: 'center' }}>
                        {qr?.imageUrl ? (
                          <img src={qr.imageUrl} alt={loc.name} width={56} style={{ borderRadius: 6, border: '2px solid #f0f4f8', display: 'block', margin: '0 auto' }} />
                        ) : (
                          <span style={{ color: '#bdbdbd', fontSize: '0.78rem' }}>Not generated</span>
                        )}
                      </td>

                      {/* Scan URL */}
                      <td style={{ maxWidth: 200 }}>
                        <code style={{ fontSize: '0.68rem', color: '#546e7a', wordBreak: 'break-all', display: 'block' }}>
                          {`/scan?loc=${loc.code}&role=auto`}
                        </code>
                      </td>

                      {/* Generated date */}
                      <td style={{ fontSize: '0.75rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>
                        {qr ? new Date(qr.generatedAt).toLocaleDateString() : '—'}
                      </td>

                      {/* Actions */}
                      <td>
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button className="btn btn-sm btn-primary" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => generateOne(loc)}>
                            <QrCode size={12} /> {qr ? 'Regen' : 'Generate'}
                          </button>
                          {qr?.imageUrl && (
                            <a className="btn btn-sm btn-outline" style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                              href={qr.imageUrl} download={`qr-${loc.code}.png`}>
                              <Download size={12} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Instructions */}
        <div className="adv-notice adv-notice--demo" style={{ marginTop: 20 }}>
          <span className="adv-notice__icon">🖨️</span>
          <div>
            <strong>How to Print and Use:</strong>
            <ol style={{ marginTop: 6, paddingLeft: 16, lineHeight: 1.8, fontSize: '0.85rem' }}>
              <li>Click <strong>Generate All</strong> to create QR codes for all locations.</li>
              <li>Download individual QR images using the ⬇ button.</li>
              <li>Print and place each QR code at the corresponding hospital room entrance.</li>
              <li>Visitors scan with their phone Camera app → website opens → location is set automatically.</li>
              <li>First scan sets the <strong>Starting Location</strong>, second scan sets the <strong>Destination</strong>.</li>
              <li>A* route is calculated automatically after both scans.</li>
            </ol>
          </div>
        </div>

        {/* Print styles notice */}
        <div className="adv-notice adv-notice--info" style={{ marginTop: 10 }}>
          <span className="adv-notice__icon">💡</span>
          <span>These QR codes work with <strong>any Android or iPhone default Camera app</strong>. No third-party QR scanner app is needed. The URL format is compatible with all modern phone browsers (Chrome, Safari).</span>
        </div>
      </div>
    </div>
  );
}
