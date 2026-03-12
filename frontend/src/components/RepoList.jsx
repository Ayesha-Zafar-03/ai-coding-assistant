import { useEffect, useState } from "react"
import { repoAPI } from "../api/client"
import { Trash2, GitBranch } from "lucide-react"

export default function RepoList({ onSelectRepo, selectedRepoId }) {
  const [repos, setRepos] = useState([])

  useEffect(() => {
    fetchRepos()
  }, [])

  const fetchRepos = async () => {
    try {
      const res = await repoAPI.listRepos()
      setRepos(res.data)
    } catch {}
  }

  const handleDelete = async (id, e) => {
    e.stopPropagation()
    await repoAPI.deleteRepo(id)
    fetchRepos()
  }

  const statusColor = (status) => {
    if (status === "ready") return "bg-green-500"
    if (status === "failed") return "bg-red-500"
    return "bg-yellow-400"
  }

  return (
    <div className="space-y-2">

      {/* Title */}
      <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
        Repositories ({repos.length})
      </div>

      {/* Empty state */}
      {repos.length === 0 && (
        <div className="text-xs text-gray-400">
          No repositories indexed yet
        </div>
      )}

      {/* Repo List */}
      {repos.map(repo => (
        <div
          key={repo.id}
          onClick={() => onSelectRepo(repo.id, repo.name)}
          className={`
            group flex items-center justify-between
            p-3 rounded-lg border cursor-pointer
            transition
            ${selectedRepoId === repo.id
              ? "bg-indigo-50 border-indigo-200"
              : "bg-white hover:bg-gray-50"}
          `}
        >

          {/* Left Section */}
          <div className="flex items-center gap-3 min-w-0">

            {/* Status dot */}
            <div className={`w-2.5 h-2.5 rounded-full ${statusColor(repo.status)}`} />

            {/* Repo Info */}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-800 truncate">
                <GitBranch size={14} className="text-gray-400" />
                {repo.name}
              </div>

              <div className="text-xs text-gray-500">
                {repo.file_count} files • {repo.chunk_count} chunks
              </div>
            </div>

          </div>

          {/* Delete Button */}
          <button
            onClick={(e) => handleDelete(repo.id, e)}
            className="
              opacity-0 group-hover:opacity-100
              p-1.5 rounded-md
              text-gray-400 hover:text-red-500
              hover:bg-red-50
              transition
            "
            title="Delete repository"
          >
            <Trash2 size={14} />
          </button>

        </div>
      ))}
    </div>
  )
}