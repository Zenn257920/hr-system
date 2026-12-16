'use client'

import axios from 'axios'

/**
 * The single HTTP client for the whole app. Every feature imports this —
 * no page creates its own axios instance or repeats auth header logic.
 */
export const apiClient = axios.create({
  baseURL: '', // same-origin: UI and API are one Next.js app
})

const TOKEN_KEY = 'hr-token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      tokenStore.clear()
      if (window.location.pathname !== '/login') window.location.assign('/login')
    }
    return Promise.reject(error)
  },
)

/** Extracts the ProblemDetails message the API returns, with a safe fallback. */
export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string; title?: string } | undefined
    if (data?.detail) return data.detail
    if (!error.response) return 'Cannot reach the server. Is the API running?'
  }
  return 'Something went wrong. Please try again.'
}
