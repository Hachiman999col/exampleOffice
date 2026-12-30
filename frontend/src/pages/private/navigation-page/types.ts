import type { MenuItem, MenuPermission, UserRole } from '../../../shared/core/api/types';

export type MenuNode = Omit<MenuItem, 'children'> & { children: MenuNode[] };

export interface PermissionMatrixRow {
  menu: MenuItem;
  depth: number;
  permissions: Record<UserRole, boolean>;
}

export type PermissionMap = MenuPermission[];
