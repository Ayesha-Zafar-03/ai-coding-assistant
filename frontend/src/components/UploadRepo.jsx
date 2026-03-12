import { useState } from "react"
import { repoAPI } from "../api/client"
import { Github, Upload, Loader2, CheckCircle, XCircle } from "lucide-react"
import api from "../api/client"

export default function UploadRepo({ onRepoReady }) {
  const [url, setUrl] = useState("")
  const [status, setStatus] = useState(null)
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState("github")

  const pollStatus = (id, name) => {
    const interval = setInterval(async () => {
      try {
        const res = await repoAPI.getStatus(id)
        const { status: s, progress_message } = res.data
        setStatus(s)
        setMessage(progress_message)

        if (s === "ready") {
          clearInterval(interval)
          await repoAPI.embed(id)
          setMessage("Generating embeddings...")

          const embedInterval = setInterval(async () => {
            try {
              const r2 = await repoAPI.getStatus(id)
              const finalMsg = `Ready — ${r2.data.file_count} files, ${r2.data.chunk_count} chunks`
              setMessage(finalMsg)
              setLoading(false)
              clearInterval(embedInterval)
              onRepoReady(id, name)
            } catch {
              clearInterval(embedInterval)
              setLoading(false)
            }
          }, 5000)

        } else if (s === "failed") {
          clearInterval(interval)
          setLoading(false)
        }

      } catch {
        clearInterval(interval)
        setLoading(false)
      }
    }, 3000)
  }

  const handleIngest = async () => {
    if (!url.trim()) return

    setLoading(true)
    setStatus("pending")
    setMessage("Starting...")

    const name = url.split("/").pop() || "repo"

    try {
      const res = await repoAPI.ingest(url)
      pollStatus(res.data.id, name)
    } catch {
      setStatus("failed")
      setMessage("Failed to start. Check the URL.")
      setLoading(false)
    }
  }

  const handleZip = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setLoading(true)
    setStatus("pending")
    setMessage("Uploading ZIP...")

    const name = file.name.replace(".zip", "")

    try {
      const form = new FormData()
      form.append("file", file)

      const res = await api.post("/api/repos/upload", form, {
        headers: { "Content-Type": "multipart/form-data" }
      })

      pollStatus(res.data.id, name)

    } catch {
      setStatus("failed")
      setMessage("ZIP upload failed.")
      setLoading(false)
    }
  }

  const statusColor = {
    ready: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
    pending: "bg-yellow-100 text-yellow-700"
  }

  return (
    <div className="space-y-4">

      {/* Title */}
      <div className="text-sm font-semibold text-gray-700">
        Index Repository
      </div>

      {/* Tabs */}
      <div className="flex bg-gray-100 rounded-lg p-1">

        <button
          onClick={() => setTab("github")}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-md transition
          ${tab === "github"
              ? "bg-white shadow text-gray-800"
              : "text-gray-500 hover:text-gray-700"
            }`}
        >
          <Github size={14}/>
          GitHub
        </button>

        <button
          onClick={() => setTab("zip")}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-md transition
          ${tab === "zip"
              ? "bg-white shadow text-gray-800"
              : "text-gray-500 hover:text-gray-700"
            }`}
        >
          <Upload size={14}/>
          ZIP
        </button>

      </div>


      {/* GitHub Input */}
      {tab === "github" && (
        <div className="flex gap-2">

          <input
            type="text"
            value={url}
            disabled={loading}
            onChange={e => setUrl(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleIngest()}
            placeholder="https://github.com/owner/repo"
            className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            onClick={handleIngest}
            disabled={loading}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-40 flex items-center gap-2"
          >
            {loading
              ? <Loader2 size={16} className="animate-spin"/>
              : "Index"}
          </button>

        </div>
      )}

      {/* ZIP Upload */}
      {tab === "zip" && (
        <label className={`
          flex flex-col items-center justify-center
          border-2 border-dashed rounded-lg p-6
          text-center cursor-pointer
          hover:bg-gray-50 transition
          ${loading ? "opacity-50 pointer-events-none" : ""}
        `}>

          {loading
            ? <Loader2 size={24} className="animate-spin text-indigo-500"/>
            : <Upload size={24} className="text-gray-400"/>}

          <div className="text-sm font-medium mt-2">
            {loading ? "Processing..." : "Upload ZIP Repository"}
          </div>

          <div className="text-xs text-gray-400">
            Max 500MB
          </div>

          <input
            type="file"
            accept=".zip"
            className="hidden"
            onChange={handleZip}
            disabled={loading}
          />

        </label>
      )}

      {/* Status */}
      {status && (
        <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded ${statusColor[status]}`}>

          {status === "ready"
            ? <CheckCircle size={14}/>
            : status === "failed"
              ? <XCircle size={14}/>
              : <Loader2 size={14} className="animate-spin"/>}

          {message}

        </div>
      )}

    </div>
  )
}