import { html } from 'lit';
import pencilSquareOutline from 'heroicons/24/outline/pencil-square.svg?raw';
import trashOutline from 'heroicons/24/outline/trash.svg?raw';
import '../../../components/ui/icons/index';
import type { FieldDef, FormValues } from '../../../components/forms/form.types';
import type {
  CreateUserPayload,
  UpdateUserPayload,
  User,
  UserRole,
} from '../../../shared/core/api/types';
import { isEmail } from '../../../shared/validations/email';
import type {
  CompanyOption,
  DocumentTypeOption,
  UserAction,
  UserActionDetail,
  UserRow,
} from './types';

const ACTION_BUTTON_CLASS =
  'flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-muted hover:border-line hover:bg-base hover:text-accent';

const ALLOWED_CREATE_ROLES: UserRole[] = ['Administrador', 'proveedor', 'cliente'];

export const FALLBACK_DOCUMENT_TYPES: DocumentTypeOption[] = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'NIT', label: 'Número de identificación tributaria' },
  { value: 'TI', label: 'Tarjeta de identidad' },
  { value: 'PA', label: 'Pasaporte' },
  { value: 'RC', label: 'Registro civil' },
];

export const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'Administrador', label: 'Administrador' },
  { value: 'proveedor', label: 'Proveedor' },
  { value: 'cliente', label: 'Cliente' },
];

function emitRowAction(action: UserAction, row: UserRow) {
  return (event: Event) => {
    const target = event.currentTarget as HTMLElement;
    target.dispatchEvent(
      new CustomEvent<UserActionDetail>('row-action', {
        detail: { action, row },
        bubbles: true,
        composed: true,
      }),
    );
  };
}

export function companyNamesOf(user: User): string {
  const names = (user.companies ?? []).map((company) => company.name).filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'Sin empresa';
}

export function mapUserRow(user: User): UserRow {
  return { ...user, companyNames: companyNamesOf(user) };
}

export function renderActiveBadge(active: boolean) {
  const color = active ? 'border-accent text-accent' : 'border-line text-muted';
  return html`
    <span class="inline-flex items-center border ${color} px-2 py-0.5 text-xs font-bold">
      ${active ? 'Activo' : 'Inactivo'}
    </span>
  `;
}

export function renderUserActions(row: UserRow) {
  const fullName = `${row.name} ${row.lastName}`;

  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Editar a ${fullName}`}
        title="Editar"
        @click=${emitRowAction('edit', row)}
      >
        <ui-icon .svg=${pencilSquareOutline} size="sm"></ui-icon>
      </button>
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Eliminar a ${fullName}`}
        title="Eliminar"
        @click=${emitRowAction('delete', row)}
      >
        <ui-icon .svg=${trashOutline} size="sm"></ui-icon>
      </button>
    </div>
  `;
}

export function buildDocumentTypeFieldsOptions(
  documentTypes: DocumentTypeOption[],
): { value: string; label: string }[] {
  const list = documentTypes.length > 0 ? documentTypes : FALLBACK_DOCUMENT_TYPES;
  return list.map((item) => ({ value: item.value, label: item.label }));
}

function baseFields(
  documentTypes: DocumentTypeOption[],
  companies: CompanyOption[],
): FieldDef[] {
  const roleOptions = ROLE_OPTIONS.map((item) => ({ value: item.value, label: item.label }));
  return [
    { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Ana' },
    { type: 'text', name: 'lastName', label: 'Apellido', placeholder: 'Pérez' },
    { type: 'email', name: 'email', label: 'Correo', placeholder: 'ana@empresa.com' },
    {
      type: 'select',
      name: 'typeDocument',
      label: 'Tipo de documento',
      placeholder: 'Selecciona un tipo',
      options: buildDocumentTypeFieldsOptions(documentTypes),
    },
    { type: 'text', name: 'document', label: 'Documento', placeholder: '123456789' },
    {
      type: 'select',
      name: 'Rol',
      label: 'Rol',
      placeholder: 'Selecciona un rol',
      options: roleOptions,
    },
    {
      type: 'select',
      name: 'company',
      label: 'Empresa',
      placeholder: 'Selecciona una empresa',
      options: companies.map((company) => ({ value: company.id, label: company.name })),
    },
  ];
}

export function buildCreateUserFields(
  documentTypes: DocumentTypeOption[],
  companies: CompanyOption[],
): FieldDef[] {
  return [
    ...baseFields(documentTypes, companies),
    {
      type: 'password',
      name: 'password',
      label: 'Contraseña',
      placeholder: 'Mínimo 8 caracteres',
      autocomplete: 'new-password',
    },
  ];
}

export function buildEditUserFields(
  documentTypes: DocumentTypeOption[],
  companies: CompanyOption[],
): FieldDef[] {
  return [
    ...baseFields(documentTypes, companies),
    {
      type: 'password',
      name: 'password',
      label: 'Nueva contraseña',
      hint: 'Opcional. Déjala vacía para conservar la contraseña actual.',
      placeholder: 'Mínimo 8 caracteres',
      autocomplete: 'new-password',
    },
    { type: 'checkbox', name: 'active', label: 'Usuario activo' },
  ];
}

export type UserPayloadResult<T> =
  | { ok: true; payload: T }
  | { ok: false; error: string };

function validateCommon(values: FormValues): { ok: true } | { ok: false; error: string } {
  const name = String(values.name ?? '').trim();
  const lastName = String(values.lastName ?? '').trim();
  const email = String(values.email ?? '').trim();
  const typeDocument = String(values.typeDocument ?? '').trim();
  const document = String(values.document ?? '').trim();
  const Rol = String(values.Rol ?? '') as UserRole;
  const company = String(values.company ?? '');

  if (!name || !lastName) return { ok: false, error: 'Escribe el nombre y el apellido.' };
  if (!email || !isEmail(email)) return { ok: false, error: 'Escribe un correo válido.' };
  if (!typeDocument) return { ok: false, error: 'Selecciona el tipo de documento.' };
  if (!document) return { ok: false, error: 'Escribe el número de documento.' };
  if (!ALLOWED_CREATE_ROLES.includes(Rol)) return { ok: false, error: 'Selecciona un rol.' };
  if (!company) return { ok: false, error: 'Selecciona una empresa.' };

  return { ok: true };
}

export function buildCreateUserPayload(values: FormValues): UserPayloadResult<CreateUserPayload> {
  const common = validateCommon(values);
  if (!common.ok) return common;

  const password = String(values.password ?? '');
  if (password.length < 8) {
    return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' };
  }

  return {
    ok: true,
    payload: {
      name: String(values.name).trim(),
      lastName: String(values.lastName).trim(),
      email: String(values.email).trim(),
      typeDocument: String(values.typeDocument).trim(),
      document: String(values.document).trim(),
      password,
      Rol: String(values.Rol) as UserRole,
      companies: [String(values.company)],
    },
  };
}

export function buildUpdateUserPayload(
  values: FormValues,
  original: User,
): UserPayloadResult<UpdateUserPayload> {
  const common = validateCommon(values);
  if (!common.ok) return common;

  const password = String(values.password ?? '');
  if (password && password.length < 8) {
    return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' };
  }

  const payload: UpdateUserPayload = {
    name: String(values.name).trim(),
    lastName: String(values.lastName).trim(),
    email: String(values.email).trim(),
    typeDocument: String(values.typeDocument).trim(),
    document: String(values.document).trim(),
    Rol: String(values.Rol) as UserRole,
    active: Boolean(values.active),
  };
  if (password) payload.password = password;

  const selectedCompany = String(values.company);
  const currentPrimary = original.companies?.[0]?.id ?? '';
  // Si la empresa no cambió no se envía `companies` para no quitar otras empresas.
  if (selectedCompany !== currentPrimary) {
    payload.companies = [selectedCompany];
  }

  return { ok: true, payload };
}

export function userToEditFormValues(user: User): FormValues {
  return {
    name: user.name,
    lastName: user.lastName,
    email: user.email,
    typeDocument: user.typeDocument,
    document: user.document,
    Rol: user.Rol,
    company: user.companies?.[0]?.id ?? '',
    password: '',
    active: user.active,
  };
}
