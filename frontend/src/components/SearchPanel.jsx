import { useState, useRef, useEffect } from 'react'
import { searchAPI } from '../api/client'
import api from '../api/client'
import { Search, Loader2, FileCode, Hash, AlertCircle, X, ChevronRight, Copy, Check } from 'lucide-react'

const EXAMPLES = ['error handling', 'model training', 'authentication', 'data preprocessing', 'API endpoint', 'database query']

export default function SearchPanel({ repoId }) {
  const [query, setQuery]       = useState('')
  const [results, setResults]   = useState([])
  const [loading, setLoading]   = useState(false)
  const [searched, setSearched] = useState(false)
  const [selected, setSelected] = useState(null)   // selected result
  const [fileContent, setFileContent] = useState(null)
  const [fileLoading, setFileLoading] = useState(false)
  const [copied, setCopied]     = useState(false)
  const codeAreaRef   = useRef(null)
  const highlightRef  = useRef(null)

  // Auto-scroll to highlighted line whenever file loads
  useEffect(() => {
    if (!fileLoading && fileContent && selected?.start_line && highlightRef.current) {
      setTimeout(() => {
        highlightRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 80)
    }
  }, [fileLoading, fileContent])

  const doSearch = async (q) => {
    const sq = q || query
    if (!sq.trim() || !repoId) return
    if (q) setQuery(q)
    setLoading(true)
    setSearched(true)
    setSelected(null)
    setFileContent(null)
    try {
      const res = await searchAPI.semantic(sq, repoId)
      setResults(res.data.results || [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  const openResult = async (r) => {
    setSelected(r)
    setFileContent(null)
    setFileLoading(true)
    try {
      // Try to fetch the file content from backend
      const res = await api.get(`/api/repos/${repoId}/file`, {
        params: { file_path: r.file_path }
      })
      setFileContent(res.data.content)
    } catch {
      // Fallback: show the raw_code chunk we already have from search
      setFileContent(r.raw_code || '// File content not available.\n// The code chunk for this result:\n\n' + (r.raw_code || ''))
    } finally {
      setFileLoading(false)
    }
  }

  const closeViewer = () => {
    setSelected(null)
    setFileContent(null)
  }

  const copyCode = () => {
    const text = fileContent || selected?.raw_code || ''
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const scoreClass = (s) => s >= 0.75 ? 'score-hi' : s >= 0.5 ? 'score-md' : 'score-lo'

  // Highlight the matched lines and attach ref to first highlighted line
  const renderCode = (content, startLine) => {
    if (!content) return null
    const lines = content.split('\n')
    let firstHighlight = true
    return lines.map((line, i) => {
      const lineNum = i + 1
      const isHighlighted = selected && startLine &&
        lineNum >= startLine &&
        lineNum <= (selected.end_line || startLine + 20)
      const isFirst = isHighlighted && firstHighlight
      if (isFirst) firstHighlight = false
      return (
        <div
          key={i}
          ref={isFirst ? highlightRef : null}
          className={`code-line ${isHighlighted ? 'code-line-highlight' : ''}`}
        >
          <span className="code-line-num">{lineNum}</span>
          <span className="code-line-text">{line || ' '}</span>
        </div>
      )
    })
  }

  return (
    <div className="search-wrap">
      {/* Left: search list */}
      <div className={`search-left ${selected ? 'search-left-narrow' : ''}`}>

        {/* Header */}
        <div className="search-header">
          <div className="search-title">Semantic Code Search</div>
          <div className="search-subtitle">Search by meaning — click any result to view the file</div>

          <div className="search-box">
            <Search size={16} color="var(--text-muted)" />
            <input
              className="search-input"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && doSearch()}
              placeholder='Try "error handling" or "model training"...'
            />
            <button
              className="search-go"
              onClick={() => doSearch()}
              disabled={loading || !query.trim()}
            >
              {loading
                ? <Loader2 size={14} className="spin" />
                : <Search size={14} />
              }
            </button>
          </div>

          {!searched && (
            <div className="search-pills-row">
              <span className="pills-label">Try:</span>
              {EXAMPLES.map(e => (
                <button key={e} className="search-pill" onClick={() => doSearch(e)}>{e}</button>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="search-results-area">
          {loading && [1,2,3,4].map(i => (
            <div key={i} className="skeleton" style={{ height: 82, opacity: 1 - i * 0.18 }} />
          ))}

          {!loading && searched && results.length > 0 && (
            <div className="results-count">{results.length} results — click to open file</div>
          )}

          {!loading && searched && results.length === 0 && (
            <div className="search-empty">
              <div className="search-empty-icon"><AlertCircle size={22} color="var(--text-muted)" /></div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>No results found</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Try different keywords</div>
            </div>
          )}

          {!loading && !searched && (
            <div className="search-empty">
              <div className="search-empty-icon"><Search size={22} color="var(--text-muted)" /></div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Type a query above and press Enter</div>
            </div>
          )}

          {!loading && results.map((r, i) => (
            <div
              key={i}
              className={`result-card ${selected?.chunk_id === r.chunk_id || selected?.name === r.name ? 'result-card-active' : ''}`}
              onClick={() => openResult(r)}
            >
              <div className="result-top">
                <span className="result-name">{r.name || 'Unnamed'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className={`score-badge ${scoreClass(r.score)}`}>
                    {Math.round(r.score * 100)}%
                  </span>
                  <ChevronRight size={13} color="var(--text-muted)" />
                </div>
              </div>
              <div className="result-path">
                <FileCode size={11} />
                <span>{r.file_path}</span>
                {r.start_line && (
                  <>
                    <span style={{ color: 'var(--border-mid)' }}>·</span>
                    <Hash size={10} />
                    <span>line {r.start_line}</span>
                  </>
                )}
              </div>
              <span className="result-type">{r.chunk_type || 'code'}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: file viewer */}
      {selected && (
        <div className="file-viewer">
          {/* Viewer header */}
          <div className="viewer-header">
            <div className="viewer-header-left">
              <FileCode size={14} color="var(--accent-bright)" />
              <span className="viewer-filename">{selected.file_path}</span>
              {selected.start_line && (
                <span className="viewer-line-badge">line {selected.start_line}</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="viewer-btn" onClick={copyCode} title="Copy code">
                {copied ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button className="viewer-btn viewer-btn-close" onClick={closeViewer} title="Close">
                <X size={13} />
              </button>
            </div>
          </div>

          {/* Function info bar */}
          <div className="viewer-info-bar">
            <span className="result-type" style={{ marginRight: 8 }}>{selected.chunk_type || 'code'}</span>
            <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'var(--font-code)', color: 'var(--accent-bright)' }}>
              {selected.name}
            </span>
            <span className={`score-badge ${scoreClass(selected.score)}`} style={{ marginLeft: 'auto' }}>
              {Math.round(selected.score * 100)}% match
            </span>
          </div>

          {/* Code area */}
          <div className="viewer-code-area" ref={codeAreaRef}>
            {fileLoading && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: 'var(--text-muted)' }}>
                <Loader2 size={18} className="spin" />
                <span style={{ fontSize: 13 }}>Loading file...</span>
              </div>
            )}

            {!fileLoading && (
              <div className="code-block">
                {renderCode(
                  fileContent || selected.raw_code || '// No content available',
                  fileContent ? selected.start_line : 1
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}