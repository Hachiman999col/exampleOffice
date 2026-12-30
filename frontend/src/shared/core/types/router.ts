import type { UserRole } from '../api/types';

export type RouteAccess = "public" | "private";

export interface RouteConfig {
  /**
   * URL segment. Top-level paths start with '/'.
   * Child paths are relative; '' or '/' is the index child (same URL as the parent).
   */
  path: string;
  /** Inherited from the parent. Default: 'private'. */
  access?: RouteAccess;
  /** Allowed roles for this route. Inherited from the parent when defined. */
  roles?: UserRole[];
  /**
   * Text shown in the breadcrumb for this route.
   * `:param` tokens are replaced with the param value; UUIDs show their first 10 characters.
   */
  label?: string;
  /** Custom element tag that the page module registers when loaded. */
  tag?: string;
  load?: () => Promise<unknown>;
  /** Path to go to instead of rendering. Absolute ('/x') or relative to the parent. */
  redirect?: string;
  /** Optional path to go to when the user is already signed in. */
  redirectIfAuthenticated?: string;
  children?: RouteConfig[];
}

export interface MatchedRoute {
  route: RouteConfig;
  /** Params captured in the full chain, including parent params. */
  params: Record<string, string>;
  /** Full route pattern, e.g. '/users/:id'. */
  pattern: string;
  /** Real path matched, e.g. '/users/42'. */
  path: string;
  /** Access after inheritance. */
  access: RouteAccess;
  /** Roles after inheritance, if any. */
  roles?: UserRole[];
}

export interface NavigateOptions {
  replace?: boolean;
}
