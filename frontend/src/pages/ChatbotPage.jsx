import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bot, Send, Trash2, RefreshCw, Loader, ChevronRight,
  MessageCircle, User as UserIcon, Lightbulb
} from 'lucide-react';
import { sendChatMessage, getChatSuggestions } from '../api/chatbot';
import { useAuth } from '../context/AuthContext';
import './ChatbotPage.css';

/* ── Rich text renderer (same logic as widget) ── */
function RichText({ text }) {
  if (!text) return null;
  return (
    <div>
      {text.split('\n').map((line, li) => {
        const parts = [];
        let rem = line, key = 0, lastIdx = 0;
        const re = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
        let m;
        while ((m = re.exec(rem)) !== null) {
          if (m.index > lastIdx) parts.push(<span key={key++}>{rem.slice(lastIdx, m.index)}</span>);
          if (m[1]) parts.push(<strong key={key++}>{m[1]}</strong>);
          else parts.push(<Link key={key++} to={m[3]} className="cbp-link">{m[2]}</Link>);
          lastIdx = m.index + m[0].length;
        }
        if (lastIdx < rem.length) parts.push(<span key={key++}>{rem.slice(lastIdx)}</span>);
        return <div key={li} style={{ minHeight: line === '' ? 8 : 'auto' }}>{parts}</div>;
      })}
    </div>
  );
}

export default function ChatbotPage() {
  const { user, isLoggedIn, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages]       = useState([]);
  const [input, setInput]             = useState('');
  const [loading, setLoading]         = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [history, setHistory]         = useState([]);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  const timeStr = () =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const welcome = isAdmin
    ? `👋 Hello, **${user?.name || 'Admin'}**! I'm your **Hospital Administration Assistant**.\n\nI can answer questions about hospital locations, departments, doctors, facilities, and navigation — plus **admin-level** data like active sessions, crowd reports, and analytics.\n\nWhat would you like to know?`
    : `👋 Hello${isLoggedIn ? ', **' + (user?.name?.split(' ')[0] || 'there') + '**' : ''}! I'm the **Hospital Navigation Assistant**.\n\nAsk me about hospital departments, doctors, emergency locations, facilities, navigation routes, or wheelchair-accessible paths.\n\nHow can I help you today?`;

  useEffect(() => {
    setMessages([{ from: 'bot', text: welcome, time: timeStr(), id: 'w' }]);
    getChatSuggestions().then(r => setSuggestions(r.data.suggestions || [])).catch(() => {});
    setTimeout(() => inputRef.current?.focus(), 200);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMsg = useCallback(async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput('');

    setMessages(m => [...m, { from: 'user', text: msg, time: timeStr(), id: Date.now() }]);
    setLoading(true);

    try {
      const res = await sendChatMessage(msg, history.slice(-6));
      const { answer, suggestions: sugg = [], navigateTo } = res.data;
      const botMsg = { from: 'bot', text: answer, time: timeStr(), id: Date.now()+1, navigateTo, suggestions: sugg };
      setMessages(m => [...m, botMsg]);
      setHistory(h => [...h, { role: 'user', content: msg }, { role: 'assistant', content: answer }]);
    } catch {
      setMessages(m => [...m, {
        from: 'bot',
        text: '⚠️ The Hospital Assistant is temporarily unavailable. Please try again.',
        time: timeStr(), id: Date.now()+1,
      }]);
    } finally { setLoading(false); }
  }, [input, loading, history]);

  const clearChat = () => {
    setMessages([{ from: 'bot', text: welcome, time: timeStr(), id: 'w2' }]);
    setHistory([]);
  };

  return (
    <div className="cbp page-wrapper">
      {/* Page header */}
      <div className="cbp__header page-header">
        <div className="container">
          <div className="page-header-title">
            <Bot size={22} style={{ marginRight: 10 }} />
            Hospital Assistant — Smart Chatbot
            {isAdmin && <span className="cbp__admin-badge">Admin Mode</span>}
          </div>
          <div className="page-header-subtitle">
            Ask questions about hospital departments, doctors, emergency locations, navigation routes and more.
          </div>
        </div>
      </div>

      <div className="cbp__body page-content">
        <div className="container">
          <div className="cbp__layout">

            {/* ── Left: chat window ── */}
            <div className="cbp__chat">
              {/* Toolbar */}
              <div className="cbp__toolbar">
                <div className="cbp__toolbar-left">
                  <div className="cbp__status-dot" />
                  <span>{messages.filter(m => m.from === 'user').length} messages in this conversation</span>
                </div>
                <div className="cbp__toolbar-right">
                  <button className="btn btn-sm btn-outline" onClick={clearChat}>
                    <Trash2 size={13} /> Clear
                  </button>
                  <button className="btn btn-sm btn-outline" onClick={() => sendMsg('What facilities are available?')}>
                    <RefreshCw size={13} /> New topic
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="cbp__messages">
                {messages.map(m => (
                  <div key={m.id} className={`cbp__msg cbp__msg--${m.from}`}>
                    <div className="cbp__msg-avatar">
                      {m.from === 'bot' ? <Bot size={16} /> : <UserIcon size={16} />}
                    </div>
                    <div className="cbp__msg-content">
                      <div className="cbp__msg-bubble">
                        <RichText text={m.text} />
                      </div>
                      {m.navigateTo && (
                        <button className="cbp__nav-btn" onClick={() => navigate('/map')}>
                          <ChevronRight size={13} /> Open on Navigation Map
                        </button>
                      )}
                      {m.suggestions?.length > 0 && (
                        <div className="cbp__inline-sugg">
                          {m.suggestions.map((s, i) => (
                            <button key={i} className="cbp__sugg-chip" onClick={() => sendMsg(s)}>{s}</button>
                          ))}
                        </div>
                      )}
                      <div className="cbp__msg-time">{m.time}</div>
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="cbp__msg cbp__msg--bot">
                    <div className="cbp__msg-avatar"><Bot size={16} /></div>
                    <div className="cbp__msg-content">
                      <div className="cbp__typing">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <form className="cbp__input-row" onSubmit={e => { e.preventDefault(); sendMsg(); }}>
                <input
                  ref={inputRef}
                  className="cbp__input"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); } }}
                  placeholder="Ask about any hospital location, doctor, or department…"
                  disabled={loading}
                  maxLength={300}
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="cbp__send btn btn-primary"
                  disabled={!input.trim() || loading}
                >
                  {loading ? <Loader size={16} className="cbp__spin" /> : <Send size={16} />}
                  <span>{loading ? 'Thinking…' : 'Send'}</span>
                </button>
              </form>

              <div className="cbp__disclaimer">
                🏥 Answers use real hospital data from MongoDB · Not a substitute for medical advice · Call 112 for emergencies
              </div>
            </div>

            {/* ── Right: suggestions panel ── */}
            <div className="cbp__sidebar">
              <div className="cbp__sidebar-title">
                <Lightbulb size={16} /> Suggested Questions
              </div>
              <div className="cbp__sidebar-list">
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    className="cbp__sidebar-item"
                    onClick={() => sendMsg(s.text)}
                  >
                    <span className="cbp__sidebar-item-label">{s.label}</span>
                    <ChevronRight size={13} />
                  </button>
                ))}
              </div>

              {/* Quick navigation */}
              <div className="cbp__sidebar-title" style={{ marginTop: 20 }}>
                🗺️ Quick Navigation
              </div>
              {[
                { label: 'Hospital Map', path: '/map', icon: '🗺️' },
                { label: 'Find Doctor', path: '/doctors', icon: '👨‍⚕️' },
                { label: 'Emergency Routes', path: '/emergency', icon: '🚨' },
                { label: 'Wheelchair Nav', path: '/wheelchair', icon: '♿' },
                { label: 'Voice Assistant', path: '/voice', icon: '🎙️' },
              ].map(l => (
                <Link key={l.path} to={l.path} className="cbp__quick-link">
                  <span>{l.icon}</span>
                  <span>{l.label}</span>
                  <ChevronRight size={12} style={{ marginLeft: 'auto' }} />
                </Link>
              ))}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
