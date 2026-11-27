import { useState, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import QRCode from 'qrcode';

/**
 * Custom hook for QR scanning and generation
 */
export function useQR() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const scannerRef = useRef(null);

  const startScan = useCallback(async (elementId, onSuccess) => {
    setError('');
    try {
      const scanner = new Html5Qrcode(elementId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          await stopScan();
          if (onSuccess) onSuccess(decodedText);
        },
        () => {} // ignore per-frame errors silently
      );
      setScanning(true);
    } catch (e) {
      setError('Camera not accessible. Use HTTPS or localhost, or enter location manually.');
      setScanning(false);
    }
  }, []);

  const stopScan = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch { /* already stopped */ }
      scannerRef.current = null;
    }
    setScanning(false);
  }, []);

  const generateQR = useCallback(async (data, options = {}) => {
    const url = await QRCode.toDataURL(typeof data === 'string' ? data : JSON.stringify(data), {
      width: options.width || 240,
      margin: options.margin || 2,
      color: { dark: options.dark || '#0a1628', light: options.light || '#ffffff' },
    });
    return url;
  }, []);

  return { scanning, error, startScan, stopScan, generateQR };
}

export default useQR;
