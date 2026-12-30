import { createSignal, type Signal, type Unsubscribe } from './signal';
import {
  clearSession,
  getActiveCompanyId,
  getSessionToken,
  setActiveCompanyId,
  setSessionToken,
} from '../core/api/config';
import { getMe } from '../core/api/general';
import type { AuthUser, CompanyRef, UserRole } from '../core/api/types';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

export interface AuthState {
  status: AuthStatus;
  authenticated: boolean;
  user: AuthUser | null;
  /** Empresa activa. `null` para el admin del sistema o si falta elegir. */
  companyId: string | null;
  company: CompanyRef | null;
  /** Empresas activas del usuario. */
  companies: CompanyRef[];
  error: string | null;
}

export const ROLE_HOME: Record<UserRole, string> = {
  admin: '/companies',
  Administrador: '/legal-info',
  proveedor: '/invitations',
  cliente: '/my-invitations',
};

export function homePathForRole(role: UserRole | null | undefined): string {
  if (!role) return '/login';
  return ROLE_HOME[role] ?? '/login';
}

export function activeCompanies(user: AuthUser | null): CompanyRef[] {
  if (!user) return [];
  return (user.companies ?? []).filter((company) => company.active);
}

function guestState(): AuthState {
  return {
    status: 'guest',
    authenticated: false,
    user: null,
    companyId: null,
    company: null,
    companies: [],
    error: null,
  };
}

function loadingState(): AuthState {
  return {
    status: 'loading',
    authenticated: false,
    user: null,
    companyId: null,
    company: null,
    companies: [],
    error: null,
  };
}

function authenticatedState(user: AuthUser, companyId: string | null): AuthState {
  const companies = activeCompanies(user);
  const company =
    user.Rol === 'admin'
      ? null
      : (companies.find((item) => item.id === companyId) ?? null);

  return {
    status: 'authenticated',
    authenticated: true,
    user,
    companyId: company?.id ?? null,
    company,
    companies,
    error: null,
  };
}

function resolveCompanyId(user: AuthUser, preferred: string | null): string | null {
  if (user.Rol === 'admin') return null;
  const companies = activeCompanies(user);
  if (companies.length === 0) return null;
  if (preferred && companies.some((company) => company.id === preferred)) return preferred;
  if (companies.length === 1) return companies[0].id;
  return null;
}

const authSignal: Signal<AuthState> = createSignal<AuthState>(
  getSessionToken() ? loadingState() : guestState(),
);

let restorePromise: Promise<void> | null = null;

async function restore(): Promise<void> {
  if (restorePromise) return restorePromise;

  const token = getSessionToken();
  if (!token) {
    if (authSignal.get().status !== 'guest') authSignal.set(guestState());
    return;
  }

  restorePromise = (async () => {
    try {
      const user = await getMe();
      const companyId = resolveCompanyId(user, getActiveCompanyId());
      setActiveCompanyId(companyId);
      authSignal.set(authenticatedState(user, companyId));
    } catch {
      clearSession();
      authSignal.set(guestState());
    } finally {
      restorePromise = null;
    }
  })();

  return restorePromise;
}

export const auth = {
  get: (): AuthState => authSignal.get(),
  subscribe: (subscriber: (state: AuthState) => void): Unsubscribe =>
    authSignal.subscribe(subscriber),

  /** Restaura la sesión desde el token guardado con `GET /auth/me`. */
  restore,

  /**
   * Guarda la sesión. Si el usuario tiene una sola empresa activa se elige
   * automáticamente; si tiene varias, queda pendiente elegirla al inicio.
   */
  signIn(token: string, user: AuthUser): void {
    setSessionToken(token);
    const companyId = user.Rol === 'admin' ? null : resolveCompanyId(user, null);
    setActiveCompanyId(companyId);
    authSignal.set(authenticatedState(user, companyId));
  },

  signOut(): void {
    clearSession();
    authSignal.set(guestState());
  },

  selectCompany(companyId: string): void {
    const state = authSignal.get();
    if (!state.user || state.user.Rol === 'admin') return;
    const company = activeCompanies(state.user).find((item) => item.id === companyId);
    if (!company) throw new Error('La empresa seleccionada no está disponible.');
    setActiveCompanyId(company.id);
    authSignal.set(authenticatedState(state.user, company.id));
  },

  needsCompanySelection(): boolean {
    const state = authSignal.get();
    return (
      state.status === 'authenticated' &&
      state.user !== null &&
      state.user.Rol !== 'admin' &&
      state.companyId === null
    );
  },

  hasRole(...roles: UserRole[]): boolean {
    const state = authSignal.get();
    return state.user !== null && roles.includes(state.user.Rol);
  },
};
