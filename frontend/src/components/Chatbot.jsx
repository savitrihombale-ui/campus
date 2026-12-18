import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MessageCircle, X, Send, Bot, User as UserIcon,
  Trash2, RefreshCw, ChevronRight, Loader
} from 'lucide-react';
import { sendChatMessage, getChatSuggestions } from '../api/chatbot';
import { useAuth } from '../context/AuthContext';
import './Chatbot.css';

/* ── Render message text with **bold**, [link](url) markdown-lite ── */
function RichText({ text }) {
  if (!text) return null;
  return (
    <div className="chatbot-richtext">
      {text.split('\n').map((line, li) => {
        const parts = [];
        let rem = line, key = 0, lastIdx = 0;
        const re = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
        let m;
        while ((m = re.exec(rem)) !== null) {
          if (m.index > lastIdx)
            parts.push(<span key={key++}>{rem.slice(lastIdx, m.index)}</span>);
          if (m[1])
            parts.push(<strong key={key++}>{m[1]}</strong>);
          else
            parts.push(
              <Link key={key++} to={m[3]} className="chatbot-inline-link">
                {m[2]}
              </Link>
            );
          lastIdx = m.index + m[0].length;
        }
        if (lastIdx < rem.length)
          parts.push(<span key={key++}>{rem.slice(lastIdx)}</span>);
        return (
          <div key={li} className={`chatbot-line${line === '' ? ' chatbot-line--gap' : ''}`}>
            {parts}
          </div>
        );
      })}
    </div>
  );
}

/* ── Individual message bubble ── */
function Message({ msg }) {
  const navigate = useNavigate();
  return (
    <div className={`chatbot-msg chatbot-msg--${msg.from}`}>
      <div className="chatbot-msg__avatar">
        {msg.from === 'bot' ? <Bot size={14} /> : <UserIcon size={14} />}
      </div>
      <div className="chatbot-msg__content">
        <div className="chatbot-msg__bubble">
          <RichText text={msg.text} />
        </div>
        {msg.navigateTo && (
          <button
            className="chatbot-nav-btn"
            onClick={() => navigate('/map')}
          >
            <ChevronRight size={13} /> Navigate on Map
          </button>
        )}
        {msg.suggestions?.length > 0 && (
          <div className="chatbot-inline-suggestions">
            {msg.suggestions.map((s, i) => (
              <button
                key={i}
                className="chatbot-suggestion chatbot-suggestion--inline"
                onClick={() => msg.onSuggest?.(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="chatbot-msg__time">{msg.time}</div>
      </div>
    </div>
  );
}

/* ── Typing indicator ── */
function TypingIndicator() {
  return (
    <div className="chatbot-msg chatbot-msg--bot">
      <div className="chatbot-msg__avatar"><Bot size={14} /></div>
      <div className="chatbot-msg__content">
        <div className="chatbot-msg__bubble chatbot-msg__bubble--typing">
          <span /><span /><span />
        </div>
      </div>
    </div>
  );
}

/* ── Main Chatbot Component ── */
export default function Chatbot() {
  const { user, isLoggedIn, isAdmin } = useAuth();
  const [open, setOpen]               = useState(false);
  const [messages, setMessages]       = useState([]);
  const [input, setInput]             = useState('');
  const [loading, setLoading]         = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [history, setHistory]         = useState([]); // conversation context
  const [error, setError]             = useState('');
  const bottomRef                     = useRef(null);
  const inputRef                      = useRef(null);

  const timeStr = () =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  /* Load suggestions when opened */
  useEffect(() => {
    if (!open) return;
    getChatSuggestions()
      .then(r => setSuggestions(r.data.suggestions || []))
      .catch(() => {});
    if (messages.length === 0) {
      const greeting = isAdmin
        ? `👋 Hello, **${user?.name || 'Admin'}**! I'm your **Hospital Administration Assistant**.\n\nI can help you with:\n• Hospital location and department information\n• Doctor and facility details\n• Navigation instructions\n• **Admin-only:** Active sessions, crowd reports, analytics, elevator status\n\nWhat would you like to know?`
        : `👋 Hello${isLoggedIn ? ', **' + (user?.name?.split(' ')[0] || 'there') + '**' : ''}! I'm the **Hospital Navigation Assistant**.\n\nI can help you find departments, doctors, emergency locations, and navigation routes using the A* algorithm.\n\nHow can I help you today?`;
      setMessages([{
        from: 'bot', text: greeting, time: timeStr(), id: 'welcome',
      }]);
    }
    setTimeout(() => inputRef.current?.focus(), 300);
  }, [open]);

  /* Auto scroll */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const sendMsg = useCallback(async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput('');
    setError('');

    const userMsg = { from: 'user', text: msg, time: timeStr(), id: Date.now() };
    setMessages(m => [...m, userMsg]);
    setLoading(true);

    try {
      const res = await sendChatMessage(msg, history.slice(-6));
      const { answer, suggestions: sugg = [], navigateTo } = res.data;

      const botMsg = {
        from: 'bot',
        text: answer,
        time: timeStr(),
        id: Date.now() + 1,
        navigateTo,
        suggestions: sugg,
        onSuggest: (s) => sendMsg(s),
      };
      setMessages(m => [...m, botMsg]);
      setHistory(h => [...h, { role: 'user', content: msg }, { role: 'assistant', content: answer }]);
    } catch (err) {
      const errMsg = err.response?.status === 500
        ? '⚠️ The Hospital Assistant is temporarily unavailable. Please try again shortly.'
        : '⚠️ Could not connect to the hospital system. Please check your connection.';
      setError(errMsg);
      setMessages(m => [...m, {
        from: 'bot',
        text: errMsg,
        time: timeStr(),
        id: Date.now() + 1,
      }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, history]);

  const clearChat = () => {
    setMessages([]);
    setHistory([]);
    setError('');
    // Reshow welcome
    setOpen(false);
    setTimeout(() => setOpen(true), 50);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); }
  };

  return (
    <>
      {/* ── FAB button ── */}
      <button
        className={`chatbot-fab${open ? ' chatbot-fab--open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-label="Hospital Navigation Assistant"
        title="Hospital Assistant"
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
        {!open && (
          <span className="chatbot-fab__ring" aria-hidden="true" />
        )}
      </button>

      {/* ── Chat window ── */}
      {open && (
        <div className="chatbot-window" role="dialog" aria-label="Hospital Navigation Chatbot">

          {/* Header */}
          <div className="chatbot-header">
            <div className="chatbot-header__icon"><Bot size={18} /></div>
            <div className="chatbot-header__info">
              <div className="chatbot-header__title">Hospital Assistant</div>
              <div className="chatbot-header__sub">
                {isAdmin ? '🛡️ Admin Mode · ' : ''}Campus Navigator
              </div>
            </div>
            <div className="chatbot-header__actions">
              <button
                className="chatbot-header__btn"
                onClick={clearChat}
                title="New conversation"
              >
                <RefreshCw size={14} />
              </button>
              <button
                className="chatbot-header__btn"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="chatbot-messages">
            {messages.map(m => (
              <Message key={m.id} msg={{ ...m, onSuggest: sendMsg }} />
            ))}
            {loading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Quick suggestions (shown before first user message) */}
          {messages.filter(m => m.from === 'user').length === 0 && suggestions.length > 0 && (
            <div className="chatbot-suggestions">
              <div className="chatbot-suggestions__label">Suggested questions:</div>
              <div className="chatbot-suggestions__list">
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    className="chatbot-suggestion"
                    onClick={() => sendMsg(s.text)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <form
            className="chatbot-input"
            onSubmit={e => { e.preventDefault(); sendMsg(); }}
          >
            <input
              ref={inputRef}
              className="chatbot-input__field"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={loading ? 'Waiting for response…' : 'Ask about any hospital location…'}
              disabled={loading}
              autoComplete="off"
              maxLength={300}
            />
            <button
              type="submit"
              className="chatbot-input__send"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              {loading ? <Loader size={15} className="chatbot-spin" /> : <Send size={15} />}
            </button>
          </form>

          {/* Footer disclaimer */}
          <div className="chatbot-footer">
            🏥 Answers use real hospital data · Not a replacement for medical advice
          </div>
        </div>
      )}
    </>
  );
}
