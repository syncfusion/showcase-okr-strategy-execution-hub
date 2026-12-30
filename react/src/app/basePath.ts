const PUBLIC_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** The router's basename: the public prefix when the page was opened under it, else the host root. */
export const basename = location.pathname === PUBLIC_BASE || location.pathname.startsWith(`${PUBLIC_BASE}/`) ? PUBLIC_BASE : '';
export const href = (path: string): string => `${basename}${path}`;
