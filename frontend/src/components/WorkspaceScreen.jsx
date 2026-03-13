import { useState } from 'react'
import ChatPanel from './ChatPanel'
import SearchPanel from './SearchPanel'
import GraphPanel from './GraphPanel'
import FileTreePanel from './Filetreepanel'
import BugPanel from './Bugpanel'
import RefactorPanel from './Refactorpanel'
import PRReviewPanel from './Prreviewpanel'
import {
  Zap, MessageSquare, Search, ChevronDown, Plus,
  FileCode, Hash, GitBranch, FolderOpen, Bug, Wrench, GitPullRequest
} from 'lucide-react'

export default function WorkspaceScreen({ repo, repos, onSwitchRepo, onSelectRepo, onRefresh }) {
  const [activeTab,    setActiveTab]    = useState('chat')
  const [showRepoMenu, setShowRepoMenu] = useState(false)

  const TABS = [
    { id: 'chat',     label: 'Chat',     Icon: MessageSquare },
    { id: 'search',   label: 'Search',   Icon: Search        },
    { id: 'bugs',     label: 'Bugs',     Icon: Bug           },
    { id: 'refactor', label: 'Refactor', Icon: Wrench        },
    { id: 'pr',       label: 'PR Review',Icon: GitPullRequest },
    { id: 'files',    label: 'Files',    Icon: FolderOpen    },
    { id: 'graph',    label: 'Graph',    Icon: GitBranch     },
  ]

  return (
    <div className="workspace" style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      <nav className="workspace-nav" style={{ flexShrink: 0 }}>
        <div className="nav-left">
          <div className="nav-brand">
            <div className="brand-icon-sm"><Zap size={13} /></div>
            <span className="brand-name-sm">CodeMind</span>
          </div>

          <div className="nav-divider" />

          <div className="repo-selector" onClick={() => setShowRepoMenu(m => !m)}>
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
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`nav-tab ${activeTab === id ? 'nav-tab-active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="nav-right">
          <div className="repo-stats">
            <span><FileCode size={11} /> {repo?.file_count || 0} files</span>
            <span><Hash size={11} /> {repo?.chunk_count || 0} chunks</span>
          </div>
        </div>
      </nav>

      <div className="workspace-body" style={{ flex: 1, overflow: 'hidden' }}>
        {activeTab === 'chat'     && <ChatPanel     repoId={repo?.id} repoName={repo?.name} />}
        {activeTab === 'search'   && <SearchPanel   repoId={repo?.id} />}
        {activeTab === 'bugs'     && <BugPanel      repoId={repo?.id} repoName={repo?.name} />}
        {activeTab === 'refactor' && <RefactorPanel repoId={repo?.id} repoName={repo?.name} />}
        {activeTab === 'pr'       && <PRReviewPanel repoId={repo?.id} repoName={repo?.name} />}
        {activeTab === 'files'    && <FileTreePanel repoId={repo?.id} />}
        {activeTab === 'graph'    && <GraphPanel    repoId={repo?.id} repoName={repo?.name} />}
      </div>

    </div>
  )
}