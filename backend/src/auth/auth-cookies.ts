import type { Request, Response } from 'express';
import {
  ACCESS_TOKEN_COOKIE,
  accessTokenCookieOptions,
  clearCookieOptions,
  REFRESH_TOKEN_COOKIE,
  refreshTokenCookieOptions,
} from './auth.constants';

/** The tokens to put in cookies after login or refresh. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export function readCookie(request: Request, name: string): string | undefined {
  return (request.cookies as Record<string, string> | undefined)?.[name];
}

const LOOPBACK_HOST =
  /^(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.localhost)(:\d+)?$/i;

function firstHeader(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : (value ?? '')).split(',')[0].trim();
}

/**
 * Whether the auth cookies get the Secure flag. False only for plain HTTP to
 * this computer, where Safari refuses Secure cookies; the browser's own
 * address (x-forwarded-host from the Next.js proxy) is checked first.
 */
export function useSecureCookies(request?: Request): boolean {
  if (!request) return true;
  const protocol =
    firstHeader(request.headers['x-forwarded-proto']) || request.protocol;
  if (protocol === 'https') return true;
  const host =
    firstHeader(request.headers['x-forwarded-host']) ||
    firstHeader(request.headers.host);
  return !LOOPBACK_HOST.test(host);
}

/** Puts both tokens in HttpOnly cookies; the body never contains them. */
export function setAuthCookies(response: Response, result: AuthTokens): void {
  const secure = useSecureCookies(response.req);
  response.cookie(
    ACCESS_TOKEN_COOKIE,
    result.accessToken,
    accessTokenCookieOptions(secure),
  );
  response.cookie(
    REFRESH_TOKEN_COOKIE,
    result.refreshToken,
    refreshTokenCookieOptions(secure),
  );
}

export function clearAuthCookies(response: Response): void {
  const secure = useSecureCookies(response.req);
  response.clearCookie(
    ACCESS_TOKEN_COOKIE,
    clearCookieOptions(accessTokenCookieOptions(secure)),
  );
  response.clearCookie(
    REFRESH_TOKEN_COOKIE,
    clearCookieOptions(refreshTokenCookieOptions(secure)),
  );
}
