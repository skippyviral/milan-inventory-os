/* Mock API wrapper for GitHub Pages demo mode.
   Stores demo state in memory / localStorage instead of calling a backend server. */

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status: number, code = 'ERROR', details: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';

  // Auth endpoints (handled mainly in auth.tsx, kept here as fallback)
  if (path === '/auth/me') {
    const saved = localStorage.getItem('milan_demo_user');
    if (!saved) {
      unauthorizedHandler?.();
      throw new ApiError('Not signed in.', 401, 'UNAUTHORIZED');
    }
    return { user: JSON.parse(saved) } as T;
  }

  if (path === '/auth/logout' && method === 'POST') {
    localStorage.removeItem('milan_demo_user');
    return { ok: true } as T;
  }

  // Fallback for all other API routes in static demo mode
  console.warn(`[Demo API] Mocked ${method} /api${path}`);
  if (method === 'GET') {
    return {} as T;
  }
  return { ok: true } as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
