import React from 'react';

export default function LoadingSpinner({ size = 40, text = 'Loading...' }) {
  return (
    <div className="loading-container">
      <div className="spinner" style={{ width: size, height: size, borderWidth: size / 10 }} />
      {text && <p style={{ color: 'var(--medical-blue)', fontSize: '0.9rem', fontWeight: 500 }}>{text}</p>}
    </div>
  );
}
