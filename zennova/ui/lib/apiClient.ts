'use client';

import axios from 'axios';
import { decodeJwt } from 'jose';
import type { LoginResponse } from '../types';

/**
 * The single HTTP client for the whole app. Every feature imports this —
 * no page creates its own axios instance or repeats auth header logic.
 */
export const apiClient = axios.create({
  baseURL: '', // same-origin: UI and API are one Next.js app
});

// Only a non-secret session identifier persists across reloads.
const marker = 'hr-session';
const transport = axios.create({ headers: { 'X-HR-Session': '1' }, timeout: 15000 });
let session: LoginResponse | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<LoginResponse> | undefined;
// A logout or new login invalidates in-flight completions from the old session.
let generation = 0;
const refreshLeadMs = 60_000;
const remaining = (token: string) => Number(decodeJwt(token).exp) * 1000 - Date.now();
const due = () => session && remaining(session.token) <= refreshLeadMs;

function schedule() {
  clearTimeout(timer);
  if (session) timer = setTimeout(wake, Math.max(0, remaining(session.token) - refreshLeadMs));
}
function clear() {
  generation++;
  clearTimeout(timer);
  timer = undefined;
  session = null;
  pending = undefined;
  localStorage.removeItem(marker);
}
function expire() {
  clear();
  window.location.replace('/login?expired=1');
}
function accept(data: LoginResponse, expected?: string) {
  const { sid } = decodeJwt(data.token);
  if (
    typeof sid !== 'string' ||
    (expected && sid !== expected) ||
    !(remaining(data.token) > refreshLeadMs)
  )
    throw Error('Invalid session');
  session = data;
  localStorage.setItem(marker, sid);
  schedule();
  return data;
}
function refresh() {
  if (pending) return pending;
  const epoch = generation;
  const sid = localStorage.getItem(marker);
  clearTimeout(timer);
  pending = transport
    .post<LoginResponse>('/api/auth/refresh')
    .then(({ data }) => {
      if (epoch !== generation || !sid || localStorage.getItem(marker) !== sid)
        throw Error('Session changed');
      return accept(data, sid);
    })
    .catch((error) => {
      if (epoch === generation && localStorage.getItem(marker) === sid) expire();
      throw error;
    })
    .finally(() => {
      if (epoch === generation) pending = undefined;
    });
  return pending;
}
function wake() {
  if (due()) void refresh().catch(() => {});
  else if (session && !pending) schedule();
}
export function watchSession() {
  localStorage.removeItem('hr-token');
  const changed = (e: StorageEvent) => {
    if (e.key === marker && e.oldValue !== e.newValue) window.location.reload();
  };
  window.addEventListener('storage', changed);
  window.addEventListener('focus', wake);
  document.addEventListener('visibilitychange', wake);
  if (session) wake();
  return () => {
    clearTimeout(timer);
    window.removeEventListener('storage', changed);
    window.removeEventListener('focus', wake);
    document.removeEventListener('visibilitychange', wake);
  };
}
export async function restore() {
  if (!localStorage.getItem(marker)) return null;
  return (session ?? (await refresh())).user;
}
export async function signIn(email: string, password: string) {
  clear();
  const epoch = generation;
  const { data } = await transport.post<LoginResponse>('/api/auth/login', { email, password });
  if (epoch !== generation) throw Error('Session changed');
  return accept(data).user;
}
export async function signOut() {
  clear();
  await transport.post('/api/auth/logout');
}

apiClient.interceptors.request.use(async (config) => {
  const epoch = generation;
  if (pending || due()) await refresh();
  if (epoch !== generation) throw Error('Session changed');
  if (session) config.headers.Authorization = 'Bearer ' + session.token;
  return config;
});
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    if (error.response?.status !== 401 || !session || !config?.headers?.Authorization) throw error;
    const sent = config.headers.Authorization.slice(7);
    if (decodeJwt(sent).sid !== decodeJwt(session.token).sid) throw error;
    if (config.retried) {
      expire();
      throw error;
    }
    config.retried = true;
    if (sent === session.token) await refresh();
    return apiClient.request(config);
  },
);

/** Extracts the ProblemDetails message the API returns, with a safe fallback. */
export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string; title?: string } | undefined;
    if (data?.detail) return data.detail;
    if (!error.response) return 'Cannot reach the server. Is the API running?';
  }
  return 'Something went wrong. Please try again.';
}
