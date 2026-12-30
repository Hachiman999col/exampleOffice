import { activeCompanies } from '../../../shared/context/auth';
import type { AuthUser, CompanyRef } from '../../../shared/core/api/types';

/** Active companies available to choose from. */
export function selectableCompanies(user: AuthUser | null): CompanyRef[] {
  if (!user || user.Rol === 'admin') return [];
  return activeCompanies(user);
}
