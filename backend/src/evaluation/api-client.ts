import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

/** An API error with the HTTP status and the server's message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly method: string,
    readonly path: string,
    readonly body: unknown,
  ) {
    const message =
      body && typeof body === 'object' && 'message' in body
        ? JSON.stringify((body as { message: unknown }).message)
        : JSON.stringify(body);
    super(`${method} ${path} -> ${status}: ${message}`);
  }
}

type Json = Record<string, unknown>;

/**
 * Calls the real API as one signed-in user, keeping that user's login
 * cookies the way a browser does. The evaluation seed uses it so every
 * record goes through the same validation, booking and Stripe payment code
 * the evaluator will test.
 */
export class ApiClient {
  private readonly cookies = new Map<string, string>();
  private credentials?: { email: string; password: string };

  constructor(
    private readonly baseUrl: string,
    readonly label = 'guest',
  ) {}

  get<T = Json>(path: string): Promise<T> {
    return this.send<T>('GET', path);
  }

  post<T = Json>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('POST', path, body);
  }

  patch<T = Json>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('PATCH', path, body);
  }

  put<T = Json>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('PUT', path, body);
  }

  delete<T = Json>(path: string, body?: unknown): Promise<T> {
    return this.send<T>('DELETE', path, body);
  }

  /** Sends one image file in the "image" form field (GEN-08 uploads). */
  async upload<T = Json>(
    method: 'POST' | 'PUT',
    path: string,
    file: string,
  ): Promise<T> {
    const form = new FormData();
    const type = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
    form.append(
      'image',
      new Blob([readFileSync(file)], { type }),
      basename(file),
    );
    return this.send<T>(method, path, form);
  }

  async login(email: string, password: string): Promise<Json> {
    this.cookies.clear();
    const user = await this.post('/auth/login', { email, password });
    this.credentials = { email, password };
    return user;
  }

  /** Sends a request and returns the HTTP status instead of throwing. */
  async status(method: string, path: string, body?: unknown) {
    try {
      await this.send(method, path, body);
      return 200;
    } catch (error) {
      if (error instanceof ApiError) return error.status;
      throw error;
    }
  }

  /**
   * On a slow database a seed can outlive the 15-minute access token or the
   * 30-minute idle limit: sign in again once and repeat the request.
   */
  private async send<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    try {
      return await this.sendOnce<T>(method, path, body);
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.status !== 401 ||
        !this.credentials ||
        path.startsWith('/auth/')
      )
        throw error;
      const { email, password } = this.credentials;
      await this.login(email, password);
      return this.sendOnce<T>(method, path, body);
    }
  }

  private async sendOnce<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.cookies.size > 0)
      headers.Cookie = [...this.cookies]
        .map(([name, value]) => `${name}=${value}`)
        .join('; ');
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const response = await fetch(`${this.baseUrl}/api${path}`, {
      method,
      headers,
      body: payload,
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const index = pair.indexOf('=');
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }

    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      // Not JSON (for example a PDF); return the text.
    }
    if (!response.ok) throw new ApiError(response.status, method, path, parsed);
    return parsed as T;
  }
}

/** Reads the id from an API response, whichever name it uses. */
export function idOf(value: unknown): string {
  const record = value as { id?: unknown; _id?: unknown } | undefined;
  const id = record?.id ?? record?._id;
  if (typeof id !== 'string')
    throw new Error(`Response has no id: ${JSON.stringify(value)}`);
  return id;
}
