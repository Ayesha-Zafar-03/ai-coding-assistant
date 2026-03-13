import { useState, useRef, useEffect } from 'react'
import {
  Bug, Sparkles, Copy, Check, RefreshCw, Loader2,
  AlertCircle, X, ChevronRight, FileCode, Lightbulb,
  Shield, Zap, ClipboardPaste
} from 'lucide-react'
import api from '../api/client'

const EXAMPLE_ERRORS = [
  {
    label: 'AttributeError',
    error: `Traceback (most recent call last):
  File "app/services/auth.py", line 34, in verify_token
    user_id = payload['sub']
KeyError: 'sub'`
  },
  {
    label: 'TypeError',
    error: `TypeError: Cannot read properties of undefined (reading 'map')
    at UserList (src/components/UserList.jsx:12:24)
    at renderWithHooks (react-dom.development.js:14985)
    at mountIndeterminateComponent (react-dom.development.js:17811)`
  },
  {
    label: 'ImportError',
    error: `ModuleNotFoundError: No module named 'app.services.payment'
  File "app/api/routes/orders.py", line 3, in <module>
    from app.services.payment import process_payment`
  },
  {
    label: '500 Server Error',
    error: `sqlalchemy.exc.OperationalError: (sqlite3.OperationalError) no such table: users
[SQL: SELECT users.id AS users_id FROM users WHERE users.email = ?]
(Background on this error at: https://sqlalchemy.org/e/101)`
  },
]

function SeverityBadge({ severity }) {
  const config = {
    critical: { color: '#EF4444', bg: 'rgba(239,68,68,0.1)', label: 'Critical' },
    high:     { color: '#F97316', bg: 'rgba(249,115,22,0.1)', label: 'High' },
    medium:   { color: '#FACC15', bg: 'rgba(250,204,21,0.1)', label: 'Medium' },
    low:      { color: '#22C55E', bg: 'rgba(34,197,94,0.1)',  label: 'Low' },
  }
  const c = config[severity] || config.medium
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
      background: c.bg, color: c.color, border: `1px solid ${c.color}33`,
      textTransform: 'uppercase', letterSpacing: '0.6px', fontFamily: 'var(--font-ui)'
    }}>{c.label}</span>
  )
}

function BugResult({ result }) {
  const [copied, setCopied] = useState(false)

  const copy = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={{
      background: 'var(--bg-surface)', border: '1px solid var(--border-mid)',
      borderRadius: 12, overflow: 'hidden', marginBottom: 16
    }}>
      <div style={{
        padding: '12px 16px', background: 'var(--bg-elevated)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', gap: 10
      }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8, flexShrink: 0,
          background: 'linear-gradient(135deg, #EF4444, #DC2626)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <Bug size={14} color="#fff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Bug Analysis</div>
          {result.error_type && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{result.error_type}</div>
          )}
        </div>
        {result.severity && <SeverityBadge severity={result.severity} />}
        <button onClick={() => copy(result.full_analysis)} className="viewer-btn"
          style={{ color: copied ? 'var(--success)' : undefined }}>
          {copied ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
        </button>
      </div>

      <div style={{ padding: '16px' }}>
        {result.root_cause && (
          <div style={{
            padding: '12px 14px', borderRadius: 8, marginBottom: 12,
            background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.25)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#EF4444', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.6px' }}>Root Cause</div>
            <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.65 }}>{result.root_cause}</div>
          </div>
        )}

        {result.explanation && (
          <div style={{
            padding: '12px 14px', borderRadius: 8, marginBottom: 12,
            background: 'var(--accent-soft)', border: '1px solid var(--accent)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-bright)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.6px' }}>Explanation</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{result.explanation}</div>
          </div>
        )}

        {result.fix && (
          <div style={{
            padding: '12px 14px', borderRadius: 8, marginBottom: 12,
            background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.25)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#22C55E', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.6px', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Shield size={10} /> Suggested Fix
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{result.fix}</div>
          </div>
        )}

        {result.code_fix && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.6px' }}>Code Fix</div>
            <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-mid)' }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '6px 12px', background: 'var(--bg-elevated)',
                borderBottom: '1px solid var(--border-subtle)'
              }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#EF4444' }} />
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#FACC15' }} />
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#22C55E' }} />
                </div>
                <button onClick={() => copy(result.code_fix)} style={{
                  background: 'none', border: '1px solid var(--border-subtle)', borderRadius: 5,
                  padding: '2px 8px', cursor: 'pointer', color: 'var(--text-muted)',
                  fontSize: 11, fontFamily: 'var(--font-ui)', display: 'flex', alignItems: 'center', gap: 4
                }}>
                  <Copy size={10} /> Copy
                </button>
              </div>
              <div style={{ background: 'var(--bg-base)', overflow: 'auto', maxHeight: 300 }}>
                <pre style={{
                  margin: 0, padding: '12px 16px', fontSize: 12,
                  fontFamily: 'var(--font-code)', color: 'var(--text-primary)',
                  lineHeight: 1.65, whiteSpace: 'pre'
                }}>{result.code_fix}</pre>
              </div>
            </div>
          </div>
        )}

        {result.related_files?.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.6px' }}>Related files in codebase</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {result.related_files.map((f, i) => (
                <span key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  fontSize: 11, fontFamily: 'var(--font-code)',
                  color: 'var(--accent-bright)', background: 'var(--accent-soft)',
                  border: '1px solid var(--accent)', padding: '3px 10px', borderRadius: 20
                }}>
                  <FileCode size={10} />{f.split('/').pop()}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function BugPanel({ repoId, repoName }) {
  const [errorText,  setErrorText]  = useState('')
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState(null)
  const [results,    setResults]    = useState([])
  const textareaRef  = useRef(null)
  const resultsRef   = useRef(null)

  // Load saved results when repo changes
  useEffect(() => {
    if (!repoId) return
    const saved = localStorage.getItem(`bugs_${repoId}`)
    if (saved) setResults(JSON.parse(saved))
    else setResults([])
  }, [repoId])

  // Save results whenever they change
  useEffect(() => {
    if (!repoId || results.length === 0) return
    localStorage.setItem(`bugs_${repoId}`, JSON.stringify(results))
  }, [results, repoId])

  const analyze = async (customError) => {
    const finalError = customError || errorText
    if (!finalError.trim() || !repoId) return
    setLoading(true)
    setError(null)

    try {
      const res = await api.post('/api/chat/message', {
        repo_id: repoId,
        message: `Analyze this error/stack trace and find the root cause in the codebase.

ERROR:
${finalError}

Please respond in this exact structure:
1. ERROR TYPE: (one line — what kind of error is this)
2. SEVERITY: (one word: critical/high/medium/low)
3. ROOT CAUSE: (2-3 sentences explaining exactly why this error happens)
4. EXPLANATION: (detailed explanation of the code flow that leads to this error, referencing specific files and line numbers from the codebase)
5. SUGGESTED FIX: (concrete steps to fix this, referencing specific files)
6. CODE FIX: (if applicable, show the corrected code snippet in a code block)

Always cite specific files and line numbers from the codebase.`,
      })

      const raw = res.data.answer || ''

      const extract = (label, nextLabel) => {
        const regex = new RegExp(`${label}:?\\s*([\\s\\S]*?)(?=\\n\\d+\\.|${nextLabel}:|$)`, 'i')
        const m = raw.match(regex)
        return m ? m[1].trim() : null
      }

      const extractCode = () => {
        const m = raw.match(/```[\w]*\n([\s\S]*?)```/)
        return m ? m[1].trim() : null
      }

      const severityRaw = extract('SEVERITY', 'ROOT CAUSE') || ''
      const severity = ['critical','high','medium','low'].find(s =>
        severityRaw.toLowerCase().includes(s)
      ) || 'medium'

      setResults(prev => [{
        id: Date.now(),
        input: finalError,
        error_type:   extract('ERROR TYPE', 'SEVERITY'),
        severity,
        root_cause:   extract('ROOT CAUSE', 'EXPLANATION'),
        explanation:  extract('EXPLANATION', 'SUGGESTED FIX'),
        fix:          extract('SUGGESTED FIX', 'CODE FIX'),
        code_fix:     extractCode(),
        related_files: res.data.referenced_files || [],
        full_analysis: raw,
      }, ...prev])

      setErrorText('')
      setTimeout(() => { if (resultsRef.current) resultsRef.current.scrollTop = 0 }, 50)
    } catch (e) {
      setError(e.response?.data?.detail || 'Analysis failed. Check your backend connection.')
    } finally {
      setLoading(false)
    }
  }

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setErrorText(text)
    } catch {}
  }

  const handleKey = e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      analyze()
    }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-base)' }}>

      <div style={{ padding: '12px 20px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: 'linear-gradient(135deg, #EF4444, #DC2626)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Bug size={16} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Bug Explanation</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Paste an error or stack trace — AI finds the root cause in{' '}
              <span style={{ color: 'var(--accent-bright)' }}>{repoName || 'your codebase'}</span>
            </div>
          </div>
          {results.length > 0 && (
            <button onClick={() => { setResults([]); localStorage.removeItem(`bugs_${repoId}`) }}
              className="viewer-btn" style={{ marginLeft: 'auto' }}>
              <X size={12} /> Clear
            </button>
          )}
        </div>
      </div>

      <div ref={resultsRef} style={{ flex: 1, overflow: 'auto', padding: '16px 20px', minHeight: 0 }}>

        {results.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '32px 0 24px' }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, margin: '0 auto 16px', background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bug size={24} color="#EF4444" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Paste any error or stack trace</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 400, margin: '0 auto 28px' }}>
              AI searches the codebase for the root cause and shows exactly what to fix
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 12 }}>Try an example</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {EXAMPLE_ERRORS.map(ex => (
                <button key={ex.label} onClick={() => analyze(ex.error)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 20, background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)', transition: 'all 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)'; e.currentTarget.style.color = '#EF4444' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-mid)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
                >
                  <AlertCircle size={12} />{ex.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {results.map(result => (
          <div key={result.id}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
              <div style={{ maxWidth: '80%', padding: '10px 14px', borderRadius: '12px 12px 4px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)' }}>
                <div style={{ fontSize: 10, color: 'var(--danger)', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Error</div>
                <pre style={{ margin: 0, fontSize: 11, fontFamily: 'var(--font-code)', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 120, overflow: 'auto' }}>{result.input}</pre>
              </div>
            </div>
            <BugResult result={result} />
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 12, marginBottom: 16 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, background: 'linear-gradient(135deg, #EF4444, #DC2626)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Loader2 size={15} color="#fff" className="spin" />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 3 }}>Analyzing error...</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Searching codebase for root cause</div>
            </div>
          </div>
        )}

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, padding: '12px 16px', borderRadius: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
            <AlertCircle size={15} color="var(--danger)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: 'var(--danger)', flex: 1 }}>{error}</span>
            <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}><X size={13} /></button>
          </div>
        )}
      </div>

      <div style={{ padding: '12px 20px 16px', background: 'var(--bg-surface)', borderTop: '1px solid var(--border-subtle)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8 }}>
          <Lightbulb size={11} color="var(--accent-bright)" />
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paste a full stack trace for best results — include file paths and line numbers</span>
        </div>
        <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', borderRadius: 12, overflow: 'hidden', transition: 'box-shadow 0.2s' }}
          onFocusCapture={e => e.currentTarget.style.boxShadow = '0 0 0 2px var(--accent-glow)'}
          onBlurCapture={e => e.currentTarget.style.boxShadow = 'none'}
        >
          <textarea ref={textareaRef} value={errorText} onChange={e => setErrorText(e.target.value)} onKeyDown={handleKey}
            placeholder={`Paste your error or stack trace here...\n\nExample:\nTraceback (most recent call last):\n  File "app/main.py", line 42, in handler\nKeyError: 'user_id'`}
            rows={1}
            style={{ width: '100%', background: 'none', border: 'none', outline: 'none', padding: '12px 14px', fontSize: 12, color: 'var(--text-primary)', fontFamily: 'var(--font-code)', resize: 'none', lineHeight: 1.6, boxSizing: 'border-box', minHeight: 50 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderTop: '1px solid var(--border-subtle)' }}>
            <button onClick={paste} className="viewer-btn"><ClipboardPaste size={12} /> Paste from clipboard</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {errorText && <button onClick={() => setErrorText('')} className="viewer-btn"><X size={12} /> Clear</button>}
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Ctrl+Enter</span>
              <button onClick={() => analyze()} disabled={loading || !errorText.trim()}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer', background: loading || !errorText.trim() ? 'var(--bg-card)' : 'linear-gradient(135deg, #EF4444, #DC2626)', color: loading || !errorText.trim() ? 'var(--text-muted)' : '#fff', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-ui)', transition: 'all 0.15s' }}>
                {loading ? <><Loader2 size={13} className="spin" /> Analyzing...</> : <><Zap size={13} /> Analyze</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}