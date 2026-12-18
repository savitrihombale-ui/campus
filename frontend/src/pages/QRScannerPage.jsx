import React, { useRef, useState, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import QRCode from 'qrcode';
import { QrCode, Camera, Download, ScanLine } from 'lucide-react';
import { getLocations } from '../api/locations';
import { scanQR } from '../api/qrcodes';
import { submitPosition } from '../api/positions';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { getVisitorSessionId } from '../utils/helpers';
import './QRScannerPage.css';

export default function QRScannerPage() {
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState('');
  const [locations, setLocations] = useState([]);
  const [genCode, setGenCode] = useState('');
  const [genQR, setGenQR] = useState('');
  const [cameraError, setCameraError] = useState(false);
  const { user } = useAuth();
  const { setSelectedFrom, setCurrentFloor } = useNavigation();

  useEffect(() => {
    getLocations().then(r => setLocations(r.data)).catch(() => {});
    return () => { stopScan(); };
  }, []);

  const startScan = async () => {
    setError(''); setScanResult(null); setCameraError(false);
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          await stopScan();
          handleDecoded(decodedText);
        },
        () => {} // ignore per-frame errors
      );
      setScanning(true);
    } catch (e) {
      setCameraError(true);
      setError('Camera access not available. Use the manual code entry below or the QR Generator instead.');
    }
  };

  const stopScan = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch { }
      scannerRef.current = null;
      setScanning(false);
    }
  };

  const handleDecoded = async (decodedText) => {
    try {
      const res = await scanQR(decodedText);
      setScanResult(res.data.location);
      setSelectedFrom(res.data.location.code);
      setCurrentFloor(res.data.location.floor);
      submitPosition({
        visitorId: getVisitorSessionId(user),
        locationCode: res.data.location.code,
        method: 'qr',
      }).catch(() => {});
    } catch {
      setError('QR code not recognized. Make sure it is a Campus Navigator location QR code.');
    }
  };

  const handleManualEntry = (code) => {
    const loc = locations.find(l => l.code === code);
    if (loc) {
      setScanResult(loc);
      setSelectedFrom(loc.code);
      setCurrentFloor(loc.floor);
      submitPosition({
        visitorId: getVisitorSessionId(user),
        locationCode: loc.code,
        method: 'qr',
      }).catch(() => {});
    }
  };

  const handleGenerate = async () => {
    if (!genCode) return;
    const loc = locations.find(l => l.code === genCode);
    if (!loc) return;
    const qrData = JSON.stringify({ locationCode: loc.code, locationName: loc.name, floor: loc.floor });
    const url = await QRCode.toDataURL(qrData, { width: 240, margin: 2, color: { dark: '#0a1628', light: '#ffffff' } });
    setGenQR(url);
  };

  return (
    <div className="qr-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">📱 QR Position Finder</div>
          <div className="page-header-subtitle">Scan QR codes at hospital locations to identify your position</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="qr-layout">
            {/* Scanner */}
            <div className="qr-card">
              <h3 className="qr-card__title"><ScanLine size={20} /> Scan QR Code</h3>
              <p className="qr-card__desc">
                Point your camera at any QR code posted on hospital room signs to identify your current location.
              </p>

              <div id="qr-reader" className={`qr-reader${scanning ? ' qr-reader--active' : ''}`} />

              {scanning && <div className="qr-scanning">🔄 Scanning... hold steady</div>}

              <div className="qr-actions">
                {!scanning ? (
                  <button className="btn btn-primary" onClick={startScan}>
                    <Camera size={18} /> Start Camera Scan
                  </button>
                ) : (
                  <button className="btn btn-danger" onClick={stopScan}>Stop Scanning</button>
                )}
              </div>

              {error && <div className="alert alert-error">{error}</div>}
              {cameraError && <div className="alert alert-info">💡 Tip: camera access requires HTTPS or localhost.</div>}

              {/* Manual fallback */}
              <div className="qr-manual">
                <label className="form-label">Manual Location Entry</label>
                <select className="form-select" value={scanResult?.code || ''} onChange={e => handleManualEntry(e.target.value)}>
                  <option value="">— Select location manually —</option>
                  {locations.map(l => <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>)}
                </select>
              </div>

              {scanResult && (
                <div className="alert alert-success qr-found">
                  ✅ <strong>Location identified:</strong> {scanResult.name}, Floor {scanResult.floor}
                  <a href="/map" className="btn btn-sm btn-primary" style={{ marginLeft: 'auto' }}>Start Navigation →</a>
                </div>
              )}
            </div>

            {/* Generator */}
            <div className="qr-card">
              <h3 className="qr-card__title"><QrCode size={20} /> Generate QR Code</h3>
              <p className="qr-card__desc">
                Create a QR code for any hospital location. Admins can print these and place them on room signs.
              </p>

              <div className="form-group">
                <label className="form-label">Select Location</label>
                <select className="form-select" value={genCode} onChange={e => setGenCode(e.target.value)}>
                  <option value="">— Choose location —</option>
                  {locations.map(l => <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>)}
                </select>
              </div>

              <button className="btn btn-primary" onClick={handleGenerate} disabled={!genCode}>
                <QrCode size={18} /> Generate QR Code
              </button>

              {genQR && (
                <div className="qr-gen-result">
                  <img src={genQR} alt="Generated QR Code" />
                  <a className="btn btn-outline btn-sm" href={genQR} download="location-qr.png">
                    <Download size={16} /> Download
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
