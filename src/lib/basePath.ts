/**
 * Base path for the application when hosted under a sub-path (e.g. '/media').
 * Mirrors Next.js `basePath` in `next.config.mjs`.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

/**
 * Prefixes an app-relative path (page route, public asset, or `/api/...` path)
 * with `BASE_PATH` if not already prefixed. External, protocol-relative, data,
 * and blob URLs are returned unchanged.
 */
export function withBasePath(path: string): string {
  if (!path) return BASE_PATH || '/';
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }

  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!BASE_PATH) return normalized;

  if (
    normalized === BASE_PATH ||
    normalized.startsWith(`${BASE_PATH}/`) ||
    normalized.startsWith(`${BASE_PATH}?`)
  ) {
    return normalized;
  }

  if (normalized === '/' || normalized.startsWith('/?')) {
    return `${BASE_PATH}${normalized.slice(1)}` || '/';
  }

  return `${BASE_PATH}${normalized}`;
}

/**
 * Strips `BASE_PATH` from a pathname so route checks (e.g. `'/login'`,
 * `'/folders'`, `'/folder/123'`, `'/'`) work consistently regardless of
 * whether a basePath is configured.
 */
export function stripBasePath(pathname: string): string {
  if (!pathname) return '/';
  if (!BASE_PATH) return pathname;
  if (pathname === BASE_PATH) return '/';
  if (pathname.startsWith(`${BASE_PATH}/`)) {
    return pathname.slice(BASE_PATH.length) || '/';
  }
  return pathname;
}
