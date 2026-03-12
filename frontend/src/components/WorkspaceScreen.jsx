import { useState } from 'react'
import ChatPanel from './ChatPanel'
import SearchPanel from './SearchPanel'
import { Zap, MessageSquare, Search, ChevronDown, Plus, FileCode, Hash } from 'lucide-react'

export default function WorkspaceScreen({ repo, repos, onSwitchRepo, onSelectRepo, onRefresh }) {
  const [activeTab, setActiveTab] = useState('chat')
  const [showRepoMenu, setShowRepoMenu] = useState(false)

  return (
    <div className="workspace">
      {/* Top nav */}
      <nav className="workspace-nav">
        <div className="nav-left">
          <div className="nav-brand">
            <div className="brand-icon-sm"><Zap size={13} /></div>
            <span className="brand-name-sm">CodeMind</span>
          </div>

          <div className="nav-divider" />

          {/* Repo selector */}
          <div className="repo-selector" onClick={() => setShowRepoMenu(!showRepoMenu)}>
            <div className="repo-selector-dot" />
            <span className="repo-selector-name">{repo?.name || 'Select repo'}</span>
            <ChevronDown size={13} color="var(--text-muted)" />

            {showRepoMenu && (
              <div className="repo-dropdown" onClick={e => e.stopPropagation()}>
                <div className="repo-dropdown-header">Switch Repository</div>
                {repos.map(r => (
                  <div
                    key={r.id}
                    className={`repo-dropdown-item ${r.id === repo?.id ? 'rdi-active' : ''}`}
                    onClick={() => { onSelectRepo(r); setShowRepoMenu(false) }}
                  >
                    <div className={`mini-dot ${r.status === 'ready' ? 'dot-ready' : 'dot-pending'}`} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.file_count} files · {r.chunk_count} chunks</div>
                    </div>
                  </div>
                ))}
                <div className="repo-dropdown-divider" />
                <div className="repo-dropdown-new" onClick={() => { onSwitchRepo(); setShowRepoMenu(false) }}>
                  <Plus size={13} /> Add new repository
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'chat' ? 'nav-tab-active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={14} /> Chat
          </button>
          <button
            className={`nav-tab ${activeTab === 'search' ? 'nav-tab-active' : ''}`}
            onClick={() => setActiveTab('search')}
          >
            <Search size={14} /> Search
          </button>
        </div>

        <div className="nav-right">
          <div className="repo-stats">
            <span><FileCode size={11} /> {repo?.file_count || 0} files</span>
            <span><Hash size={11} /> {repo?.chunk_count || 0} chunks</span>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="workspace-body">
        {activeTab === 'chat' && (
          <ChatPanel repoId={repo?.id} repoName={repo?.name} />
        )}
        {activeTab === 'search' && (
          <SearchPanel repoId={repo?.id} />
        )}
      </div>
    </div>
  )
}