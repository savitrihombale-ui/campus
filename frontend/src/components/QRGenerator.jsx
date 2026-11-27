import React, { useState } from 'react';
import { QrCode, Download, RefreshCw } from 'lucide-react';
import QRCode from 'qrcode';

/**
 * Generates a QR code for any data string or object
 * Props:
 *  - data: string or object to encode
 *  - label: display label
 *  - size: pixel size (default 240)
 */
export default function QRGenerator({ data, label, size = 240 }) {
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!data) return;
    setLoading(true);
    try {
      const payload = typeof data === 'string' ? data : JSON.stringify(data);
      const url = await QRCode.toDataURL(payload, {
        width: size,
        margin: 2,
        color: { dark: '#0a1628', light: '#ffffff' },
      });
      setQrUrl(url);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  return (
    <div className="qr-generator">
      {!qrUrl ? (
        <button className="btn btn-outline" onClick={generate} disabled={!data || loading}>
          <QrCode size={16} /> {loading ? 'Generating...' : 'Generate QR Code'}
        </button>
      ) : (
        <div className="qr-generator__result">
          <img src={qrUrl} alt={label || 'QR Code'} />
          {label && <p className="qr-generator__label">{label}</p>}
          <div className="qr-generator__actions">
            <a className="btn btn-sm btn-primary" href={qrUrl} download={`${label || 'qr'}.png`}>
              <Download size={14} /> Download
            </a>
            <button className="btn btn-sm btn-outline" onClick={generate}>
              <RefreshCw size={14} /> Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
