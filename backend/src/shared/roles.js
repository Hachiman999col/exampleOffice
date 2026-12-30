// Roles únicos permitidos. Cada usuario tiene uno solo.
export const ROLES = {
  SYSTEM_ADMIN: 'admin',
  COMPANY_ADMIN: 'Administrador',
  PROVIDER: 'proveedor',
  CLIENT: 'cliente',
};

export const VALID_ROLES = Object.values(ROLES);
