export class RequestError extends Error {
  status: number
  details?: Record<string, string[]>

  constructor(message: string, status: number, details?: Record<string, string[]>) {
    super(message)
    this.status = status
    this.details = details
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: {
      ...(typeof options.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    ...options,
  })

  if (!response.ok) {
    let payload: { error?: string; details?: Record<string, string[]> } = {}
    try {
      payload = await response.json()
    } catch {
      // Preserve the status-based error for non-JSON responses.
    }
    throw new RequestError(payload.error || 'Something went wrong. Please try again.', response.status, payload.details)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const getApiError = (error: unknown) =>
  error instanceof RequestError ? error.message : 'Unable to connect. Please check your connection and try again.'
