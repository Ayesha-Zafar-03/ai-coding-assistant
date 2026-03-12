import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' }
})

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

export const searchAPI = {
  semantic: (query, repo_id, top_k = 6) =>
    api.post('/api/search/semantic', { query, repo_id, top_k }),
}

export const chatAPI = {
  sendMessage: (repo_id, message, session_id = null) =>
    api.post('/api/chat/message', { repo_id, message, session_id }),

  getSessions: (repo_id) =>
    api.get(`/api/chat/sessions/${repo_id}`),
}

export const codeAPI = {
  explain: (chunk_id) =>
    api.post('/api/code/explain', { chunk_id }),

  generate: (description, repo_id) =>
    api.post('/api/code/generate', { description, repo_id }),
}

export default api