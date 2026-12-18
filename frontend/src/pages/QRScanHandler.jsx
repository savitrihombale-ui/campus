/**
 * QR Deep-Link Handler — /scan?loc=LOCATION_CODE&role=from|to|auto
 *
 * This page is opened by the phone's default Camera/QR scanner
 * when the user scans a printed hospital QR code.
 *
 * Logic:
 *   1. Read ?loc= and ?role= from the URL query string
 *   2. Validate the location code via the backend API
 *   3. Persist to localStorage (survives page reloads, browser back)
 *   4. Push location into NavigationContext (from / to)
 *   5. Redirect to /map to show the route (or /qr-nav if only one scan done)
 *
 * localStorage keys used:
 *   hcn_qr_from   — location code for starting point
 *   hcn_qr_from_name
 *   hcn_qr_to     — location code for destination
 *   hcn_qr_to_name
 */

import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, MapPin, Loader } from 'lucide-react';
import api from '../api/axios';
import { useNavigation } from '../context/NavigationContext';
import './QRScanHandler.css';

const LS_FROM      = 'hcn_qr_from';
const LS_FROM_NAME = 'hcn_qr_from_name';
const LS_TO        = 'hcn_qr_to';
const LS_TO_NAME   = 'hcn_qr_to_name';

export function clearQrSession() {
  localStorage.removeItem(LS_FROM);
  localStorage.removeItem(LS_FROM_NAME);
  localStorage.removeItem(LS_TO);
  localStorage.removeItem(LS_TO_NAME);
}

export function readQrSession() {
  return {
    fromCode: localStorage.getItem(LS_FROM) || '',
    fromName: localStorage.getItem(LS_FROM_NAME) || '',
    toCode:   localStorage.getItem(LS_TO)   || '',
    toName:   localStorage.getItem(LS_TO_NAME)   || '',
  };
}

export default function QRScanHandler() {
  const [searchParams]  = useSearchParams();
  const navigate        = useNavigate();
  const { setSelectedFrom, setSelectedTo, setCurrentFloor } = useNavigation();

  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMsg]   = useState('');
  const [subMsg, setSubMsg] = useState('');
  const [locInfo, setLocInfo] = useState(null);
  const [role, setRole]     = useState('');
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    const loc  = searchParams.get('loc');
    const role = searchParams.get('role') || 'auto';

    if (!loc) {
      setStatus('error');
      setMsg('Invalid QR code');
      setSubMsg('This QR code does not contain a valid location code. Please use the QR codes printed at hospital locations.');
      return;
    }

    // Validate location via API
    api.get(`/qrcodes/resolve/${encodeURIComponent(loc)}`)
      .then(res => {
        const location = res.data;
        setLocInfo(location);

        // Decide role
        const existing = readQrSession();
        let assignedRole = role;

        if (role === 'auto') {
          // If no FROM yet → this is FROM; else → TO
          assignedRole = existing.fromCode ? 'to' : 'from';
        }

        // Guard: prevent scanning the same location as both from and to
        if (assignedRole === 'to' && existing.fromCode === location.code) {
          setStatus('error');
          setMsg('Same location scanned twice');
          setSubMsg(`"${location.name}" is already set as your Starting Location. Please scan a different Destination QR code.`);
          return;
        }

        // Guard: if scanning FROM but TO already exists for a different from, clear session
        if (assignedRole === 'from') {
          clearQrSession();
        }

        setRole(assignedRole);

        // Persist
        if (assignedRole === 'from') {
          localStorage.setItem(LS_FROM,      location.code);
          localStorage.setItem(LS_FROM_NAME, location.name);
          setSelectedFrom(location.code);
          setCurrentFloor(location.floor);
          setMsg(`Starting Location Set`);
          setSubMsg(`📍 "${location.name}" (Floor ${location.floor}) saved as your starting point.`);
        } else {
          localStorage.setItem(LS_TO,      location.code);
          localStorage.setItem(LS_TO_NAME, location.name);
          setSelectedTo(location.code);
          setCurrentFloor(location.floor);
          setMsg(`Destination Set`);
          setSubMsg(`🏁 "${location.name}" (Floor ${location.floor}) saved as your destination.`);
        }

        setStatus('success');

        // Auto-redirect countdown
        let count = 3;
        const timer = setInterval(() => {
          count -= 1;
          setCountdown(count);
          if (count === 0) {
            clearInterval(timer);
            // Go to QR navigation page (always)
            navigate('/qr-nav', { replace: true });
          }
        }, 1000);

        return () => clearInterval(timer);
      })
      .catch(err => {
        const msg = err.response?.status === 404
          ? `Location code "${loc}" is not found in the hospital map database. Use only QR codes printed from the Admin panel.`
          : 'Could not connect to the hospital system. Please check your internet connection and try again.';
        setStatus('error');
        setMsg('QR Code Not Recognized');
        setSubMsg(msg);
      });
  }, []); // run once on mount

  return (
    <div className="qrsh">
      <div className="qrsh__card">
        {/* Logo */}
        <div className="qrsh__logo">
          <svg viewBox="0 0 48 48" width="52" height="52">
            <rect width="48" height="48" rx="13" fill="url(#qrshGrad)" />
            <path d="M24 10v28M10 24h28" stroke="white" strokeWidth="5.5" strokeLinecap="round" />
            <defs>
              <linearGradient id="qrshGrad" x1="0" y1="0" x2="48" y2="48">
                <stop stopColor="#1565c0" /><stop offset="1" stopColor="#42a5f5" />
              </linearGradient>
            </defs>
          </svg>
          <div>
            <div className="qrsh__brand">Campus Navigator</div>
            <div className="qrsh__sub">Hospital Navigation System</div>
          </div>
        </div>

        {/* Status */}
        {status === 'loading' && (
          <div className="qrsh__state qrsh__state--loading">
            <Loader size={48} className="qrsh__spin" />
            <h2>Verifying QR Code…</h2>
            <p>Checking location in hospital database</p>
          </div>
        )}

        {status === 'error' && (
          <div className="qrsh__state qrsh__state--error">
            <XCircle size={56} />
            <h2>{message}</h2>
            <p>{subMsg}</p>
            <button className="btn btn-primary" onClick={() => navigate('/qr-nav')}>
              Go to QR Navigation
            </button>
          </div>
        )}

        {status === 'success' && locInfo && (
          <div className="qrsh__state qrsh__state--success">
            <CheckCircle size={56} />
            <h2>{message}</h2>

            <div className="qrsh__loc-badge">
              <MapPin size={18} />
              <div>
                <div className="qrsh__loc-name">{locInfo.name}</div>
                <div className="qrsh__loc-floor">Floor {locInfo.floor} · {locInfo.type}</div>
              </div>
            </div>

            <p className="qrsh__sub-msg">{subMsg}</p>

            {role === 'from' && (
              <div className="qrsh__next-hint">
                <strong>Next step:</strong><br />
                Scan the <strong>Destination QR code</strong> to find your route.
                <br />
                <em>(Use your phone's Camera app again)</em>
              </div>
            )}

            {role === 'to' && (
              <div className="qrsh__next-hint qrsh__next-hint--ready">
                ✅ Both locations scanned!<br />
                Your A* route is being prepared…
              </div>
            )}

            <div className="qrsh__countdown">
              Redirecting in {countdown}s…
            </div>

            <button className="btn btn-primary" onClick={() => navigate('/qr-nav')}>
              Go Now →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
