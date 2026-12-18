/**
 * WardEmergencyPage — user-facing Ward Emergency Assistant
 *
 * Supports English, Kannada (kn-IN) and Hindi (hi-IN) via Web Speech API.
 * All Kannada / Hindi text is delivered through TTS voice only —
 * the UI labels stay in English per project requirements.
 *
 * DEMO MODE: No real phone/SMS is placed. Everything is clearly labelled.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Phone, AlertTriangle, Mic, MicOff, Volume2, CheckCircle,
  Navigation2, Clock, User, ChevronRight, RefreshCw, Square
} from 'lucide-react';
import { startEmergency, recalcRoute, updateCaseStatus, escalateCase } from '../api/wardEmergency';
import { getLocations } from '../api/locations';
import './WardEmergencyPage.css';

/* ── Multi-language phrases (voice only; never rendered as script) ── */
const LANG_VOICES = {
  en: { code: 'en-US', name: 'English' },
  kn: { code: 'kn-IN', name: 'Kannada' },
  hi: { code: 'hi-IN', name: 'Hindi'   },
};

const PHRASES = {
  en: {
    greeting:   "This is the Ward Emergency Assistant. Help is being arranged. Please answer a few quick questions.",
    q1_ward:    "What is the ward name or number?",
    q2_bed:     "What is the bed number and which floor?",
    q3_token:   "What is the patient's name or token number?",
    q4_symp:    "What is happening to the patient right now? Please describe the symptoms.",
    q5_awake:   "Is the patient awake and responding?",
    q6_breath:  "Is the patient breathing normally?",
    q7_cond:    "Does the patient have any known condition or recent surgery?",
    critical:   "This is a critical emergency. I am alerting the doctor and nurse station immediately. Please stay with the patient.",
    submitted:  "Thank you. Your emergency has been reported. The on-duty doctor has been alerted. Please stay calm and stay with the patient.",
    demo_warn:  "DEMO MODE: No real call or SMS has been placed. This is a college project demonstration.",
    no_route:   "Could not calculate a route. Please notify the nurse station directly.",
  },
  kn: {
    greeting:   "ವಾರ್ಡ್ ಎಮರ್ಜೆನ್ಸಿ ಸಹಾಯಕ ಇಲ್ಲಿದೆ. ಸಹಾಯ ಬರುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಕೆಲವು ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರ ಕೊಡಿ.",
    q1_ward:    "ವಾರ್ಡ್ ಹೆಸರು ಅಥವಾ ನಂಬರ್ ಏನು?",
    q2_bed:     "ಬೆಡ್ ನಂಬರ್ ಮತ್ತು ಯಾವ ಮಹಡಿ?",
    q3_token:   "ರೋಗಿಯ ಹೆಸರು ಅಥವಾ ಟೋಕನ್ ನಂಬರ್ ಏನು?",
    q4_symp:    "ರೋಗಿಗೆ ಈಗ ಏನು ಆಗುತ್ತಿದೆ? ರೋಗಲಕ್ಷಣಗಳನ್ನು ವಿವರಿಸಿ.",
    q5_awake:   "ರೋಗಿಯು ಎಚ್ಚರವಾಗಿದ್ದಾರೆಯೇ?",
    q6_breath:  "ರೋಗಿಯು ಸಾಮಾನ್ಯವಾಗಿ ಉಸಿರಾಡುತ್ತಿದ್ದಾರೆಯೇ?",
    q7_cond:    "ರೋಗಿಗೆ ಯಾವುದಾದರೂ ತಿಳಿದ ರೋಗ ಅಥವಾ ಇತ್ತೀಚೆಗೆ ಶಸ್ತ್ರಚಿಕಿತ್ಸೆ ಆಗಿದೆಯೇ?",
    critical:   "ಇದು ತೀವ್ರ ತುರ್ತು. ನಾನು ತಕ್ಷಣ ವೈದ್ಯರಿಗೆ ಮತ್ತು ನರ್ಸ್ ಸ್ಟೇಷನ್‌ಗೆ ತಿಳಿಸುತ್ತಿದ್ದೇನೆ.",
    submitted:  "ಧನ್ಯವಾದ. ನಿಮ್ಮ ತುರ್ತು ವರದಿ ಮಾಡಲಾಗಿದೆ. ವೈದ್ಯರಿಗೆ ಸೂಚನೆ ಹೋಗಿದೆ. ರೋಗಿಯ ಬಳಿ ಇರಿ.",
    demo_warn:  "ಡೆಮೊ ಮೋಡ್: ನಿಜ ಕಾಲ್ ಅಥವಾ SMS ಹೋಗಿಲ್ಲ. ಇದು ಕಾಲೇಜ್ ಪ್ರದರ್ಶನ.",
    no_route:   "ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನರ್ಸ್ ಸ್ಟೇಷನ್‌ಗೆ ಸಂಪರ್ಕಿಸಿ.",
  },
  hi: {
    greeting:   "वार्ड आपातकालीन सहायक यहाँ है। मदद आ रही है। कृपया कुछ प्रश्नों का उत्तर दें।",
    q1_ward:    "वार्ड का नाम या नंबर क्या है?",
    q2_bed:     "बेड नंबर और कौन सी मंजिल?",
    q3_token:   "मरीज का नाम या टोकन नंबर क्या है?",
    q4_symp:    "मरीज को अभी क्या हो रहा है? लक्षण बताएं।",
    q5_awake:   "क्या मरीज होश में है?",
    q6_breath:  "क्या मरीज सामान्य रूप से सांस ले रहा है?",
    q7_cond:    "क्या मरीज को कोई ज्ञात बीमारी या हाल में सर्जरी हुई है?",
    critical:   "यह अत्यंत आपातकाल है। मैं तुरंत डॉक्टर और नर्स स्टेशन को सूचित कर रहा हूँ।",
    submitted:  "धन्यवाद। आपका आपातकाल दर्ज हो गया है। ड्यूटी डॉक्टर को सूचित किया गया है। मरीज के पास रहें।",
    demo_warn:  "डेमो मोड: कोई असली कॉल या SMS नहीं गया। यह कॉलेज प्रदर्शन है।",
    no_route:   "मार्ग नहीं मिला। कृपया नर्स स्टेशन से सीधे संपर्क करें।",
  },
};

const STEPS = ['language','ward','bed','token','symptoms','awake','breathing','conditions','review','submitted'];

export default function WardEmergencyPage() {
  const navigate    = useNavigate();
  const [step, setStep]   = useState('language');
  const [lang, setLang]   = useState('en');
  const [form, setForm]   = useState({
    wardName:'', bedNumber:'', floor:'1', patientToken:'',
    symptoms:'', isAwake:'unknown', isBreathingNormal:'unknown', knownConditions:'',
    callerName:'', callerPhone:'',
  });
  const [locations, setLocations] = useState([]);
  const [emergencyCase, setEmergencyCase] = useState(null);
  const [submitting, setSubmitting]       = useState(false);
  const [criticalAlert, setCriticalAlert] = useState(false);
  const [listening, setListening]         = useState(false);
  const [transcript, setTranscript]       = useState('');
  const [statusMsg, setStatusMsg]         = useState('');
  const [docFromCode, setDocFromCode]     = useState('F1-ENTRANCE');
  const [routeRecalc, setRouteRecalc]     = useState(false);

  const recognitionRef = useRef(null);
  const P = PHRASES[lang] || PHRASES.en;
  const vc = LANG_VOICES[lang] || LANG_VOICES.en;

  useEffect(() => {
    getLocations().then(r => setLocations(r.data || [])).catch(() => {});
  }, []);

  /* ── TTS ── */
  const speak = useCallback((text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = vc.code; u.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(v => v.lang === vc.code) || voices.find(v => v.lang.startsWith(vc.code.split('-')[0]));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }, [vc]);

  /* ── Auto-speak current question ── */
  useEffect(() => {
    const map = {
      ward: P.q1_ward, bed: P.q2_bed, token: P.q3_token,
      symptoms: P.q4_symp, awake: P.q5_awake,
      breathing: P.q6_breath, conditions: P.q7_cond,
    };
    if (map[step]) setTimeout(() => speak(map[step]), 300);
  }, [step, lang]);

  /* ── Voice recognition ── */
  const startListen = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return;
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new R();
    rec.lang = vc.code;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const t = e.results[0][0].transcript;
      setTranscript(t);
      applyVoiceInput(t);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const stopListen = () => { recognitionRef.current?.stop(); setListening(false); };

  /* ── Map voice to form field ── */
  const applyVoiceInput = (text) => {
    if (step === 'ward')       setForm(f => ({ ...f, wardName: text }));
    else if (step === 'bed')   setForm(f => ({ ...f, bedNumber: text }));
    else if (step === 'token') setForm(f => ({ ...f, patientToken: text }));
    else if (step === 'symptoms') {
      setForm(f => ({ ...f, symptoms: text }));
      checkCritical(text);
    }
    else if (step === 'awake') {
      const v = /yes|haan|haundi|ahe/i.test(text) ? 'yes' : /no|illa|nahi/i.test(text) ? 'no' : 'unknown';
      setForm(f => ({ ...f, isAwake: v }));
    }
    else if (step === 'breathing') {
      const v = /yes|haan|haundi|ahe/i.test(text) ? 'yes' : /no|illa|nahi/i.test(text) ? 'no' : 'unknown';
      setForm(f => ({ ...f, isBreathingNormal: v }));
    }
    else if (step === 'conditions') setForm(f => ({ ...f, knownConditions: text }));
  };

  const checkCritical = (txt) => {
    const critical = /not breathing|unconscious|not respond|severe bleed|chest pain|seizure|chok/i.test(txt);
    if (critical) {
      setCriticalAlert(true);
      speak(P.critical);
    }
  };

  /* ── Navigation ── */
  const nextStep = () => {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  };
  const prevStep = () => {
    const idx = STEPS.indexOf(step);
    if (idx > 1) setStep(STEPS[idx - 1]);
  };

  /* ── Submit emergency ── */
  const handleSubmit = async () => {
    if (!form.wardName || !form.bedNumber || !form.symptoms) {
      setStatusMsg('Ward name, bed number and symptoms are required.');
      return;
    }
    setSubmitting(true);
    try {
      const loc = locations.find(l =>
        l.name.toLowerCase().includes(form.wardName.toLowerCase()) ||
        l.code.toLowerCase().includes(form.wardName.toLowerCase())
      );
      const res = await startEmergency({
        ...form,
        floor: Number(form.floor) || 1,
        locationCode: loc?.code || '',
        callerLang: lang,
        doctorFromCode: docFromCode,
        isDemo: true, // explicitly demo
      });
      setEmergencyCase(res.data);
      setStep('submitted');
      speak(P.submitted);
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Failed to submit emergency. Please contact the nurse station directly.');
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Recalculate A* route ── */
  const handleRecalcRoute = async () => {
    if (!emergencyCase?._id || !docFromCode) return;
    setRouteRecalc(true);
    try {
      const res = await recalcRoute(emergencyCase._id, { fromCode: docFromCode });
      setEmergencyCase(res.data);
      setStatusMsg(`Route recalculated: ${res.data.routeDistance}m, ${res.data.etaMinutes} min`);
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Route calculation failed');
    } finally { setRouteRecalc(false); }
  };

  /* ── Render step ── */
  const floorLocs = locations.filter(l => l.type !== 'corridor');
  const progress  = ((STEPS.indexOf(step) + 1) / STEPS.length) * 100;

  return (
    <div className="wea page-wrapper">
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #b71c1c, #d32f2f)' }}>
        <div className="container">
          <div className="page-header-title"><AlertTriangle size={22} /> Ward Emergency Assistant</div>
          <div className="page-header-subtitle">
            Report a ward emergency · A* doctor navigation · English / Kannada / Hindi
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">

          {/* DEMO notice — always visible */}
          <div className="wea__demo-banner">
            🎓 <strong>DEMO MODE:</strong> No real phone call, SMS or doctor notification is sent.
            All alerts shown are for college project demonstration only. For a real emergency, call <strong>112</strong> immediately.
          </div>

          {/* Critical alert strip */}
          {criticalAlert && step !== 'submitted' && (
            <div className="wea__critical-strip">
              🚨 <strong>CRITICAL ALERT TRIGGERED</strong> — Notify nurse station and doctor immediately! Call 112 now!
            </div>
          )}

          <div className="wea__card">
            {/* Progress bar */}
            {step !== 'language' && step !== 'submitted' && (
              <div className="wea__progress">
                <div className="wea__progress-bar" style={{ width: `${progress}%` }} />
              </div>
            )}

            {/* ── STEP: Language ── */}
            {step === 'language' && (
              <div className="wea__step wea__step--center">
                <div className="wea__icon-ring"><Phone size={36} /></div>
                <h2>Ward Emergency Assistant</h2>
                <p>Select your language to begin. The assistant will speak in the selected language.</p>
                <div className="wea__lang-btns">
                  {Object.entries(LANG_VOICES).map(([k, v]) => (
                    <button key={k}
                      className={`btn btn-lg ${lang === k ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => { setLang(k); speak(PHRASES[k].greeting); }}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
                <button className="btn btn-primary btn-lg wea__start-btn" onClick={() => { speak(P.greeting); setStep('ward'); }}>
                  <Phone size={18} /> Start Emergency Report
                </button>
                <p style={{ fontSize: '0.8rem', color: '#90a4ae', marginTop: 8 }}>
                  For a real life-threatening emergency, call <strong>112</strong> immediately.
                </p>
              </div>
            )}

            {/* ── STEP: Ward ── */}
            {step === 'ward' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 1 of 7 — Ward Location</div>
                <div className="wea__q-text">{P.q1_ward}</div>
                <input className="form-input wea__input-lg" value={form.wardName}
                  onChange={e => setForm(f => ({ ...f, wardName: e.target.value }))}
                  placeholder="e.g. Cardiology Ward, Ward 3" autoFocus />
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={null} disabled={!form.wardName.trim()} />
              </div>
            )}

            {/* ── STEP: Bed ── */}
            {step === 'bed' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 2 of 7 — Bed & Floor</div>
                <div className="wea__q-text">{P.q2_bed}</div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <input className="form-input wea__input-lg" style={{ flex: 2 }} value={form.bedNumber}
                    onChange={e => setForm(f => ({ ...f, bedNumber: e.target.value }))}
                    placeholder="Bed number e.g. 12A" />
                  <select className="form-select wea__input-lg" style={{ flex: 1 }} value={form.floor}
                    onChange={e => setForm(f => ({ ...f, floor: e.target.value }))}>
                    <option value="1">Floor 1</option>
                    <option value="2">Floor 2</option>
                    <option value="3">Floor 3</option>
                  </select>
                </div>
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={!form.bedNumber.trim()} />
              </div>
            )}

            {/* ── STEP: Patient Token ── */}
            {step === 'token' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 3 of 7 — Patient Details</div>
                <div className="wea__q-text">{P.q3_token}</div>
                <input className="form-input wea__input-lg" value={form.patientToken}
                  onChange={e => setForm(f => ({ ...f, patientToken: e.target.value }))}
                  placeholder="Patient name or token number" />
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={false} />
              </div>
            )}

            {/* ── STEP: Symptoms ── */}
            {step === 'symptoms' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 4 of 7 — Symptoms</div>
                <div className="wea__q-text">{P.q4_symp}</div>
                <textarea className="form-textarea" rows={4} value={form.symptoms}
                  onChange={e => { setForm(f => ({ ...f, symptoms: e.target.value })); checkCritical(e.target.value); }}
                  placeholder="Describe what is happening right now..." />
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={!form.symptoms.trim()} />
              </div>
            )}

            {/* ── STEP: Awake ── */}
            {step === 'awake' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 5 of 7 — Consciousness</div>
                <div className="wea__q-text">{P.q5_awake}</div>
                <div className="wea__yn-btns">
                  {(['yes','no','unknown']).map(v => (
                    <button key={v} className={`btn btn-lg ${form.isAwake === v ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setForm(f => ({ ...f, isAwake: v }))}>
                      {v === 'yes' ? '✅ Yes' : v === 'no' ? '❌ No' : '❓ Not Sure'}
                    </button>
                  ))}
                </div>
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={false} />
              </div>
            )}

            {/* ── STEP: Breathing ── */}
            {step === 'breathing' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 6 of 7 — Breathing</div>
                <div className="wea__q-text">{P.q6_breath}</div>
                <div className="wea__yn-btns">
                  {(['yes','no','unknown']).map(v => (
                    <button key={v} className={`btn btn-lg ${form.isBreathingNormal === v ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => {
                        setForm(f => ({ ...f, isBreathingNormal: v }));
                        if (v === 'no') { setCriticalAlert(true); speak(P.critical); }
                      }}>
                      {v === 'yes' ? '✅ Yes' : v === 'no' ? '❌ No — Not Breathing!' : '❓ Not Sure'}
                    </button>
                  ))}
                </div>
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={false} />
              </div>
            )}

            {/* ── STEP: Conditions ── */}
            {step === 'conditions' && (
              <div className="wea__step">
                <div className="wea__q-label">Step 7 of 7 — Known Conditions</div>
                <div className="wea__q-text">{P.q7_cond}</div>
                <input className="form-input wea__input-lg" value={form.knownConditions}
                  onChange={e => setForm(f => ({ ...f, knownConditions: e.target.value }))}
                  placeholder="e.g. Diabetes, post cardiac surgery — or leave blank" />
                <VoiceBar listening={listening} onStart={startListen} onStop={stopListen} transcript={transcript} />
                <WEANav onNext={nextStep} onPrev={prevStep} disabled={false} />
              </div>
            )}

            {/* ── STEP: Review ── */}
            {step === 'review' && (
              <div className="wea__step">
                <h3>Review & Confirm Emergency Report</h3>
                <div className="wea__review-grid">
                  <ReviewRow label="Ward"      value={form.wardName} />
                  <ReviewRow label="Bed / Floor" value={`Bed ${form.bedNumber}, Floor ${form.floor}`} />
                  <ReviewRow label="Patient"   value={form.patientToken || 'Not provided'} />
                  <ReviewRow label="Symptoms"  value={form.symptoms} />
                  <ReviewRow label="Awake"     value={form.isAwake} />
                  <ReviewRow label="Breathing" value={form.isBreathingNormal} />
                  <ReviewRow label="Conditions" value={form.knownConditions || 'None'} />
                  {criticalAlert && <ReviewRow label="⚠️ Urgency" value="CRITICAL — Immediate response required" alert />}
                </div>
                <div className="form-group" style={{ marginTop: 16 }}>
                  <label className="form-label">Your Name (optional)</label>
                  <input className="form-input" value={form.callerName}
                    onChange={e => setForm(f => ({ ...f, callerName: e.target.value }))} placeholder="Caller name" />
                </div>
                {statusMsg && <div className="alert alert-error" style={{ marginTop: 10 }}>{statusMsg}</div>}
                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  <button className="btn btn-outline" onClick={prevStep}>← Edit</button>
                  <button className="btn btn-danger btn-lg" style={{ flex: 1, justifyContent: 'center' }}
                    onClick={handleSubmit} disabled={submitting}>
                    {submitting ? 'Sending Emergency Alert…' : '🚨 Confirm & Alert Doctor'}
                  </button>
                </div>
              </div>
            )}

            {/* ── STEP: Submitted ── */}
            {step === 'submitted' && emergencyCase && (
              <div className="wea__step wea__step--submitted">
                <div className="wea__icon-ring wea__icon-ring--success"><CheckCircle size={40} /></div>
                <h2>Emergency Reported</h2>
                <div className="wea__case-banner">
                  Case ID: <strong>{emergencyCase.caseId}</strong> &nbsp;·&nbsp; Urgency: <strong style={{ color: emergencyCase.urgency === 'CRITICAL' ? '#d32f2f' : '#e65100' }}>{emergencyCase.urgency}</strong>
                </div>

                <div className="wea__status-row">
                  <StatusChip label="Doctor Alerted" active={!!emergencyCase.alertSentAt} icon={<Phone size={14} />} />
                  <StatusChip label="Nurse Notified" active={emergencyCase.nurseNotified} icon={<User size={14} />} />
                  <StatusChip label={`ETA: ${emergencyCase.etaMinutes} min`} active={emergencyCase.etaMinutes > 0} icon={<Clock size={14} />} />
                </div>

                {emergencyCase.assignedDoctorName && (
                  <div className="wea__doc-card">
                    <strong>Assigned Doctor:</strong> {emergencyCase.assignedDoctorName}
                    {emergencyCase.assignedDoctorSpec && <> — {emergencyCase.assignedDoctorSpec}</>}
                    <div style={{ fontSize: '0.78rem', color: '#90a4ae', marginTop: 2 }}>
                      🎓 DEMO — no real doctor was contacted
                    </div>
                  </div>
                )}

                {/* A* Route display */}
                {emergencyCase.routeDistance > 0 && (
                  <div className="wea__route-box">
                    <div className="wea__route-box__title"><Navigation2 size={15} /> Doctor's A* Route</div>
                    <div className="wea__route-stats">
                      <span>📏 {emergencyCase.routeDistance}m</span>
                      <span>⏱ ~{emergencyCase.etaMinutes} min</span>
                      <span>📍 {emergencyCase.routeNodes?.length} waypoints</span>
                    </div>
                    <div className="wea__route-steps">
                      {emergencyCase.routeInstructions?.slice(0, 6).map((s, i) => (
                        <div key={i} className="wea__route-step">
                          <span className="wea__route-step__num">{i+1}</span>
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                    {/* Recalculate with doctor's current location */}
                    <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                      <select className="form-select" style={{ flex: 1 }} value={docFromCode}
                        onChange={e => setDocFromCode(e.target.value)}>
                        {floorLocs.map(l => <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>)}
                      </select>
                      <button className="btn btn-sm btn-primary" onClick={handleRecalcRoute} disabled={routeRecalc}>
                        <Navigation2 size={13} /> {routeRecalc ? 'Recalculating…' : 'Recalculate Route'}
                      </button>
                    </div>
                  </div>
                )}

                {emergencyCase.routeDistance === 0 && (
                  <div className="alert alert-warning">{P.no_route}</div>
                )}

                <div style={{ display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
                  <button className="btn btn-outline" onClick={() => navigate('/admin/ward-emergency')}>
                    View Emergency Dashboard
                  </button>
                  <button className="btn btn-primary" onClick={() => navigate('/map')}>
                    <Navigation2 size={15} /> Open Hospital Map
                  </button>
                </div>

                <p style={{ marginTop: 16, fontSize: '0.82rem', color: '#90a4ae', textAlign: 'center' }}>
                  {P.demo_warn}
                </p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

/* ── Helper components ── */
function VoiceBar({ listening, onStart, onStop, transcript }) {
  return (
    <div className="wea__voice-bar">
      <button className={`wea__mic-btn ${listening ? 'wea__mic-btn--active' : ''}`}
        onClick={listening ? onStop : onStart}
        title={listening ? 'Stop listening' : 'Speak your answer'}
      >
        {listening ? <MicOff size={20} /> : <Mic size={20} />}
      </button>
      <span style={{ fontSize: '0.82rem', color: listening ? '#d32f2f' : '#90a4ae' }}>
        {listening ? '🔴 Listening…' : 'Tap mic or type below'}
      </span>
      {transcript && <span style={{ fontSize: '0.78rem', color: '#1565c0', fontStyle: 'italic' }}>"{transcript}"</span>}
    </div>
  );
}

function WEANav({ onNext, onPrev, disabled }) {
  return (
    <div className="wea__nav">
      {onPrev && <button className="btn btn-outline" onClick={onPrev}>← Back</button>}
      <button className="btn btn-primary" onClick={onNext} disabled={disabled} style={{ marginLeft: 'auto' }}>
        Next <ChevronRight size={16} />
      </button>
    </div>
  );
}

function ReviewRow({ label, value, alert }) {
  return (
    <div className={`wea__review-row ${alert ? 'wea__review-row--alert' : ''}`}>
      <span className="wea__review-label">{label}</span>
      <span className="wea__review-val">{value}</span>
    </div>
  );
}

function StatusChip({ label, active, icon }) {
  return (
    <div className={`wea__chip ${active ? 'wea__chip--active' : ''}`}>
      {icon} {label}
    </div>
  );
}
