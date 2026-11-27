import React from 'react';
import { Mic, MicOff, Volume2, Square, Pause, Play } from 'lucide-react';
import './VoiceAssistant.css';

/**
 * Reusable VoiceAssistant widget — can be embedded in any page
 * Props:
 *  - listening: bool
 *  - speaking: bool
 *  - paused: bool
 *  - transcript: string
 *  - supported: { synthesis, recognition }
 *  - onMicClick: fn
 *  - onStop: fn
 *  - onPause: fn
 *  - onResume: fn
 *  - lang: string
 */
export default function VoiceAssistant({ listening, speaking, paused, transcript, supported, onMicClick, onStop, onPause, onResume, lang = 'en-US' }) {
  const isKannada = lang === 'kn-IN';

  return (
    <div className="va-widget">
      <div className="va-widget__status">
        {listening ? (
          <span className="va-widget__badge va-widget__badge--listening">🎙️ Listening...</span>
        ) : speaking ? (
          <span className="va-widget__badge va-widget__badge--speaking">🔊 Speaking...</span>
        ) : (
          <span className="va-widget__badge">Ready</span>
        )}
      </div>

      {!supported?.recognition && (
        <div className="va-widget__warning">⚠️ Speech recognition not available. Use Chrome or Edge.</div>
      )}

      <div className="va-widget__controls">
        <button
          className={`va-widget__mic ${listening ? 'va-widget__mic--active' : ''}`}
          onClick={onMicClick}
          disabled={!supported?.recognition}
          title={listening ? 'Stop listening' : 'Start listening'}
        >
          {listening ? <MicOff size={22} /> : <Mic size={22} />}
        </button>

        {speaking && !paused && (
          <button className="btn btn-sm btn-outline" onClick={onPause} title="Pause">
            <Pause size={15} />
          </button>
        )}

        {speaking && paused && (
          <button className="btn btn-sm btn-primary" onClick={onResume} title="Resume">
            <Play size={15} />
          </button>
        )}

        {(speaking || paused) && (
          <button className="btn btn-sm btn-danger" onClick={onStop} title="Stop">
            <Square size={15} />
          </button>
        )}
      </div>

      {transcript && (
        <div className="va-widget__transcript">
          <strong>Heard:</strong> "{transcript}"
        </div>
      )}

      <div className="va-widget__hint">
        {isKannada
          ? 'ಫಾರ್ಮಸಿಗೆ ಕರೆದುಕೊಂಡು ಹೋಗಿ ಎಂದು ಹೇಳಿ'
          : 'Say: "Take me to Pharmacy"'}
      </div>
    </div>
  );
}
