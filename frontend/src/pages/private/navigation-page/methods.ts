import type { MenuItem, MenuPermission, UserRole } from '../../../shared/core/api/types';
import type { MenuNode, PermissionMatrixRow } from './types';

export const MATRIX_ROLES: UserRole[] = ['admin', 'Administrador', 'proveedor', 'cliente'];

/** Builds the parent -> children menu tree. Orphan children are kept as roots. */
export function buildMenuTree(items: MenuItem[]): MenuNode[] {
  const byId = new Map<string, MenuNode>();
  for (const item of items) {
    byId.set(item.id, { ...item, children: [] });
  }

  const roots: MenuNode[] = [];
  for (const node of byId.values()) {
    if (node.isChild && node.uuidFather && byId.has(node.uuidFather)) {
      byId.get(node.uuidFather)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortByName = (a: MenuNode, b: MenuNode) => a.name.localeCompare(b.name);
  const sortChildren = (node: MenuNode) => {
    node.children.sort(sortByName);
    node.children.forEach(sortChildren);
  };
  roots.sort(sortByName);
  roots.forEach(sortChildren);
  return roots;
}

export function flattenTree(nodes: MenuNode[], depth = 0): { menu: MenuItem; depth: number }[] {
  const rows: { menu: MenuItem; depth: number }[] = [];
  for (const node of nodes) {
    const { children, ...menu } = node;
    rows.push({ menu, depth });
    rows.push(...flattenTree(children, depth + 1));
  }
  return rows;
}

/** Matrix menu x role with active permissions; highlights nothing by itself. */
export function buildPermissionMatrix(
  items: MenuItem[],
  permissions: MenuPermission[],
  roles: UserRole[] = MATRIX_ROLES,
): PermissionMatrixRow[] {
  const allowed = new Set(
    permissions
      .filter((permission) => permission.active)
      .map((permission) => `${permission.menuId}:${permission.role}`),
  );

  const tree = buildMenuTree(items);
  return flattenTree(tree).map(({ menu, depth }) => {
    const row: Record<UserRole, boolean> = {
      admin: false,
      Administrador: false,
      proveedor: false,
      cliente: false,
    };
    for (const role of roles) {
      row[role] = allowed.has(`${menu.id}:${role}`);
    }
    return { menu, depth, permissions: row };
  });
}
