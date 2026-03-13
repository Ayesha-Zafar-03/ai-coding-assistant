import axios from 'axios'

// Sleep helper for retry
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// Create Axios instance with timeout
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 30000, // 30s timeout
  headers: { 'Content-Type': 'application/json' }
})

// Retry interceptor for 429 Too Many Requests
api.interceptors.response.use(
  response => response,
  async (error) => {
    const config = error.config

    if (!config || !error.response) {
      return Promise.reject(error)
    }

    // Retry only on 429
    if (error.response.status === 429) {
      config.__retryCount = config.__retryCount || 0

      if (config.__retryCount >= 3) {
        return Promise.reject(error)
      }

      config.__retryCount += 1

      const delay = 2000 * config.__retryCount // 2s → 4s → 6s
      console.log(`Rate limited. Retrying in ${delay} ms`)

      await sleep(delay)

      return api(config)
    }

    return Promise.reject(error)
  }
)

// Repo APIs
export const repoAPI = {
  ingest: (github_url) =>
    api.post('/api/repos/ingest', { github_url }),

  getStatus: (repo_id) =>
    api.get(`/api/repos/${repo_id}/status`),

  listRepos: () =>
    api.get('/api/repos/'),

  embed: (repo_id) =>
    api.post(`/api/repos/${repo_id}/embed`),

  deleteRepo: (repo_id) =>
    api.delete(`/api/repos/${repo_id}`),
}

// Search APIs
export const searchAPI = {
  semantic: (query, repo_id, top_k = 6) =>
    api.post('/api/search/semantic', { query, repo_id, top_k }),
}

// Chat APIs
export const chatAPI = {
  sendMessage: (repo_id, message, session_id = null) =>
    api.post('/api/chat/message', { repo_id, message, session_id }),

  getSessions: (repo_id) =>
    api.get(`/api/chat/sessions/${repo_id}`),
}

// Code APIs
export const codeAPI = {
  explain: (chunk_id) =>
    api.post('/api/code/explain', { chunk_id }),

  generate: (description, repo_id) =>
    api.post('/api/code/generate', { description, repo_id }),
}

export default api