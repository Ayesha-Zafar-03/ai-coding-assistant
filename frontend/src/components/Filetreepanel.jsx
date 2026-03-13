import { useState, useEffect, useCallback } from 'react'
import {
  FolderOpen, Folder, FileCode, ChevronRight, ChevronDown,
  Search, X, RefreshCw, Loader2, Copy, Check, FileText,
  AlertCircle, Code2
} from 'lucide-react'
import api from '../api/client'

// ── File type icons & colors ──────────────────────────────────────────────────
const EXT_META = {
  py:   { color: '#3B82F6', label: 'Python' },
  js:   { color: '#F59E0B', label: 'JavaScript' },
  jsx:  { color: '#06B6D4', label: 'React' },
  ts:   { color: '#818CF8', label: 'TypeScript' },
  tsx:  { color: '#A78BFA', label: 'React TS' },
  json: { color: '#6B7280', label: 'JSON' },
  md:   { color: '#34D399', label: 'Markdown' },
  css:  { color: '#EC4899', label: 'CSS' },
  html: { color: '#F97316', label: 'HTML' },
  env:  { color: '#FACC15', label: 'Env' },
  txt:  { color: '#94A3B8', label: 'Text' },
  yml:  { color: '#FB923C', label: 'YAML' },
  yaml: { color: '#FB923C', label: 'YAML' },
  toml: { color: '#A78BFA', label: 'TOML' },
  sh:   { color: '#22C55E', label: 'Shell' },
}

const getExt  = p => p?.split('.').pop()?.toLowerCase() || ''
const getMeta = p => EXT_META[getExt(p)] || { color: '#64748B', label: getExt(p).toUpperCase() || 'File' }

// ── Build tree from flat file list ───────────────────────────────────────────
function buildTree(filePaths) {
  const root = { name: '', children: {}, files: [], path: '' }

  filePaths.forEach(filePath => {
    const parts = filePath.split('/')
    let node = root
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i]
      if (!node.children[part]) {
        node.children[part] = {
          name: part,
          children: {},
          files: [],
          path: parts.slice(0, i + 1).join('/')
        }
      }
      node = node.children[part]
    }
    node.files.push(filePath)
  })

  return root
}

function countFiles(node) {
  let count = node.files.length
  Object.values(node.children).forEach(child => { count += countFiles(child) })
  return count
}

// ── Tree Node Component ────────────────────────────────────────────────────────
function TreeFolder({ name, node, depth, onFileClick, selectedFile, searchQuery, expandAll }) {
  const [open, setOpen] = useState(depth === 0 || expandAll)
  const total = countFiles(node)

  useEffect(() => { if (expandAll) setOpen(true) }, [expandAll])
  useEffect(() => { if (searchQuery) setOpen(true) }, [searchQuery])

  const sortedFolders = Object.entries(node.children).sort(([a],[b]) => a.localeCompare(b))
  const sortedFiles   = [...node.files].sort((a,b) => a.split('/').pop().localeCompare(b.split('/').pop()))

  const matchesSearch = f => !searchQuery || f.toLowerCase().includes(searchQuery.toLowerCase())
  const visibleFiles  = sortedFiles.filter(matchesSearch)
  const hasVisibleContent = visibleFiles.length > 0 ||
    sortedFolders.some(([,child]) => countFiles(child) > 0)

  if (searchQuery && !hasVisibleContent) return null

  return (
    <div>
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 5,
          padding: `5px 8px 5px ${12 + depth * 14}px`,
          cursor: 'pointer', borderRadius: 6, userSelect: 'none',
          transition: 'background 0.1s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        {open
          ? <ChevronDown  size={12} color="var(--text-muted)" style={{flexShrink:0}}/>
          : <ChevronRight size={12} color="var(--text-muted)" style={{flexShrink:0}}/>
        }
        {open
          ? <FolderOpen size={14} color="#FACC15" style={{flexShrink:0}}/>
          : <Folder     size={14} color="#FACC15" style={{flexShrink:0}}/>
        }
        <span style={{fontSize:13,color:'var(--text-secondary)',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'var(--font-ui)'}}>
          {name}
        </span>
        <span style={{fontSize:10,color:'var(--text-muted)',background:'var(--bg-elevated)',padding:'1px 6px',borderRadius:10,flexShrink:0,fontFamily:'var(--font-code)'}}>
          {total}
        </span>
      </div>

      {open && (
        <div>
          {sortedFolders.map(([folderName, child]) => (
            <TreeFolder
              key={folderName}
              name={folderName}
              node={child}
              depth={depth + 1}
              onFileClick={onFileClick}
              selectedFile={selectedFile}
              searchQuery={searchQuery}
              expandAll={expandAll}
            />
          ))}
          {visibleFiles.map(filePath => (
            <TreeFile
              key={filePath}
              filePath={filePath}
              depth={depth + 1}
              onClick={() => onFileClick(filePath)}
              selected={selectedFile === filePath}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function TreeFile({ filePath, depth, onClick, selected, searchQuery }) {
  const name = filePath.split('/').pop()
  const meta = getMeta(filePath)

  const highlightName = () => {
    if (!searchQuery) return name
    const idx = name.toLowerCase().indexOf(searchQuery.toLowerCase())
    if (idx === -1) return name
    return (
      <>
        {name.slice(0, idx)}
        <mark style={{background:'rgba(250,204,21,0.35)',color:'inherit',borderRadius:2,padding:'0 1px'}}>
          {name.slice(idx, idx + searchQuery.length)}
        </mark>
        {name.slice(idx + searchQuery.length)}
      </>
    )
  }

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: `5px 8px 5px ${16 + depth * 14}px`,
        cursor: 'pointer', borderRadius: 6,
        background: selected ? 'var(--accent-soft)' : 'transparent',
        borderLeft: selected ? '2px solid var(--accent)' : '2px solid transparent',
        transition: 'background 0.1s',
      }}
      onMouseEnter={e => { if (!selected) e.currentTarget.style.background = 'var(--bg-elevated)' }}
      onMouseLeave={e => { if (!selected) e.currentTarget.style.background = 'transparent' }}
    >
      <FileCode size={13} color={meta.color} style={{flexShrink:0}}/>
      <span style={{
        fontSize: 12, fontFamily: 'var(--font-code)',
        color: selected ? 'var(--accent-bright)' : 'var(--text-secondary)',
        flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
      }}>
        {highlightName()}
      </span>
      <span style={{
        fontSize: 10, color: meta.color, flexShrink: 0,
        fontFamily: 'var(--font-code)', opacity: 0.8
      }}>
        .{getExt(filePath)}
      </span>
    </div>
  )
}

// ── File Viewer ────────────────────────────────────────────────────────────────
function FileViewer({ repoId, filePath, onClose }) {
  const [content,  setContent]  = useState(null)
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState(null)
  const [copied,   setCopied]   = useState(false)
  const [wrapCode, setWrapCode] = useState(false)

  useEffect(() => {
    if (!filePath) return
    setLoading(true); setError(null); setContent(null)
    api.get(`/api/repos/${repoId}/file`, { params: { file_path: filePath } })
      .then(r => setContent(r.data))
      .catch(() => setError('Could not load file content'))
      .finally(() => setLoading(false))
  }, [filePath, repoId])

  const copy = () => {
    if (!content?.content) return
    navigator.clipboard.writeText(content.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const lines = content?.content?.split('\n') || []
  const meta  = getMeta(filePath)
  const name  = filePath.split('/').pop()

  return (
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',minWidth:0}}>

      {/* Viewer header */}
      <div style={{display:'flex',alignItems:'center',gap:10,padding:'10px 16px',background:'var(--bg-elevated)',borderBottom:'1px solid var(--border-subtle)',flexShrink:0}}>
        <FileCode size={14} color={meta.color}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:700,fontFamily:'var(--font-code)',color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
            {name}
          </div>
          <div style={{fontSize:11,color:'var(--text-muted)',fontFamily:'var(--font-code)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
            {filePath}
          </div>
        </div>

        {content && (
          <div style={{display:'flex',alignItems:'center',gap:6,flexShrink:0}}>
            <span style={{fontSize:11,color:'var(--text-muted)',fontFamily:'var(--font-code)'}}>
              {lines.length} lines
            </span>
            <span style={{fontSize:11,color:meta.color,background:'var(--bg-card)',border:`1px solid ${meta.color}33`,padding:'2px 7px',borderRadius:12,fontFamily:'var(--font-code)'}}>
              {meta.label}
            </span>
            <button
              onClick={() => setWrapCode(w => !w)}
              title="Toggle word wrap"
              style={{background:wrapCode?'var(--accent-soft)':'none',border:`1px solid ${wrapCode?'var(--accent)':'var(--border-subtle)'}`,borderRadius:6,padding:'4px 8px',cursor:'pointer',color:wrapCode?'var(--accent-bright)':'var(--text-muted)',fontSize:11,fontFamily:'var(--font-ui)'}}>
              Wrap
            </button>
            <button onClick={copy} style={{display:'flex',alignItems:'center',gap:4,background:'none',border:'1px solid var(--border-subtle)',borderRadius:6,padding:'4px 8px',cursor:'pointer',color:copied?'var(--success)':'var(--text-muted)',fontSize:11,fontFamily:'var(--font-ui)'}}>
              {copied ? <><Check size={11}/>Copied</> : <><Copy size={11}/>Copy</>}
            </button>
          </div>
        )}

        <button onClick={onClose} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)',padding:2,borderRadius:4,display:'flex',flexShrink:0}}
          onMouseEnter={e=>e.currentTarget.style.color='var(--danger)'}
          onMouseLeave={e=>e.currentTarget.style.color='var(--text-muted)'}
        ><X size={14}/></button>
      </div>

      {/* Code area */}
      <div style={{flex:1,overflow:'auto',background:'var(--bg-base)'}}>
        {loading && (
          <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:200,gap:10}}>
            <Loader2 size={20} className="spin" color="var(--accent)"/>
            <span style={{color:'var(--text-secondary)',fontSize:13}}>Loading file...</span>
          </div>
        )}
        {error && (
          <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:200,gap:8}}>
            <AlertCircle size={20} color="var(--danger)"/>
            <span style={{color:'var(--text-secondary)',fontSize:13}}>{error}</span>
          </div>
        )}
        {content && (
          <table style={{width:'100%',borderCollapse:'collapse',fontFamily:'var(--font-code)',fontSize:13,lineHeight:'1.6'}}>
            <tbody>
              {lines.map((line, i) => (
                <tr key={i} style={{transition:'background 0.1s'}}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--bg-elevated)'}
                  onMouseLeave={e=>e.currentTarget.style.background='transparent'}
                >
                  <td style={{
                    width: 1, paddingLeft: 16, paddingRight: 12,
                    textAlign: 'right', color: 'var(--text-muted)',
                    fontSize: 11, userSelect: 'none', verticalAlign: 'top',
                    borderRight: '1px solid var(--border-subtle)'
                  }}>
                    {i + 1}
                  </td>
                  <td style={{
                    paddingLeft: 16, paddingRight: 16, color: 'var(--text-primary)',
                    whiteSpace: wrapCode ? 'pre-wrap' : 'pre',
                    wordBreak: wrapCode ? 'break-all' : 'normal',
                    verticalAlign: 'top'
                  }}>
                    {line || ' '}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

// ── Main FileTreePanel ─────────────────────────────────────────────────────────
export default function FileTreePanel({ repoId }) {
  const [files,        setFiles]        = useState([])
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState(null)
  const [search,       setSearch]       = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [expandAll,    setExpandAll]    = useState(false)
  const [filterExt,    setFilterExt]    = useState('all')

  const loadFiles = useCallback(async () => {
    if (!repoId) return
    setLoading(true); setError(null)
    try {
      const res = await api.get(`/api/repos/${repoId}/files`)
      setFiles(res.data.files || [])
    } catch {
      // Fallback: get file list from chunks
      try {
        const res = await api.get(`/api/repos/${repoId}/graph`)
        const paths = (res.data.nodes || []).map(n => n.id)
        setFiles(paths)
      } catch {
        setError('Could not load file list')
      }
    } finally {
      setLoading(false)
    }
  }, [repoId])

  useEffect(() => { loadFiles() }, [loadFiles])

  // Filter by extension
  const filteredFiles = files.filter(f => {
    if (filterExt !== 'all' && getExt(f) !== filterExt) return false
    if (search && !f.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const tree = buildTree(filteredFiles)
  const exts = [...new Set(files.map(getExt))].filter(Boolean).sort()

  // Stats
  const extCounts = {}
  files.forEach(f => { const e = getExt(f); extCounts[e] = (extCounts[e]||0)+1 })

  return (
    <div style={{height:'100%',display:'flex',flexDirection:'column',overflow:'hidden',background:'var(--bg-base)'}}>

      {/* ── Top toolbar ── */}
      <div style={{padding:'10px 14px',background:'var(--bg-surface)',borderBottom:'1px solid var(--border-subtle)',flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
          <Code2 size={15} color="var(--accent-bright)"/>
          <span style={{fontSize:14,fontWeight:700,color:'var(--text-primary)'}}>File Explorer</span>
          <span style={{fontSize:11,color:'var(--text-muted)',background:'var(--bg-elevated)',border:'1px solid var(--border-subtle)',padding:'2px 8px',borderRadius:20,fontFamily:'var(--font-code)'}}>
            {files.length} files
          </span>
          <div style={{marginLeft:'auto',display:'flex',gap:5}}>
            <button className="viewer-btn" onClick={()=>setExpandAll(e=>!e)}>
              {expandAll ? 'Collapse all' : 'Expand all'}
            </button>
            <button className="viewer-btn" onClick={loadFiles} disabled={loading}>
              <RefreshCw size={12} className={loading?'spin':''}/> Refresh
            </button>
          </div>
        </div>

        {/* Search */}
        <div style={{display:'flex',alignItems:'center',gap:6,background:'var(--bg-elevated)',border:'1px solid var(--border-mid)',borderRadius:8,padding:'6px 10px'}}>
          <Search size={12} color="var(--text-muted)"/>
          <input
            value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Search files..."
            style={{background:'none',border:'none',outline:'none',fontSize:12,color:'var(--text-primary)',width:'100%',fontFamily:'var(--font-ui)'}}
          />
          {search && <button onClick={()=>setSearch('')} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)',display:'flex',padding:0}}><X size={11}/></button>}
        </div>

        {/* Ext filters */}
        {exts.length > 0 && (
          <div style={{display:'flex',flexWrap:'wrap',gap:4,marginTop:8}}>
            {['all',...exts].map(ext => (
              <button key={ext} onClick={()=>setFilterExt(ext)}
                style={{
                  fontSize:11,padding:'2px 8px',borderRadius:20,cursor:'pointer',
                  fontFamily:'var(--font-ui)',fontWeight:filterExt===ext?600:400,
                  border:`1px solid ${filterExt===ext?'var(--accent)':'var(--border-subtle)'}`,
                  background:filterExt===ext?'var(--accent-soft)':'transparent',
                  color:filterExt===ext?'var(--accent-bright)':(EXT_META[ext]?.color||'var(--text-muted)')
                }}>
                {ext==='all'?`All (${files.length})`:`.${ext} (${extCounts[ext]||0})`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Main split: tree + viewer ── */}
      <div style={{flex:1,display:'flex',overflow:'hidden'}}>

        {/* Tree sidebar */}
        <div style={{
          width: selectedFile ? 260 : '100%',
          flexShrink: 0,
          overflow: 'auto',
          borderRight: selectedFile ? '1px solid var(--border-subtle)' : 'none',
          padding: '8px 0',
          transition: 'width 0.2s',
        }}>
          {loading && (
            <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:160,gap:8}}>
              <Loader2 size={20} className="spin" color="var(--accent)"/>
              <span style={{color:'var(--text-secondary)',fontSize:13}}>Loading files...</span>
            </div>
          )}

          {error && (
            <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:160,gap:8,padding:20}}>
              <AlertCircle size={20} color="var(--danger)"/>
              <span style={{color:'var(--text-secondary)',fontSize:13,textAlign:'center'}}>{error}</span>
              <button className="viewer-btn" onClick={loadFiles}><RefreshCw size={12}/> Retry</button>
            </div>
          )}

          {!loading && !error && filteredFiles.length === 0 && (
            <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:160,gap:8}}>
              <FileText size={20} color="var(--text-muted)"/>
              <span style={{color:'var(--text-secondary)',fontSize:13}}>
                {search ? 'No files match your search' : 'No files found'}
              </span>
            </div>
          )}

          {!loading && !error && Object.keys(tree.children).length > 0 && (
            Object.entries(tree.children)
              .sort(([a],[b]) => a.localeCompare(b))
              .map(([name, node]) => (
                <TreeFolder
                  key={name}
                  name={name}
                  node={node}
                  depth={0}
                  onFileClick={setSelectedFile}
                  selectedFile={selectedFile}
                  searchQuery={search}
                  expandAll={expandAll}
                />
              ))
          )}

          {/* Root-level files (no folder) */}
          {!loading && !error && tree.files.map(filePath => (
            <TreeFile
              key={filePath}
              filePath={filePath}
              depth={0}
              onClick={() => setSelectedFile(filePath)}
              selected={selectedFile === filePath}
              searchQuery={search}
            />
          ))}
        </div>

        {/* File viewer */}
        {selectedFile && (
          <FileViewer
            repoId={repoId}
            filePath={selectedFile}
            onClose={() => setSelectedFile(null)}
          />
        )}
      </div>
    </div>
  )
}