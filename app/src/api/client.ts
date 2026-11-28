// Low-level HTTP client for the Glyco backend. Screens never call fetch directly: they use api/*.ts.
// Server address: /api in the browser (forwarded to the backend by Vite, see vite.config.ts); in the iOS
// app, VITE_API_URL set at build time (http://<IP of the Mac>:8000), which the person can change in the
// app when the Mac's address changes (saved on the phone).
import { lang, t } from '../lib/i18n';

const DEFAULT_BASE: string = import.meta.env.VITE_API_URL ?? '/api';
const KEY = 'glyco.server';

export function serverUrl(): string {
  try {
    return localStorage.getItem(KEY) || DEFAULT_BASE;
  } catch {
    return DEFAULT_BASE;
  }
}

export function setServerUrl(url: string | null) {
  try {
    if (url) localStorage.setItem(KEY, url.replace(/\/+$/, ''));
    else localStorage.removeItem(KEY);
  } catch {
    // storage unavailable: keep the default
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const offline = () => t('Je n’arrive pas à joindre le serveur. Il est bien lancé ?', 'I can’t reach the server. Is it running?');

// FastAPI errors are {detail: "phrase"} (ours, written for people) or {detail: [validation errors]}.
async function errorFrom(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return new ApiError(res.status, body.detail);
  } catch {
    // not JSON
  }
  return new ApiError(res.status, res.status === 502 || res.status === 504 ? offline() : t(`Erreur du serveur (${res.status})`, `Server error (${res.status})`));
}

async function request<T>(method: string, path: string, init: { json?: unknown; form?: FormData; timeoutMs?: number } = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), init.timeoutMs ?? 20000);
  let res: Response;
  try {
    res = await fetch(serverUrl() + path, {
      method,
      signal: ctrl.signal,
      // la langue de l'app : le backend répond dans la même (alertes, messages de Mo, erreurs)
      headers: { 'Accept-Language': lang(), ...(init.json !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined),
    });
  } catch (e) {
    throw new ApiError(0, (e as Error).name === 'AbortError' ? t('Le serveur met trop de temps à répondre.', 'The server is taking too long to answer.') : offline());
  } finally {
    window.clearTimeout(timer);
  }
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as T;
}

export const http = {
  get: <T>(path: string, timeoutMs?: number) => request<T>('GET', path, { timeoutMs }),
  post: <T>(path: string, json?: unknown, timeoutMs?: number) => request<T>('POST', path, { json: json ?? {}, timeoutMs }),
  patch: <T>(path: string, json: unknown) => request<T>('PATCH', path, { json }),
  del: <T>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, form: FormData, timeoutMs?: number) => request<T>('POST', path, { form, timeoutMs }),
};

export const q = (params: Record<string, string | number>) => '?' + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
export const enc = encodeURIComponent;
