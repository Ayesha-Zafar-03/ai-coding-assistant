import { useState, useRef } from 'react'
import {
  Wrench, Sparkles, Copy, Check, Loader2, AlertCircle,
  X, FileCode, Lightbulb, ChevronRight, Zap, RotateCcw
} from 'lucide-react'
import api from '../api/client'

const REFACTOR_TYPES = [
  { id: 'general',     label: 'General',       desc: 'Overall code quality improvements' },
  { id: 'performance', label: 'Performance',   desc: 'Speed and memory optimizations' },
  { id: 'readability', label: 'Readability',   desc: 'Naming, structure, clarity' },
  { id: 'solid',       label: 'SOLID / DRY',   desc: 'Design pattern improvements' },
  { id: 'security',    label: 'Security',      desc: 'Vulnerabilities and unsafe patterns' },
  { id: 'tests',       label: 'Testability',   desc: 'Make code easier to unit test' },
]

const EXAMPLES = [
  { label: 'Long function',   code: `def process_order(order_id, user_id, items, discount, shipping_address, payment_method):\n    # 80 lines of mixed logic\n    user = db.query(User).filter(User.id == user_id).first()\n    if not user:\n        raise ValueError("User not found")\n    total = sum(item['price'] * item['qty'] for item in items)\n    if discount:\n        total = total * (1 - discount / 100)\n    # ... payment processing\n    # ... inventory update\n    # ... email notification\n    return {"order_id": order_id, "total": total}` },
  { label: 'Nested conditionals', code: `function getDiscount(user) {\n  if (user) {\n    if (user.isPremium) {\n      if (user.yearsActive > 5) {\n        return 0.3\n      } else {\n        return 0.2\n      }\n    } else {\n      if (user.referralCount > 10) {\n        return 0.1\n      } else {\n        return 0\n      }\n    }\n  }\n  return 0\n}` },
  { label: 'God class',       code: `class App:\n    def __init__(self):\n        self.db = Database()\n        self.cache = Redis()\n        self.mailer = Mailer()\n    def create_user(self, data): ...\n    def send_email(self, to, body): ...\n    def cache_get(self, key): ...\n    def process_payment(self, amount): ...\n    def generate_report(self): ...` },
]

function RefactorResult({ result }) {
  const [copiedIdx, setCopiedIdx] = useState(null)

  const copy = (text, idx) => {
    navigator.clipboard.writeText(text)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 2000)
  }

  return (
    <div style={{
      background: 'var(--bg-surface)', border: '1px solid var(--border-mid)',
      borderRadius: 12, overflow: 'hidden', marginBottom: 16
    }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px', background: 'var(--bg-elevated)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', gap: 10
      }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8, flexShrink: 0,
          background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <Sparkles size={14} color="#fff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            Refactor Analysis
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
            {result.refactor_type} · {result.suggestions?.length || 0} suggestions
          </div>
        </div>
        <button onClick={() => copy(result.full_response, 'all')} className="viewer-btn"
          style={{ color: copiedIdx === 'all' ? 'var(--success)' : undefined }}>
          {copiedIdx === 'all' ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy all</>}
        </button>
      </div>

      <div style={{ padding: '16px' }}>

        {/* Summary */}
        {result.summary && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, marginBottom: 14,
            background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.25)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#A78BFA', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
              Summary
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {result.summary}
            </div>
          </div>
        )}

        {/* Suggestions list */}
        {result.suggestions?.map((s, i) => (
          <div key={i} style={{
            padding: '12px 14px', borderRadius: 8, marginBottom: 10,
            background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
              <div style={{
                width: 20, height: 20, borderRadius: 6, flexShrink: 0,
                background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontWeight: 700, color: '#A78BFA', marginTop: 1
              }}>{i + 1}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {s.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {s.description}
                </div>
              </div>
            </div>

            {/* Before/After code */}
            {(s.before || s.after) && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
                {s.before && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 4 }}>
                      ✗ Before
                    </div>
                    <div style={{ borderRadius: 6, overflow: 'hidden', border: '1px solid rgba(239,68,68,0.2)' }}>
                      <pre style={{
                        margin: 0, padding: '10px 12px', fontSize: 11,
                        fontFamily: 'var(--font-code)', color: 'var(--text-secondary)',
                        background: 'rgba(239,68,68,0.05)', whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all', maxHeight: 160, overflow: 'auto'
                      }}>{s.before}</pre>
                    </div>
                  </div>
                )}
                {s.after && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 4 }}>
                      ✓ After
                      <button onClick={() => copy(s.after, i)} style={{
                        marginLeft: 'auto', background: 'none', border: 'none',
                        cursor: 'pointer', color: copiedIdx === i ? 'var(--success)' : 'var(--text-muted)',
                        display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontFamily: 'var(--font-ui)'
                      }}>
                        {copiedIdx === i ? <><Check size={9} />Copied</> : <><Copy size={9} />Copy</>}
                      </button>
                    </div>
                    <div style={{ borderRadius: 6, overflow: 'hidden', border: '1px solid rgba(34,197,94,0.2)' }}>
                      <pre style={{
                        margin: 0, padding: '10px 12px', fontSize: 11,
                        fontFamily: 'var(--font-code)', color: 'var(--text-primary)',
                        background: 'rgba(34,197,94,0.05)', whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all', maxHeight: 160, overflow: 'auto'
                      }}>{s.after}</pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Related files */}
        {result.related_files?.length > 0 && (
          <div style={{ marginTop: 4 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
              Related files
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {result.related_files.map((f, i) => (
                <span key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 5, fontSize: 11,
                  fontFamily: 'var(--font-code)', color: '#A78BFA',
                  background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.25)',
                  padding: '3px 10px', borderRadius: 20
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

export default function RefactorPanel({ repoId, repoName }) {
  const [code,         setCode]         = useState('')
  const [refactorType, setRefactorType] = useState('general')
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState(null)
  const [results,      setResults]      = useState([])
  const resultsRef = useRef(null)

  const MAX_CODE_CHARS = 3000

  const analyze = async (customCode) => {
    let finalCode = customCode || code
    if (!finalCode.trim() || !repoId) return

    // Truncate if too large
    let truncated = false
    if (finalCode.length > MAX_CODE_CHARS) {
      finalCode = finalCode.slice(0, MAX_CODE_CHARS)
      truncated = true
    }

    setLoading(true)
    setError(truncated
      ? '⚠️ Code truncated to 3000 chars to fit AI limits. For best results paste a single function or class.'
      : null)

    try {
      const typeLabel = REFACTOR_TYPES.find(t => t.id === refactorType)?.label || 'General'

      const res = await api.post('/api/chat/message', {
        repo_id: repoId,
        message: `You are a code refactoring expert. Analyze the code below and provide exactly 3 refactoring suggestions focused on ${typeLabel.toLowerCase()} improvements.

CODE TO REFACTOR:
\`\`\`
${finalCode}
\`\`\`

You MUST respond using EXACTLY this format with no deviations:

SUMMARY: Write 2-3 sentences about the main issues found.

SUGGESTION 1:
TITLE: Short name for this suggestion
DESCRIPTION: Why this improvement matters
BEFORE:
\`\`\`
paste the original problematic snippet here
\`\`\`
AFTER:
\`\`\`
paste the improved version here
\`\`\`

SUGGESTION 2:
TITLE: Short name for this suggestion
DESCRIPTION: Why this improvement matters
BEFORE:
\`\`\`
paste the original problematic snippet here
\`\`\`
AFTER:
\`\`\`
paste the improved version here
\`\`\`

SUGGESTION 3:
TITLE: Short name for this suggestion
DESCRIPTION: Why this improvement matters
BEFORE:
\`\`\`
paste the original problematic snippet here
\`\`\`
AFTER:
\`\`\`
paste the improved version here
\`\`\`

Do not add any text before SUMMARY or after the last code block.`,
      })

      const raw = res.data.answer || ''

      // Parse summary
      const summaryMatch = raw.match(/SUMMARY:\s*([\s\S]*?)(?=\nSUGGESTION|\n\n)/i)
      const summary = summaryMatch ? summaryMatch[1].trim() : null

      // Parse suggestions — split on SUGGESTION followed by a number
      const suggestions = []
      const suggestionBlocks = raw.split(/\nSUGGESTION\s*\d+\s*:/i).slice(1)

      suggestionBlocks.forEach(block => {
        const titleMatch   = block.match(/TITLE:\s*(.+)/i)
        const descMatch    = block.match(/DESCRIPTION:\s*([\s\S]*?)(?=BEFORE:|AFTER:|SUGGESTION|\n\n\n|$)/i)
        const beforeBlocks = [...block.matchAll(/BEFORE:\s*```[\w]*\n([\s\S]*?)```/gi)]
        const afterBlocks  = [...block.matchAll(/AFTER:\s*```[\w]*\n([\s\S]*?)```/gi)]

        const before = beforeBlocks[0]?.[1]?.trim() || null
        const after  = afterBlocks[0]?.[1]?.trim()  || null

        if (titleMatch || descMatch) {
          suggestions.push({
            title:       titleMatch?.[1]?.trim() || 'Improvement',
            description: descMatch?.[1]?.trim()  || '',
            before,
            after,
          })
        }
      })

      setResults(prev => [{
        id: Date.now(),
        input: finalCode,
        refactor_type: typeLabel,
        summary,
        suggestions: suggestions.length > 0 ? suggestions : null,
        related_files: res.data.referenced_files || [],
        full_response: raw,
      }, ...prev])

      if (!customCode) setCode('')
      setTimeout(() => { if (resultsRef.current) resultsRef.current.scrollTop = 0 }, 50)
    } catch (e) {
      setError(e.response?.data?.detail || 'Analysis failed. Check your backend connection.')
    } finally {
      setLoading(false)
    }
  }

  const handleKey = e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); analyze() }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-base)' }}>

      {/* Header */}
      <div style={{ padding: '12px 20px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Wrench size={16} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Refactor Suggestions</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Paste code — AI suggests improvements matching{' '}
              <span style={{ color: 'var(--accent-bright)' }}>{repoName || 'your codebase'}</span> style
            </div>
          </div>
          {results.length > 0 && (
            <button onClick={() => setResults([])} className="viewer-btn" style={{ marginLeft: 'auto' }}>
              <X size={12} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div ref={resultsRef} style={{ flex: 1, overflow: 'auto', padding: '16px 20px', minHeight: 0 }}>

        {/* Empty state */}
        {results.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '32px 0 24px' }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, margin: '0 auto 16px',
              background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Wrench size={24} color="#8B5CF6" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
              Paste any function or class
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 400, margin: '0 auto 28px' }}>
              AI analyzes it against your codebase patterns and shows before/after improvements
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 12 }}>
              Try an example
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {EXAMPLES.map(ex => (
                <button key={ex.label} onClick={() => { setCode(ex.code); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '8px 14px', borderRadius: 20,
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
                    cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)',
                    fontFamily: 'var(--font-ui)', transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(139,92,246,0.5)'; e.currentTarget.style.color = '#A78BFA' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-mid)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
                >
                  <Wrench size={12} /> {ex.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {results.map(result => (
          <div key={result.id}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
              <div style={{
                maxWidth: '80%', padding: '10px 14px',
                borderRadius: '12px 12px 4px 12px',
                background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
              }}>
                <div style={{ fontSize: 10, color: '#A78BFA', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {result.refactor_type} refactor
                </div>
                <pre style={{
                  margin: 0, fontSize: 11, fontFamily: 'var(--font-code)',
                  color: 'var(--text-secondary)', whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all', maxHeight: 100, overflow: 'auto'
                }}>{result.input.slice(0, 300)}{result.input.length > 300 ? '...' : ''}</pre>
              </div>
            </div>
            <RefactorResult result={result} />
          </div>
        ))}

        {/* Loading */}
        {loading && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '16px 18px', background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)', borderRadius: 12, marginBottom: 16
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, flexShrink: 0,
              background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Loader2 size={15} color="#fff" className="spin" />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 3 }}>Analyzing code...</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Finding refactoring opportunities</div>
            </div>
          </div>
        )}

        {error && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16,
            padding: '12px 16px', borderRadius: 10,
            background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)'
          }}>
            <AlertCircle size={15} color="var(--danger)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: 'var(--danger)', flex: 1 }}>{error}</span>
            <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Input */}
      <div style={{ padding: '12px 20px 16px', background: 'var(--bg-surface)', borderTop: '1px solid var(--border-subtle)', flexShrink: 0 }}>

        {/* Refactor type selector */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {REFACTOR_TYPES.map(t => (
            <button key={t.id} onClick={() => setRefactorType(t.id)}
              title={t.desc}
              style={{
                fontSize: 11, padding: '3px 10px', borderRadius: 20, cursor: 'pointer',
                fontFamily: 'var(--font-ui)', fontWeight: refactorType === t.id ? 600 : 400,
                border: `1px solid ${refactorType === t.id ? 'rgba(139,92,246,0.6)' : 'var(--border-subtle)'}`,
                background: refactorType === t.id ? 'rgba(139,92,246,0.12)' : 'transparent',
                color: refactorType === t.id ? '#A78BFA' : 'var(--text-muted)',
                transition: 'all 0.15s'
              }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{
          background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
          borderRadius: 12, overflow: 'hidden', transition: 'box-shadow 0.2s'
        }}
          onFocusCapture={e => e.currentTarget.style.boxShadow = '0 0 0 2px rgba(139,92,246,0.25)'}
          onBlurCapture={e => e.currentTarget.style.boxShadow = 'none'}
        >
          <textarea
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={handleKey}
            placeholder={'Paste a function, class, or code snippet to refactor...\n\nExample:\ndef get_user(id):\n    user = db.execute("SELECT * FROM users WHERE id=" + id)\n    return user'}
            rows={2}
            style={{
              width: '100%', background: 'none', border: 'none', outline: 'none',
              padding: '12px 14px', fontSize: 12, color: 'var(--text-primary)',
              fontFamily: 'var(--font-code)', resize: 'none', lineHeight: 1.6,
              boxSizing: 'border-box', minHeight: 70
            }}
          />
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 12px', borderTop: '1px solid var(--border-subtle)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Lightbulb size={11} color="#A78BFA" />
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Paste a single function or class · max 3000 chars
              </span>
            </div>
            <span style={{
              fontSize: 11,
              color: code.length > 2500 ? 'var(--danger)' : code.length > 1800 ? 'var(--warning)' : 'var(--text-muted)',
              fontFamily: 'var(--font-code)'
            }}>
              {code.length}/3000
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {code && (
                <button onClick={() => setCode('')} className="viewer-btn">
                  <RotateCcw size={11} /> Clear
                </button>
              )}
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Ctrl+Enter</span>
              <button
                onClick={() => analyze()}
                disabled={loading || !code.trim()}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: loading || !code.trim()
                    ? 'var(--bg-card)'
                    : 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
                  color: loading || !code.trim() ? 'var(--text-muted)' : '#fff',
                  fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-ui)', transition: 'all 0.15s'
                }}
              >
                {loading ? <><Loader2 size={13} className="spin" /> Analyzing...</> : <><Zap size={13} /> Refactor</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}