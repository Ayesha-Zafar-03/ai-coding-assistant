import { useState, useRef, useEffect } from 'react'
import { chatAPI } from '../api/client'
import ReactMarkdown from 'react-markdown'
import { Send, Bot, User, FileCode, Trash2 } from 'lucide-react'

const SUGGESTIONS = [
  { label: 'Architecture',   text: 'What is the main entry point and how is the app structured?' },
  { label: 'ML Models',      text: 'Which ML models or algorithms does this project use?' },
  { label: 'Error Handling', text: 'How does this codebase handle errors and exceptions?' },
  { label: 'API Routes',     text: 'What are the main API endpoints or routes defined?' },
]

const MD_COMPONENTS = {
  code({ node, inline, className, children, ...props }) {
    return inline ? (
      <code style={{
        background: 'var(--bg-elevated)',
        padding: '2px 6px',
        borderRadius: 4,
        fontSize: 12,
        fontFamily: 'var(--font-code)',
        color: 'var(--accent-bright)'
      }} {...props}>{children}</code>
    ) : (
      <pre style={{
        background: 'var(--bg-base)',
        padding: '12px 16px',
        borderRadius: 8,
        overflow: 'auto',
        fontSize: 12,
        fontFamily: 'var(--font-code)',
        margin: '8px 0'
      }}>
        <code {...props}>{children}</code>
      </pre>
    )
  },
  p({ children }) {
    return <div style={{ margin: '4px 0', lineHeight: 1.6 }}>{children}</div>
  }
}

export default function ChatPanel({ repoId, repoName }) {
  const [messages, setMessages]   = useState([])
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [sessionId, setSessionId] = useState(null)

  const messagesWrapRef = useRef(null)
  const textareaRef     = useRef(null)
  const prevLengthRef   = useRef(0)
  const lastMsgRef      = useRef(null)

  useEffect(() => {
    if (messages.length > 0 && messages.length !== prevLengthRef.current) {
      prevLengthRef.current = messages.length
      setTimeout(() => {
        if (lastMsgRef.current) {
          lastMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 50)
    }
  }, [messages.length])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [input])

  useEffect(() => {
    if (!repoId) return
    const saved = localStorage.getItem(`chat_${repoId}`)
    if (saved) {
      const { messages: savedMessages, sessionId: savedSession } = JSON.parse(saved)
      setMessages(savedMessages || [])
      setSessionId(savedSession || null)
      prevLengthRef.current = savedMessages?.length || 0
    } else {
      setMessages([])
      setSessionId(null)
      prevLengthRef.current = 0
    }
  }, [repoId])

  useEffect(() => {
    if (!repoId || messages.length === 0) return
    localStorage.setItem(`chat_${repoId}`, JSON.stringify({ messages, sessionId }))
  }, [messages, sessionId, repoId])

  const clearChat = () => {
    setMessages([])
    setSessionId(null)
    localStorage.removeItem(`chat_${repoId}`)
    prevLengthRef.current = 0
  }

  const send = async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')
    setLoading(true)
    setMessages(prev => [...prev, { role: 'user', content: msg }])

    try {
      const res = await chatAPI.sendMessage(repoId, msg, sessionId)
      const { answer, referenced_files, session_id } = res.data
      if (!sessionId) setSessionId(session_id)
      setMessages(prev => [...prev, { role: 'assistant', content: answer, referenced_files }])
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '**Error:** Could not reach the backend. Make sure FastAPI is running on port 8000.',
        referenced_files: []
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  return (
    <div className="chat-wrap">
      <div className="messages-wrap" ref={messagesWrapRef}>

        {messages.length === 0 && (
          <div className="chat-welcome">
            <div className="chat-welcome-head">
              <div className="chat-welcome-title">
                Ask anything about{' '}
                <span style={{ color: 'var(--accent-bright)', fontFamily: 'var(--font-code)' }}>
                  {repoName}
                </span>
              </div>
              <div className="chat-welcome-sub">
                Get answers with exact file references and line numbers
              </div>
            </div>
            <div className="suggestions-grid">
              {SUGGESTIONS.map(s => (
                <button key={s.label} className="sug-card" onClick={() => send(s.text)}>
                  <div className="sug-label">{s.label}</div>
                  <div className="sug-text">{s.text}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            ref={i === messages.length - 1 ? lastMsgRef : null}
            className={`msg-row ${msg.role === 'user' ? 'msg-row-user' : ''}`}
          >
            <div className={`msg-avatar ${msg.role === 'assistant' ? 'avatar-ai' : 'avatar-user'}`}>
              {msg.role === 'assistant' ? <Bot size={15} /> : <User size={15} />}
            </div>
            <div className="msg-content">
              {msg.role === 'user' ? (
                <div className="msg-bubble-user">{msg.content}</div>
              ) : (
                <div className="msg-bubble-ai">
                  <ReactMarkdown components={MD_COMPONENTS}>
                    {msg.content}
                  </ReactMarkdown>
                </div>
              )}
              {msg.referenced_files?.length > 0 && (
                <div className="file-chips">
                  {msg.referenced_files.map(f => (
                    <span key={f} className="file-chip">
                      <FileCode size={10} />{f.split('/').pop()}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="msg-row">
            <div className="msg-avatar avatar-ai"><Bot size={15} /></div>
            <div className="typing-indicator">
              <div className="typing-dot" />
              <div className="typing-dot" />
              <div className="typing-dot" />
            </div>
          </div>
        )}

      </div>

      <div className="chat-input-area">
        {messages.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
            <button onClick={clearChat}
              style={{
                background: 'none', border: '1px solid var(--border)',
                color: 'var(--text-muted)', borderRadius: 6,
                padding: '3px 10px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 4,
                fontSize: 11, fontFamily: 'var(--font-ui)'
              }}>
              <Trash2 size={11} /> Clear chat
            </button>
          </div>
        )}
        <div className="chat-input-box">
          <textarea
            ref={textareaRef}
            className="chat-textarea"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder={`Ask about ${repoName}...`}
            rows={1}
            disabled={loading}
          />
          <button
            className="chat-send"
            onClick={() => send()}
            disabled={loading || !input.trim()}
          >
            <Send size={14} />
          </button>
        </div>
        <div className="chat-hint">Enter to send · Shift+Enter for new line</div>
      </div>
    </div>
  )
}