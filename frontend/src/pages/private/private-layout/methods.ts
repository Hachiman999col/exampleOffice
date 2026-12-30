import type { AuthUser } from '../../../shared/core/api/types';
import { DEFAULT_NAV_ICON, NAV_ICONS, ROLE_LABELS } from './constants';

/** True when the current path is the link target or one of its children. */
export function isNavActive(path: string, href: string): boolean {
  if (href === '/') return path === '/';
  return path === href || path.startsWith(`${href}/`);
}

export function navIconForRoute(route: string): string {
  return NAV_ICONS[route] ?? DEFAULT_NAV_ICON;
}

export function roleLabel(role: string | null | undefined): string {
  if (!role) return '';
  return ROLE_LABELS[role] ?? role;
}

export function userFullName(user: AuthUser | null): string {
  if (!user) return 'Usuario';
  const full = `${user.name ?? ''} ${user.lastName ?? ''}`.trim();
  return full || user.email || 'Usuario';
}
