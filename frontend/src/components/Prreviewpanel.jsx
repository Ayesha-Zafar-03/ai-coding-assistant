import { useState, useRef, useEffect } from 'react'
import {
  GitPullRequest, Sparkles, Copy, Check, Loader2,
  AlertCircle, X, FileCode, Lightbulb, Zap,
  ThumbsUp, ThumbsDown, AlertTriangle, Info, ClipboardPaste
} from 'lucide-react'
import api from '../api/client'

const EXAMPLE_DIFF = `diff --git a/app/services/auth.py b/app/services/auth.py
index 3a2f1b..9c4e2d 100644
--- a/app/services/auth.py
+++ b/app/services/auth.py
@@ -12,8 +12,12 @@ def verify_token(token: str):
-    payload = jwt.decode(token, SECRET_KEY)
-    return payload['user_id']
+    try:
+        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
+        user_id = payload.get('sub')
+        if not user_id:
+            raise ValueError("Missing subject claim")
+        return user_id
+    except jwt.ExpiredSignatureError:
+        raise HTTPException(status_code=401, detail="Token expired")`

const SEVERITY_CONFIG = {
  critical:   { color: '#EF4444', bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.25)',   icon: AlertCircle,    label: 'Critical' },
  warning:    { color: '#F97316', bg: 'rgba(249,115,22,0.08)',  border: 'rgba(249,115,22,0.25)',  icon: AlertTriangle,  label: 'Warning' },
  suggestion: { color: '#3B82F6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)', icon: Info,           label: 'Suggestion' },
  positive:   { color: '#22C55E', bg: 'rgba(34,197,94,0.08)',  border: 'rgba(34,197,94,0.25)',  icon: ThumbsUp,       label: 'Good' },
}

function ReviewComment({ comment }) {
  const cfg = SEVERITY_CONFIG[comment.type] || SEVERITY_CONFIG.suggestion
  const Icon = cfg.icon
  return (
    <div style={{ padding: '12px 14px', borderRadius: 8, marginBottom: 8, background: cfg.bg, border: `1px solid ${cfg.border}` }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0, background: cfg.bg, border: `1px solid ${cfg.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
          <Icon size={12} color={cfg.color} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.6px' }}>{cfg.label}</span>
            {comment.file && (
              <span style={{ fontSize: 10, fontFamily: 'var(--font-code)', color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '1px 7px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                <FileCode size={9} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                {comment.file.split('/').pop()}{comment.line ? `:${comment.line}` : ''}
              </span>
            )}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.65 }}>{comment.comment}</div>
          {comment.suggestion && (
            <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Suggestion</div>
              <pre style={{ margin: 0, fontSize: 11, fontFamily: 'var(--font-code)', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{comment.suggestion}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function PRResult({ result }) {
  const [copied, setCopied] = useState(false)
  const criticals   = result.comments?.filter(c => c.type === 'critical') || []
  const warnings    = result.comments?.filter(c => c.type === 'warning') || []
  const suggestions = result.comments?.filter(c => c.type === 'suggestion') || []
  const positives   = result.comments?.filter(c => c.type === 'positive') || []

  const verdictConfig = {
    approve:           { color: '#22C55E', bg: 'rgba(34,197,94,0.1)',  label: '✓ Approve',           desc: 'Looks good to merge' },
    approve_with_nits: { color: '#3B82F6', bg: 'rgba(59,130,246,0.1)', label: '✓ Approve with nits', desc: 'Minor issues to address' },
    request_changes:   { color: '#F97316', bg: 'rgba(249,115,22,0.1)', label: '⚠ Request Changes',   desc: 'Issues must be fixed before merge' },
    block:             { color: '#EF4444', bg: 'rgba(239,68,68,0.1)',  label: '✗ Block',              desc: 'Critical issues — do not merge' },
  }
  const verdict = verdictConfig[result.verdict] || verdictConfig.approve_with_nits

  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-mid)', borderRadius: 12, overflow: 'hidden', marginBottom: 16 }}>
      <div style={{ padding: '12px 16px', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, flexShrink: 0, background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <GitPullRequest size={14} color="#fff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>PR Review</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{result.comments?.length || 0} comments · {result.files_changed || 0} files</div>
        </div>
        <div style={{ padding: '5px 12px', borderRadius: 8, background: verdict.bg, border: `1px solid ${verdict.color}33` }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: verdict.color }}>{verdict.label}</div>
          <div style={{ fontSize: 10, color: verdict.color, opacity: 0.8 }}>{verdict.desc}</div>
        </div>
        <button onClick={() => { navigator.clipboard.writeText(result.full_response); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
          className="viewer-btn" style={{ color: copied ? 'var(--success)' : undefined }}>
          {copied ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
        </button>
      </div>

      <div style={{ padding: '16px' }}>
        {result.summary && (
          <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, background: 'var(--accent-soft)', border: '1px solid var(--accent)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-bright)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.6px' }}>Summary</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{result.summary}</div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 14 }}>
          {[
            { label: 'Critical',    count: criticals.length,   color: '#EF4444' },
            { label: 'Warnings',    count: warnings.length,    color: '#F97316' },
            { label: 'Suggestions', count: suggestions.length, color: '#3B82F6' },
            { label: 'Positives',   count: positives.length,   color: '#22C55E' },
          ].map(s => (
            <div key={s.label} style={{ padding: '10px 12px', borderRadius: 8, textAlign: 'center', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.count}</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{s.label}</div>
            </div>
          ))}
        </div>
        {criticals.length > 0 && <div style={{ marginBottom: 12 }}><div style={{ fontSize: 11, fontWeight: 700, color: '#EF4444', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 8 }}>Critical Issues</div>{criticals.map((c, i) => <ReviewComment key={i} comment={c} />)}</div>}
        {warnings.length > 0 && <div style={{ marginBottom: 12 }}><div style={{ fontSize: 11, fontWeight: 700, color: '#F97316', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 8 }}>Warnings</div>{warnings.map((c, i) => <ReviewComment key={i} comment={c} />)}</div>}
        {suggestions.length > 0 && <div style={{ marginBottom: 12 }}><div style={{ fontSize: 11, fontWeight: 700, color: '#3B82F6', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 8 }}>Suggestions</div>{suggestions.map((c, i) => <ReviewComment key={i} comment={c} />)}</div>}
        {positives.length > 0 && <div><div style={{ fontSize: 11, fontWeight: 700, color: '#22C55E', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 8 }}>Good Practices</div>{positives.map((c, i) => <ReviewComment key={i} comment={c} />)}</div>}
      </div>
    </div>
  )
}

export default function PRReviewPanel({ repoId, repoName }) {
  const [diff,    setDiff]    = useState('')
  const [prTitle, setPrTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [results, setResults] = useState([])
  const resultsRef = useRef(null)

  // Load saved results when repo changes
  useEffect(() => {
    if (!repoId) return
    const saved = localStorage.getItem(`pr_${repoId}`)
    if (saved) setResults(JSON.parse(saved))
    else setResults([])
  }, [repoId])

  // Save results whenever they change
  useEffect(() => {
    if (!repoId || results.length === 0) return
    localStorage.setItem(`pr_${repoId}`, JSON.stringify(results))
  }, [results, repoId])

  const review = async () => {
    if (!diff.trim() || !repoId) return
    setLoading(true); setError(null)
    try {
      const res = await api.post('/api/chat/message', {
        repo_id: repoId,
        message: `Review this pull request diff against the codebase.
${prTitle ? `PR Title: ${prTitle}\n` : ''}
DIFF:
\`\`\`diff
${diff}
\`\`\`

Respond in this exact structure:

SUMMARY: (2-3 sentence overview)
VERDICT: (one of: approve / approve_with_nits / request_changes / block)
FILES_CHANGED: (count)

COMMENT 1:
TYPE: (critical/warning/suggestion/positive)
FILE: (filename if applicable)
LINE: (line number if applicable)
COMMENT: (the review comment)
SUGGESTION: (optional improved code)

COMMENT 2:
(same format...)`,
      })

      const raw = res.data.answer || ''
      const summaryMatch = raw.match(/SUMMARY:\s*([\s\S]*?)(?=\nVERDICT:)/i)
      const verdictMatch = raw.match(/VERDICT:\s*(\w+)/i)
      const filesMatch   = raw.match(/FILES_CHANGED:\s*(\d+)/i)
      const verdictRaw   = (verdictMatch?.[1] || '').toLowerCase().replace(/\s+/g, '_')
      const verdict      = ['approve','approve_with_nits','request_changes','block'].includes(verdictRaw) ? verdictRaw : 'approve_with_nits'

      const comments = []
      const commentBlocks = raw.split(/COMMENT\s*\d+:/i).slice(1)
      commentBlocks.forEach(block => {
        const typeMatch       = block.match(/TYPE:\s*(\w+)/i)
        const fileMatch       = block.match(/FILE:\s*(.+)/i)
        const lineMatch       = block.match(/LINE:\s*(\d+)/i)
        const commentMatch    = block.match(/COMMENT:\s*([\s\S]*?)(?=\nSUGGESTION:|\nCOMMENT|\n\n|$)/i)
        const suggestionMatch = block.match(/SUGGESTION:\s*([\s\S]*?)(?=\nCOMMENT|\n\n|$)/i)
        if (commentMatch) {
          comments.push({
            type:       (typeMatch?.[1] || 'suggestion').toLowerCase(),
            file:       fileMatch?.[1]?.trim() || null,
            line:       lineMatch?.[1] || null,
            comment:    commentMatch[1].trim(),
            suggestion: suggestionMatch?.[1]?.trim() || null,
          })
        }
      })

      setResults(prev => [{
        id: Date.now(), diff,
        summary:       summaryMatch?.[1]?.trim() || null,
        verdict,
        files_changed: parseInt(filesMatch?.[1] || '0'),
        comments,
        related_files: res.data.referenced_files || [],
        full_response: raw,
      }, ...prev])

      setDiff(''); setPrTitle('')
      setTimeout(() => { if (resultsRef.current) resultsRef.current.scrollTop = 0 }, 50)
    } catch (e) {
      setError(e.response?.data?.detail || 'Review failed.')
    } finally {
      setLoading(false)
    }
  }

  const paste = async () => {
    try { setDiff(await navigator.clipboard.readText()) } catch {}
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-base)' }}>

      <div style={{ padding: '12px 20px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GitPullRequest size={16} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>PR Review</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Paste a git diff — AI reviews against{' '}
              <span style={{ color: 'var(--accent-bright)' }}>{repoName || 'your codebase'}</span> standards
            </div>
          </div>
          {results.length > 0 && (
            <button onClick={() => { setResults([]); localStorage.removeItem(`pr_${repoId}`) }}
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
              <GitPullRequest size={24} color="#3B82F6" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Paste a git diff to review</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 420, margin: '0 auto 24px' }}>
              Get a verdict, inline comments, and concrete fix suggestions
            </div>
            <button onClick={() => setDiff(EXAMPLE_DIFF)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: 20, background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>
              <GitPullRequest size={13} /> Load example diff
            </button>
          </div>
        )}

        {results.map(result => (
          <div key={result.id}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
                
              <div style={{ maxWidth: '80%', padding: '10px 14px', borderRadius: '12px 12px 4px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)' }}>
                <div style={{ fontSize: 10, color: 'var(--accent-bright)', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Git Diff</div>
                <pre style={{ margin: 0, fontSize: 11, fontFamily: 'var(--font-code)', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 80, overflow: 'auto' }}>{result.diff.slice(0, 200)}{result.diff.length > 200 ? '...' : ''}</pre>
              </div>
            </div>
            <PRResult result={result} />
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 12, marginBottom: 16 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Loader2 size={15} color="#fff" className="spin" />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 3 }}>Reviewing PR...</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Checking against codebase standards</div>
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
        <input value={prTitle} onChange={e => setPrTitle(e.target.value)} placeholder="PR title (optional)"
          style={{ width: '100%', marginBottom: 8, padding: '7px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 8, outline: 'none', fontSize: 12, color: 'var(--text-primary)', fontFamily: 'var(--font-ui)', boxSizing: 'border-box' }}
        />
        <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', borderRadius: 12, overflow: 'hidden' }}>
          <textarea value={diff} onChange={e => setDiff(e.target.value)}
            placeholder={'Paste your git diff here...\n\nGet it with: git diff main..feature-branch'}
            rows={1}
            style={{ width: '100%', background: 'none', border: 'none', outline: 'none', padding: '12px 14px', fontSize: 12, color: 'var(--text-primary)', fontFamily: 'var(--font-code)', resize: 'none', lineHeight: 1.6, boxSizing: 'border-box', minHeight: 60 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderTop: '1px solid var(--border-subtle)' }}>
            <button onClick={paste} className="viewer-btn"><ClipboardPaste size={12} /> Paste diff</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}><Lightbulb size={10} style={{ verticalAlign: 'middle', marginRight: 3 }} />Run: git diff main..your-branch</span>
              <button onClick={review} disabled={loading || !diff.trim()}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer', background: loading || !diff.trim() ? 'var(--bg-card)' : 'linear-gradient(135deg, #3B82F6, #1D4ED8)', color: loading || !diff.trim() ? 'var(--text-muted)' : '#fff', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-ui)', transition: 'all 0.15s' }}>
                {loading ? <><Loader2 size={13} className="spin" /> Reviewing...</> : <><Zap size={13} /> Review PR</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}