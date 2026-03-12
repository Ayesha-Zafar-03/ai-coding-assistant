import { useState, useEffect } from 'react'
import { repoAPI } from './api/client'
import UploadScreen from './components/UploadScreen'
import WorkspaceScreen from './components/WorkspaceScreen'

export default function App() {
  const [repos, setRepos] = useState([])
  const [activeRepo, setActiveRepo] = useState(null)
  const [screen, setScreen] = useState('upload') // 'upload' | 'workspace'

  useEffect(() => {
    fetchRepos()
  }, [])

  const fetchRepos = async () => {
    try {
      const res = await repoAPI.listRepos()
      setRepos(res.data)
      if (res.data.length > 0 && !activeRepo) {
        // If repos exist, go straight to workspace
        setActiveRepo(res.data[0])
        setScreen('workspace')
      }
    } catch {}
  }

  const handleRepoReady = (repo) => {
    setActiveRepo(repo)
    setScreen('workspace')
    fetchRepos()
  }

  const handleSwitchRepo = () => {
    setScreen('upload')
  }

  const handleSelectRepo = (repo) => {
    setActiveRepo(repo)
    setScreen('workspace')
  }

  if (screen === 'upload') {
    return (
      <UploadScreen
        repos={repos}
        onRepoReady={handleRepoReady}
        onSelectRepo={handleSelectRepo}
        onRefresh={fetchRepos}
      />
    )
  }

  return (
    <WorkspaceScreen
      repo={activeRepo}
      repos={repos}
      onSwitchRepo={handleSwitchRepo}
      onSelectRepo={handleSelectRepo}
      onRefresh={fetchRepos}
    />
  )
}