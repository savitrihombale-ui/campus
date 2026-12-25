import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Volume2, Pause, Play, Square,
  Navigation2, Layers
} from 'lucide-react';
import { getLocations } from '../api/locations';
import { findAstarPath } from '../api/navigation';
import { useNavigation } from '../context/NavigationContext';
import './VoiceAssistantPage.css';

/* ─────────────────────────────────────────────────────────
   Language options — UI is ALWAYS English.
   Kannada works through VOICE INPUT and VOICE OUTPUT only.
   No Kannada script is ever rendered on screen.
───────────────────────────────────────────────────────── */
const LANGS = [
  { code: 'en-IN', label: 'English (India)',      flag: '🇮🇳' },
  { code: 'kn-IN', label: 'Kannada (voice only)', flag: '🇮🇳' },
  { code: 'auto',  label: 'Auto Detect',          flag: '🌐' },
];

/* ── Spoken Kannada phrases (TTS output ONLY — never displayed) ── */
const KN_SPEECH = {
  routeTo:      'ಗೆ ಮಾರ್ಗ',
  meters:       'ಮೀಟರ್',
  minutes:      'ನಿಮಿಷ',
  notFound:     'ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುನಃ ಪ್ರಯತ್ನಿಸಿ',
  noRoute:      'ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ',
  goStraight:   'ನೇರವಾಗಿ ಹೋಗಿ',
  turnLeft:     'ಎಡಕ್ಕೆ ತಿರುಗಿ',
  turnRight:    'ಬಲಕ್ಕೆ ತಿರುಗಿ',
  reachedDest:  'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನ ತಲುಪಿದ್ದೀರಿ',
  takeElevator: 'ಲಿಫ್ಟ್ ತೆಗೆದುಕೊಳ್ಳಿ',
  useStairs:    'ಮೆಟ್ಟಿಲುಗಳನ್ನು ಬಳಸಿ',
  startAt:      'ಪ್ರಾರಂಭಿಸಿ',
  walk:         'ನಡೆಯಿರಿ',
  arrive:       'ತಲುಪಿದ್ದೀರಿ',
  error:        'ದೋಷ ಸಂಭವಿಸಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
};

/* ── Spoken-Kannada keyword map (used to MATCH spoken input; internal only) ── */
const KN_LOCATION_MAP = {
  // Emergency
  'ಎಮರ್ಜೆನ್ಸಿ': 'emergency', 'ತುರ್ತು': 'emergency',
  'ತುರ್ತು ಚಿಕಿತ್ಸಾ': 'emergency', 'ತುರ್ತು ಚಿಕಿತ್ಸಾ ಕೊಠಡಿ': 'emergency',
  // Pharmacy
  'ಫಾರ್ಮಸಿ': 'pharmacy', 'ಔಷಧಾಲಯ': 'pharmacy',
  // ICU
  'ಐಸಿಯು': 'icu', 'ತೀವ್ರ ನಿಗಾ': 'icu',
  // Blood bank — matches problem spec example
  'ರಕ್ತನಿಧಿ': 'bloodbank', 'ರಕ್ತ ಬ್ಯಾಂಕ್': 'bloodbank', 'ರಕ್ತ': 'bloodbank',
  // Lab
  'ಲ್ಯಾಬ್': 'laboratory', 'ಪ್ರಯೋಗಾಲಯ': 'laboratory',
  // Registration/OPD
  'ನೋಂದಣಿ': 'registration', 'ಓಪಿಡಿ': 'registration',
  // Reception — matches problem spec example
  'ರಿಸೆಪ್ಷನ್': 'reception', 'ಸ್ವಾಗತ': 'reception', 'ಸ್ವಾಗತ ಕೌಂಟರ್': 'reception',
  // Cafeteria
  'ಕೆಫೆಟೇರಿಯಾ': 'cafeteria',
  // Elevator
  'ಲಿಫ್ಟ್': 'elevator',
  // Washroom
  'ಶೌಚಾಲಯ': 'washroom',
  // Radiology
  'ರೇಡಿಯಾಲಜಿ': 'radiology',
};

/* ── English phrase map — matches problem spec commands ── */
const EN_LOCATION_MAP = {
  'emergency': 'emergency', 'emergency room': 'emergency', 'emergency dept': 'emergency',
  'emergency department': 'emergency',
  'icu': 'icu', 'intensive care': 'icu', 'intensive care unit': 'icu',
  'pharmacy': 'pharmacy', 'medicine': 'pharmacy', 'dispensary': 'pharmacy',
  'blood bank': 'bloodbank', 'blood': 'bloodbank',
  'laboratory': 'laboratory', 'lab': 'laboratory', 'diagnostic': 'laboratory',
  'radiology': 'radiology', 'x-ray': 'radiology', 'xray': 'radiology',
  'opd': 'registration', 'registration': 'registration', 'outpatient': 'registration',
  'reception': 'reception', 'help desk': 'reception', 'information': 'reception',
  'cafeteria': 'cafeteria', 'canteen': 'cafeteria', 'food': 'cafeteria',
  'elevator': 'elevator', 'lift': 'elevator',
  'washroom': 'washroom', 'toilet': 'washroom', 'restroom': 'washroom', 'bathroom': 'washroom',
  'first aid': 'first-aid', 'firstaid': 'first-aid',
  'operation theater': 'operation-theater', 'operation theatre': 'operation-theater', 'ot': 'operation-theater',
  'waiting': 'waiting', 'waiting area': 'waiting',
  'atm': 'atm', 'cash': 'atm',
};

/* ── Match voice text → location (handles Kannada OR English speech) ── */
function matchLocation(text, locations, isKannada) {
  // Strip common English command prefixes so "take me to the blood bank" → "blood bank"
  const stripped = text
    .replace(/take me to (the )?/i, '')
    .replace(/navigate to (the )?/i, '')
    .replace(/go to (the )?/i, '')
    .replace(/find (the )?/i, '')
    .replace(/show me (the )?/i, '')
    .replace(/where is (the )?/i, '')
    .trim();
  const q = stripped.toLowerCase();

  // 1. Kannada spoken keywords (check original text for Kannada scripts)
  for (const [kn, typeHint] of Object.entries(KN_LOCATION_MAP)) {
    if (text.includes(kn)) {
      const found = locations.find(l =>
        l.type === typeHint || l.name.toLowerCase().includes(typeHint)
      );
      if (found) return found;
    }
  }

  // 2. English keywords (use stripped version)
  for (const [phrase, typeHint] of Object.entries(EN_LOCATION_MAP)) {
    if (q.includes(phrase)) {
      const found = locations.find(l =>
        l.type === typeHint ||
        l.type.includes(typeHint) ||
        l.code.toLowerCase().includes(typeHint.replace('-', ''))
      );
      if (found) return found;
    }
  }

  // 3. Direct name match against stripped query
  const direct = locations.find(l => {
    const name = l.name.toLowerCase();
    const words = name.split(/[\s\-()]+/);
    return words.some(w => w.length > 3 && q.includes(w)) || q.includes(name);
  });
  if (direct) return direct;

  return null;
}

/* ── Build the SPOKEN (TTS) version of a step ──
   English steps are displayed as-is; Kannada version is SPOKEN only. */
function buildSpokenStep(step, isKannada) {
  const clean = step.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').trim();
  if (!isKannada) return clean;
  return clean
    .replace(/Walk (\d+)m to (.+)/,          `${KN_SPEECH.walk} $1 ${KN_SPEECH.meters}, $2`)
    .replace(/Take elevator from (.+) to (.+)/, `${KN_SPEECH.takeElevator}, $1 to $2`)
    .replace(/Use stairs from (.+) to (.+)/,    `${KN_SPEECH.useStairs}, $1 to $2`)
    .replace(/Start at (.+)/,                `${KN_SPEECH.startAt} $1`)
    .replace(/Arrive at (.+)/,               `${KN_SPEECH.reachedDest}. ${KN_SPEECH.arrive}`);
}

export default function VoiceAssistantPage() {
  const navigate = useNavigate();
  const { setSelectedFrom, setSelectedTo, setCurrentFloor, setWheelchair } = useNavigation();

  const [lang, setLang]               = useState('en-IN');
  const [listening, setListening]     = useState(false);
  const [heard, setHeard]             = useState('');   // English-safe confirmation only
  const [locations, setLocations]     = useState([]);
  const [route, setRoute]             = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [speaking, setSpeaking]       = useState(false);
  const [paused, setPaused]           = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [micError, setMicError]       = useState('');
  const [statusMsg, setStatusMsg]     = useState('');
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [ttsSupported, setTtsSupported]     = useState(false);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [wheelchair, setWheelchairLocal] = useState(false);
  const [fromCode, setFromCode]       = useState('F1-ENTRANCE');

  const recognitionRef = useRef(null);
  // Always-current ref to processVoiceCommand — avoids stale closure in startListening
  const processVoiceCommandRef = useRef(null);

  const isKannada  = lang === 'kn-IN';
  // Use en-IN for Indian English (better recognition on Indian devices), kn-IN for Kannada
  const spokenLang = lang === 'auto' ? 'en-IN' : lang === 'en-US' ? 'en-IN' : lang;

  /* ── Init ── */
  useEffect(() => {
    const hasSpeech = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    const hasTts    = 'speechSynthesis' in window;
    setVoiceSupported(hasSpeech);
    setTtsSupported(hasTts);

    getLocations().then(r => setLocations(r.data)).catch(() => {});

    if (hasTts) {
      const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices());
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  /* ── Speak (Kannada or English output; never displayed) ── */
  const speak = useCallback((text) => {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    // Use en-IN for Indian English TTS (sounds more natural on Indian devices)
    utter.lang = isKannada ? 'kn-IN' : 'en-IN';
    utter.rate = 0.9;

    const voices = window.speechSynthesis.getVoices();
    // Try exact match, then language prefix match, then any English
    const v = voices.find(v => v.lang === utter.lang) ||
              voices.find(v => v.lang.startsWith(utter.lang.split('-')[0])) ||
              voices.find(v => v.lang.startsWith('en'));
    if (v) utter.voice = v;

    utter.onstart = () => setSpeaking(true);
    utter.onend   = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  }, [ttsSupported, isKannada]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  }, []);

  /* ── Start listening ── */
  const startListening = useCallback(async () => {
    setMicError('');
    setStatusMsg('');
    setHeard('');

    try {
      await navigator.mediaDevices?.getUserMedia({ audio: true });
    } catch {
      setMicError('Microphone access denied. Please allow microphone access in your browser settings.');
      return;
    }

    if (!voiceSupported) return;

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.lang = spokenLang; // 'kn-IN' for Kannada speech recognition
    rec.interimResults = false;
    rec.continuous     = false;
    rec.maxAlternatives = 1;

    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      // Do NOT display the raw Kannada transcript.
      // Show an English-safe confirmation instead.
      setHeard(isKannada ? 'Kannada voice command received' : `"${text}"`);
      // Call via ref to avoid stale closure — always uses latest locations/state
      if (processVoiceCommandRef.current) processVoiceCommandRef.current(text);
    };

    rec.onend = () => setListening(false);
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed') {
        setMicError('Microphone permission denied. Please allow it in your browser settings.');
      } else if (e.error === 'no-speech') {
        setStatusMsg('No speech detected. Try again.');
      } else if (e.error !== 'aborted') {
        setStatusMsg(`Recognition error: ${e.error}. Try again.`);
      }
    };

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }, [voiceSupported, spokenLang, isKannada]);

  /* ── Process voice command → A* route ── */
  const processVoiceCommand = useCallback(async (text) => {
    setStatusMsg('Processing voice command...');

    const matched = matchLocation(text, locations, isKannada);

    if (!matched) {
      setStatusMsg('Location not recognised. Try saying the destination name again.');
      speak(isKannada ? KN_SPEECH.notFound :
        'Location not recognised. Please try again.');
      return;
    }

    setStatusMsg(`Finding route to ${matched.name}...`);
    await calcAndShowRoute(fromCode, matched.code, wheelchair, matched.name);
  }, [locations, isKannada, fromCode, wheelchair, speak]);

  // Keep the ref always pointing to the latest processVoiceCommand
  // so startListening's stale closure always calls the current version
  processVoiceCommandRef.current = processVoiceCommand;

  /* ── Calculate route via existing A* ── */
  const calcAndShowRoute = useCallback(async (from, to, wc, destName) => {
    setRouteLoading(true);
    setRoute(null);
    try {
      const res = await findAstarPath({ fromCode: from, toCode: to, wheelchair: wc });
      if (!res.data.found) {
        setStatusMsg('No route found. Some corridors may be blocked.');
        speak(isKannada ? KN_SPEECH.noRoute : 'No route found. Some corridors may be blocked.');
        return;
      }

      setRoute(res.data);
      setCurrentStep(0);
      setSelectedFrom(from);
      setSelectedTo(to);
      setWheelchair(wc);
      const toFloor = locations.find(l => l.code === to)?.floor || 1;
      setCurrentFloor(toFloor);

      const spokenSummary = isKannada
        ? `${destName} ${KN_SPEECH.routeTo}. ${res.data.totalDistance} ${KN_SPEECH.meters}. ${res.data.estimatedTime} ${KN_SPEECH.minutes}.`
        : `Route to ${destName}. Distance ${res.data.totalDistance} metres, estimated ${res.data.estimatedTime} minutes.`;

      setStatusMsg('');
      setTimeout(() => speak(spokenSummary), 400);
    } catch {
      setStatusMsg('Failed to calculate route. Please try again.');
      speak(isKannada ? KN_SPEECH.error : 'Failed to calculate route. Please try again.');
    } finally { setRouteLoading(false); }
  }, [isKannada, locations, setSelectedFrom, setSelectedTo, setCurrentFloor, setWheelchair, speak]);

  /* ── Speak one step (Kannada speech, English display) ── */
  const speakStep = (idx) => {
    if (!route?.instructions?.[idx]) return;
    speak(buildSpokenStep(route.instructions[idx], isKannada));
    setCurrentStep(idx);
  };

  const startGuidance = () => { setPaused(false); speakStep(0); };
  const pauseGuidance = () => { window.speechSynthesis.pause(); setPaused(true); };
  const resumeGuidance = () => { window.speechSynthesis.resume(); setPaused(false); };
  const stopGuidance  = () => { window.speechSynthesis.cancel(); setSpeaking(false); setPaused(false); };
  const nextStep = () => { if (currentStep < route.instructions.length - 1) speakStep(currentStep + 1); };
  const prevStep = () => { if (currentStep > 0) speakStep(currentStep - 1); };

  const openOnMap = () => { if (route) navigate('/map'); };

  const kannadaVoiceAvailable = availableVoices.some(v =>
    v.lang === 'kn-IN' || v.lang.startsWith('kn')
  );

  const destOptions = locations.filter(l => l.type !== 'corridor').slice(0, 60);

  /* ─────────────────────────────────────────────────────────
     RENDER — English UI only; Kannada is voice-only
  ───────────────────────────────────────────────────────── */
  return (
    <div className="voice-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🎙️ Voice Assistant</div>
          <div className="page-header-subtitle">
            Kannada and English turn-by-turn voice navigation with A* route calculation
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">

          {/* Language selector (labels in English only) */}
          <div className="voice-langs">
            {LANGS.map(l => (
              <button
                key={l.code}
                className={`voice-lang-btn${lang === l.code ? ' voice-lang-btn--active' : ''}`}
                onClick={() => { setLang(l.code); stopListening(); }}
              >
                <span>{l.flag}</span> {l.label}
              </button>
            ))}
          </div>

          {/* Kannada voice availability (English text) */}
          {isKannada && !kannadaVoiceAvailable && (
            <div className="alert alert-warning" style={{ marginBottom: 16 }}>
              ⚠️ <strong>Kannada speaking voice not found on this device.</strong> Voice input still works, and responses will be spoken in the default available language. For full Kannada speech output, use Chrome on Android or install a Kannada voice pack.
            </div>
          )}

          {!voiceSupported && (
            <div className="alert alert-warning" style={{ marginBottom: 16 }}>
              ⚠️ Speech recognition is not supported in this browser. Use <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> for voice input. Text-to-Speech output is still available.
            </div>
          )}

          {/* Main layout */}
          <div className="voice-layout">

            {/* Left: Microphone + controls */}
            <div className="voice-panel">
              <h3>🎙️ Voice Search</h3>

              <div className="form-group">
                <label className="form-label">🟢 Starting Location</label>
                <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                  {destOptions.map(l => (
                    <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                  ))}
                </select>
              </div>

              <label className="imap__toggle" style={{ marginBottom: 16 }}>
                <input type="checkbox" checked={wheelchair} onChange={e => setWheelchairLocal(e.target.checked)} />
                <div className="imap__toggle-track" />
                <span>♿ Wheelchair Mode</span>
              </label>

              <button
                className={`voice-mic${listening ? ' voice-mic--listening' : ''}`}
                onClick={listening ? stopListening : startListening}
                disabled={!voiceSupported}
                aria-label={listening ? 'Stop listening' : 'Start listening'}
              >
                {listening ? <MicOff size={36} /> : <Mic size={36} />}
              </button>

              <div className="voice-mic-label">
                {listening ? '🔴 Listening...' : 'Tap to speak'}
              </div>

              {/* Voice confirmation (English only — no Kannada script) */}
              {heard && (
                <div className="voice-transcript">
                  <strong>Voice command:</strong> {heard}
                </div>
              )}

              {statusMsg && (
                <div className="alert alert-info" style={{ marginTop: 10, fontSize: '0.85rem' }}>
                  {routeLoading && <div className="spinner" style={{ width: 16, height: 16, marginRight: 8 }} />}
                  {statusMsg}
                </div>
              )}

              {micError && (
                <div className="alert alert-error" style={{ marginTop: 10, fontSize: '0.85rem' }}>
                  {micError}
                </div>
              )}

              <div className="voice-manual">
                <label className="form-label">🔴 Or select destination:</label>
                <select
                  className="form-select"
                  defaultValue=""
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    const loc = locations.find(l => l.code === e.target.value);
                    if (loc) await calcAndShowRoute(fromCode, e.target.value, wheelchair, loc.name);
                  }}
                >
                  <option value="">— Select destination —</option>
                  {destOptions.map(l => (
                    <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right: Route + guidance */}
            <div className="voice-panel voice-panel--guide">
              <h3>🗺️ Route Guidance</h3>

              {routeLoading && (
                <div className="loading-container" style={{ padding: 24 }}>
                  <div className="spinner" />
                  <p>Calculating route...</p>
                </div>
              )}

              {!route && !routeLoading && (
                <div className="voice-empty">
                  <Volume2 size={48} />
                  <p>No active route. Use voice or select a destination.</p>
                </div>
              )}

              {route && !routeLoading && (
                <>
                  <div className="voice-route-summary">
                    <span>📏 {route.totalDistance}m</span>
                    <span>⏱ {route.estimatedTime} min</span>
                    <span>📍 {route.path?.length} waypoints</span>
                    {wheelchair && <span>♿ Accessible</span>}
                  </div>

                  <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginBottom: 12 }} onClick={openOnMap}>
                    <Navigation2 size={16} /> View on Navigation Map
                  </button>

                  {/* Steps: English display; tap to hear Kannada/English speech */}
                  <div className="voice-steps">
                    {route.instructions?.map((step, i) => (
                      <div
                        key={i}
                        className={`voice-step${i === currentStep ? ' voice-step--current' : ''}`}
                        onClick={() => speakStep(i)}
                        title="Click to speak this step"
                      >
                        <span className="voice-step__num">{i + 1}</span>
                        <span className="voice-step__text">{step}</span>
                        {i === currentStep && speaking && (
                          <Volume2 size={14} className="voice-step__speaking" />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="voice-controls">
                    <button className="btn btn-outline btn-sm" onClick={prevStep} disabled={currentStep === 0}>
                      ◀ Prev
                    </button>

                    {speaking && !paused ? (
                      <button className="btn btn-outline btn-sm" onClick={pauseGuidance}>
                        <Pause size={14} /> Pause
                      </button>
                    ) : paused ? (
                      <button className="btn btn-primary btn-sm" onClick={resumeGuidance}>
                        <Play size={14} /> Resume
                      </button>
                    ) : (
                      <button className="btn btn-primary btn-sm" onClick={startGuidance}>
                        <Play size={14} /> Start Guidance
                      </button>
                    )}

                    <button className="btn btn-danger btn-sm" onClick={stopGuidance}>
                      <Square size={14} /> Stop
                    </button>

                    <button className="btn btn-outline btn-sm" onClick={nextStep} disabled={currentStep >= (route.instructions?.length ?? 0) - 1}>
                      Next ▶
                    </button>
                  </div>

                  <div className="voice-note">
                    {speaking ? '🔊 Speaking...'
                      : paused ? '⏸ Paused'
                      : `Ready · ${isKannada ? 'Speaking Kannada' : 'Speaking English'}`}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="voice-info-box">
            <strong>ℹ️ How it works:</strong>{' '}
            Voice commands use the A* algorithm to calculate the shortest path on the real hospital map.
            When Kannada is selected, speak in Kannada and responses are spoken in Kannada.
            Click "View on Navigation Map" to see the full interactive route with blocked-corridor avoidance.
          </div>

        </div>
      </div>
    </div>
  );
}
