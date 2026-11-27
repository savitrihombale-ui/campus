import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Custom hook for Web Speech API (synthesis + recognition)
 * Supports English (en-US) and Kannada (kn-IN)
 */
export function useVoice(lang = 'en-US') {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [supported, setSupported] = useState({ synthesis: false, recognition: false });
  const recognitionRef = useRef(null);

  useEffect(() => {
    setSupported({
      synthesis: 'speechSynthesis' in window,
      recognition: 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window,
    });
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, []);

  const speak = useCallback((text, langOverride) => {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, ''));
    utter.lang = langOverride || lang;
    utter.rate = 0.95;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  }, [lang]);

  const stopSpeaking = useCallback(() => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, []);

  const pauseSpeaking = useCallback(() => {
    window.speechSynthesis.pause();
    setPaused(true);
  }, []);

  const resumeSpeaking = useCallback(() => {
    window.speechSynthesis.resume();
    setPaused(false);
  }, []);

  const startListening = useCallback((onResult, langOverride) => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    rec.lang = langOverride || lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join('');
      setTranscript(text);
      if (e.results[e.results.length - 1].isFinal && onResult) onResult(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }, [lang]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) recognitionRef.current.stop();
    setListening(false);
  }, []);

  return { speak, stopSpeaking, pauseSpeaking, resumeSpeaking, speaking, paused, listening, startListening, stopListening, transcript, setTranscript, supported };
}

export default useVoice;
