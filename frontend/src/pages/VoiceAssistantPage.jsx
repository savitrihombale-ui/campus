import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Pause, Play, Square } from 'lucide-react';
import { getLocations } from '../api/locations';
import { findAstarPath } from '../api/navigation';
import './VoiceAssistantPage.css';

const LANGS = [
  { code: 'en-US', label: 'English', flag: '🇬🇧' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)', flag: '🇮🇳' },
];

// Kannada translations for common instructions
const KN = {
  startAt: 'ಆರಂಭಿಸಿ',
  walk: 'ನಡೆಯಿರಿ',
  elevator: 'ಲಿಫ್ಟ್ ತೆಗೆದುಕೊಳ್ಳಿ',
  stairs: 'ಮೆಟ್ಟಿಲುಗಳನ್ನು ಬಳಸಿ',
  arrive: 'ಸ್ಥಳಕ್ಕೆ ತಲುಪಿದ್ದೀರಿ',
  to: 'ಗೆ',
  takeMeTo: 'ನನ್ನನ್ನು ಕರೆದುಕೊಂಡು ಹೋಗಿ',
  minutes: 'ನಿಮಿಷ',
  meters: 'ಮೀಟರ್',
  noRoute: 'ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ',
};

export default function VoiceAssistantPage() {
  const [lang, setLang] = useState('en-US');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [locations, setLocations] = useState([]);
  const [route, setRoute] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef(null);
  const speechRef = useRef(null);

  const isKannada = lang === 'kn-IN';

  useEffect(() => {
    setVoiceSupported('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
    getLocations().then(r => setLocations(r.data)).catch(() => {});
    return () => { stopEverything(); };
  }, []);

  const speak = useCallback((text, langCode) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode || lang;
    utter.rate = 0.95;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
    speechRef.current = utter;
  }, [lang]);

  const startListening = () => {
    if (!voiceSupported) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join('');
      setTranscript(text);
      if (e.results[e.results.length - 1].isFinal) {
        processVoiceCommand(text);
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const stopListening = () => {
    if (recognitionRef.current) recognitionRef.current.stop();
    setListening(false);
  };

  const processVoiceCommand = async (text) => {
    const lower = text.toLowerCase();
    // Try to match a location name in the speech
    const match = locations.find(l => {
      const words = l.name.toLowerCase().split(/[\s(]+/);
      return words.some(w => w.length > 3 && lower.includes(w));
    });
    if (match) {
      setRoute(null);
      speak(isKannada ? `${KN.takeMeTo} ${match.name}` : `Navigating to ${match.name}`);
      // Default start: main entrance
      const res = await findAstarPath({ fromCode: 'F1-ENTRANCE', toCode: match.code, wheelchair: false });
      if (res.data.found) {
        setRoute(res.data);
        setCurrentStep(0);
        const summary = isKannada
          ? `${match.name}. ${res.data.totalDistance} ${KN.meters}. ${res.data.estimatedTime} ${KN.minutes}.`
          : `Route to ${match.name}. Distance ${res.data.totalDistance} meters. Estimated time ${res.data.estimatedTime} minutes.`;
        setTimeout(() => speak(summary), 2000);
      }
    } else {
      speak(isKannada ? 'ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುನಃ ಪ್ರಯತ್ನಿಸಿ.' : 'Location not recognized. Please try again.');
    }
  };

  const speakStep = (idx) => {
    if (!route?.instructions?.[idx]) return;
    const step = route.instructions[idx];
    // Convert emojis out
    speak(step.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').replace('🛗', '').replace('🪜', ''), lang);
    setCurrentStep(idx);
  };

  const startGuidance = () => { setPaused(false); speakStep(0); };
  const pauseGuidance = () => { window.speechSynthesis.pause(); setPaused(true); };
  const resumeGuidance = () => { window.speechSynthesis.resume(); setPaused(false); };
  const stopGuidance = () => { window.speechSynthesis.cancel(); setSpeaking(false); setPaused(false); };

  const nextStep = () => { if (currentStep < route.instructions.length - 1) speakStep(currentStep + 1); };
  const prevStep = () => { if (currentStep > 0) speakStep(currentStep - 1); };

  const stopEverything = () => { if (window.speechSynthesis) window.speechSynthesis.cancel(); stopListening(); };

  const destOptions = locations.filter(l => l.floor === 1 || l.type !== 'corridor');

  return (
    <div className="voice-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🎙️ Voice Assistant</div>
          <div className="page-header-subtitle">Kannada & English turn-by-turn voice navigation</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          {/* Language selector */}
          <div className="voice-langs">
            {LANGS.map(l => (
              <button key={l.code} className={`voice-lang-btn${lang === l.code ? ' voice-lang-btn--active' : ''}`} onClick={() => setLang(l.code)}>
                <span>{l.flag}</span> {l.label}
              </button>
            ))}
          </div>

          {!voiceSupported && (
            <div className="alert alert-warning">
              ⚠️ Your browser does not support Speech Recognition. Voice output (Text-to-Speech) will still work. Try Chrome or Edge.
            </div>
          )}

          <div className="voice-layout">
            {/* Mic panel */}
            <div className="voice-panel">
              <h3>Voice Search</h3>
              <p>Say: <em>"Take me to Pharmacy"</em> or <em>"ಫಾರ್ಮಸಿಗೆ ಕರೆದುಕೊಂಡು ಹೋಗಿ"</em></p>

              <button
                className={`voice-mic${listening ? ' voice-mic--listening' : ''}`}
                onClick={listening ? stopListening : startListening}
                disabled={!voiceSupported}
              >
                {listening ? <MicOff size={32} /> : <Mic size={32} />}
              </button>
              <div className="voice-mic-label">{listening ? 'Listening...' : 'Tap to speak'}</div>

              {transcript && (
                <div className="voice-transcript">
                  <strong>Recognized:</strong> "{transcript}"
                </div>
              )}

              {/* Manual destination */}
              <div className="voice-manual">
                <label className="form-label">Or select destination:</label>
                <select
                  className="form-select"
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    const res = await findAstarPath({ fromCode: 'F1-ENTRANCE', toCode: e.target.value, wheelchair: false });
                    if (res.data.found) { setRoute(res.data); setCurrentStep(0); speak(res.data.instructions.join('. '), lang); }
                  }}
                >
                  <option value="">— Select destination —</option>
                  {destOptions.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </div>
            </div>

            {/* Guidance panel */}
            <div className="voice-panel voice-panel--guide">
              <h3>Voice Guidance</h3>

              {!route ? (
                <div className="voice-empty">
                  <Volume2 size={48} />
                  <p>No active route. Use voice search or select a destination.</p>
                </div>
              ) : (
                <>
                  <div className="voice-route-summary">
                    <span>📍 {route.totalDistance}m</span>
                    <span>⏱ {route.estimatedTime} min</span>
                    <span>🗺 {route.path.length} waypoints</span>
                  </div>

                  <div className="voice-steps">
                    {route.instructions.map((step, i) => (
                      <div key={i} className={`voice-step${i === currentStep ? ' voice-step--current' : ''}`} onClick={() => speakStep(i)}>
                        <span className="voice-step__num">{i + 1}</span>
                        <span className="voice-step__text">{step}</span>
                        {i === currentStep && speaking && <Volume2 size={16} className="voice-step__speaking" />}
                      </div>
                    ))}
                  </div>

                  <div className="voice-controls">
                    <button className="btn btn-outline btn-sm" onClick={prevStep} disabled={currentStep === 0}>◀ Prev</button>
                    {!speaking || paused ? (
                      <button className="btn btn-primary btn-sm" onClick={paused ? resumeGuidance : startGuidance}>
                        <Play size={16} /> {paused ? 'Resume' : 'Start Guidance'}
                      </button>
                    ) : (
                      <button className="btn btn-outline btn-sm" onClick={pauseGuidance}>
                        <Pause size={16} /> Pause
                      </button>
                    )}
                    <button className="btn btn-danger btn-sm" onClick={stopGuidance}>
                      <Square size={16} /> Stop
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={nextStep} disabled={currentStep >= route.instructions.length - 1}>Next ▶</button>
                  </div>

                  <div className="voice-note">
                    {speaking ? '🔊 Speaking...' : paused ? '⏸ Paused' : 'Ready'}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
