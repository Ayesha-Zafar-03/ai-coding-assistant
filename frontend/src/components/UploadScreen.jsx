import { useState } from 'react'
import { repoAPI } from '../api/client'
import api from '../api/client'
import { Github, Upload, Loader2, CheckCircle, XCircle, Zap, Folder, Trash2, ArrowRight, Cpu, Search, Bot, Package } from 'lucide-react'

export default function UploadScreen({ repos, onRepoReady, onSelectRepo, onRefresh }) {
  const [tab, setTab] = useState('github')
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState(null) // null | 'uploading' | 'processing' | 'done' | 'error'
  const [statusMsg, setStatusMsg] = useState('')
  const [progress, setProgress] = useState(0)

  const progressSteps = {
    pending:   10,
    cloning:   30,
    parsing:   55,
    embedding: 80,
    ready:     100,
  }

  const pollStatus = (id, name) => {
    setStatus('processing')
    const interval = setInterval(async () => {
      try {
        const res = await repoAPI.getStatus(id)
        const { status: s, progress_message, file_count, chunk_count } = res.data
        setProgress(progressSteps[s] || 10)
        setStatusMsg(progress_message)

        if (s === 'ready') {
          clearInterval(interval)
          setStatusMsg('Generating vector embeddings...')
          setProgress(85)
          await repoAPI.embed(id)

          // Poll until embed complete
          const embedPoll = setInterval(async () => {
            try {
              const r2 = await repoAPI.getStatus(id)
              setProgress(100)
              setStatus('done')
              setStatusMsg(`Ready! ${r2.data.file_count} files · ${r2.data.chunk_count} chunks indexed`)
              clearInterval(embedPoll)
              setTimeout(() => {
                onRepoReady({ id, name, file_count: r2.data.file_count, chunk_count: r2.data.chunk_count, status: 'ready' })
              }, 1200)
            } catch { clearInterval(embedPoll) }
          }, 4000)
        } else if (s === 'failed') {
          clearInterval(interval)
          setStatus('error')
          setStatusMsg('Indexing failed. Check the URL and try again.')
        }
      } catch {
        clearInterval(interval)
        setStatus('error')
        setStatusMsg('Connection error. Is your backend running?')
      }
    }, 3000)
  }

  const handleGithub = async () => {
    if (!url.trim()) return
    setStatus('uploading')
    setProgress(5)
    setStatusMsg('Connecting to GitHub...')
    const name = url.split('/').pop().replace('.git', '') || 'repository'
    try {
      const res = await repoAPI.ingest(url)
      pollStatus(res.data.id, name)
    } catch {
      setStatus('error')
      setStatusMsg('Failed. Make sure the URL is a valid public GitHub repo.')
    }
  }

  const handleZip = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const maxSize = 500 * 1024 * 1024 // 500MB
    if (file.size > maxSize) {
      setStatus('error')
      setStatusMsg('File too large. Maximum size is 500MB.')
      return
    }
    setStatus('uploading')
    setProgress(5)
    setStatusMsg(`Uploading ${file.name}...`)
    const name = file.name.replace('.zip', '')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post('/api/repos/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          const pct = Math.round((e.loaded / e.total) * 25)
          setProgress(pct)
          setStatusMsg(`Uploading... ${Math.round((e.loaded / e.total) * 100)}%`)
        }
      })
      pollStatus(res.data.id, name)
    } catch {
      setStatus('error')
      setStatusMsg('ZIP upload failed. Try again.')
    }
  }

  const handleDelete = async (id, e) => {
    e.stopPropagation()
    try {
      await repoAPI.deleteRepo(id)
      onRefresh()
    } catch {}
  }

  const isProcessing = status === 'uploading' || status === 'processing'

  return (
    <div className="upload-screen">
      {/* Left panel */}
      <div className="upload-left">
        <div className="upload-brand">
          <div className="brand-icon"><Zap size={20} /></div>
          <span className="brand-name">CodeMind</span>
          <span className="brand-tag">AI</span>
        </div>

        <div className="upload-hero">
          <h1 className="hero-title">Chat with<br />your codebase</h1>
          <p className="hero-sub">Index any GitHub repository or ZIP file and ask questions in plain English. Get answers with exact file references.</p>
        </div>

        <div className="feature-list">
          {[
            { icon: <Cpu size={15} color="var(--accent-bright)" />, text: 'AST parsing extracts every function & class' },
            { icon: <Search size={15} color="var(--accent-bright)" />, text: 'Semantic search across all your code' },
            { icon: <Bot size={15} color="var(--accent-bright)" />, text: 'Groq LLM answers with file + line citations' },
            { icon: <Package size={15} color="var(--accent-bright)" />, text: 'GitHub URLs or ZIP files up to 500MB' },
          ].map((f, i) => (
            <div key={i} className="feature-item">
              <span className="feature-icon">{f.icon}</span>
              <span className="feature-text">{f.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="upload-right">
        <div className="upload-card">
          <h2 className="upload-card-title">Index a Repository</h2>
          <p className="upload-card-sub">Paste a GitHub URL or upload a ZIP file to get started</p>

          {/* Tab switcher */}
          <div className="upload-tab-bar">
            <button
              className={`upload-tab-btn ${tab === 'github' ? 'utab-active' : ''}`}
              onClick={() => setTab('github')}
              disabled={isProcessing}
            >
              <Github size={15} /> GitHub URL
            </button>
            <button
              className={`upload-tab-btn ${tab === 'zip' ? 'utab-active' : ''}`}
              onClick={() => setTab('zip')}
              disabled={isProcessing}
            >
              <Upload size={15} /> ZIP File
            </button>
          </div>

          {/* GitHub input */}
          {tab === 'github' && (
            <div className="github-input-group">
              <div className="github-prefix">
                <Github size={14} />
                <span>github.com/</span>
              </div>
              <input
                className="github-input"
                type="text"
                value={url}
                onChange={e => setUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleGithub()}
                placeholder="owner/repository"
                disabled={isProcessing}
              />
            </div>
          )}

          {/* ZIP drop */}
          {tab === 'zip' && (
            <label className={`zip-upload-area ${isProcessing ? 'zip-disabled' : ''}`}>
              <div className="zip-icon-wrap">
                <Folder size={28} color="var(--accent-bright)" />
              </div>
              <span className="zip-main-text">Click to upload ZIP file</span>
              <span className="zip-sub-text">Maximum file size: 500MB</span>
              <input
                type="file"
                accept=".zip"
                style={{ display: 'none' }}
                onChange={handleZip}
                disabled={isProcessing}
              />
            </label>
          )}

          {/* Submit button (GitHub only) */}
          {tab === 'github' && (
            <button
              className="index-btn"
              onClick={handleGithub}
              disabled={isProcessing || !url.trim()}
            >
              {isProcessing
                ? <><Loader2 size={16} className="spin" /> Processing...</>
                : <><span>Index Repository</span> <ArrowRight size={16} /></>
              }
            </button>
          )}

          {/* Progress bar */}
          {status && (
            <div className="progress-section">
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{
                    width: `${progress}%`,
                    background: status === 'error' ? 'var(--danger)' : status === 'done' ? 'var(--success)' : 'var(--accent)'
                  }}
                />
              </div>
              <div className="progress-msg-row">
                {status === 'done' && <CheckCircle size={13} color="var(--success)" />}
                {status === 'error' && <XCircle size={13} color="var(--danger)" />}
                {isProcessing && <Loader2 size={13} className="spin" color="var(--accent-bright)" />}
                <span className={`progress-msg ${status === 'error' ? 'msg-error' : status === 'done' ? 'msg-done' : 'msg-info'}`}>
                  {statusMsg}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Existing repos */}
        {repos.length > 0 && (
          <div className="existing-repos">
            <div className="existing-label">Previously indexed</div>
            {repos.map(repo => (
              <div
                key={repo.id}
                className="existing-repo-row"
                onClick={() => onSelectRepo(repo)}
              >
                <div className="existing-repo-info">
                  <div className={`mini-dot ${repo.status === 'ready' ? 'dot-ready' : 'dot-pending'}`} />
                  <div>
                    <div className="existing-repo-name">{repo.name}</div>
                    <div className="existing-repo-meta">{repo.file_count} files · {repo.chunk_count} chunks</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ArrowRight size={14} color="var(--text-muted)" />
                  <button
                    className="mini-delete"
                    onClick={e => handleDelete(repo.id, e)}
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}