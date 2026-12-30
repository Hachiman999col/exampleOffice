/**
 * Tipos compartidos de la API.
 * Reflejan los contratos actuales del backend (nombres exactos: `Rol`, `requiered`).
 */

export type UserRole = 'admin' | 'Administrador' | 'proveedor' | 'cliente';

export type FormStatus = 'draft' | 'finish';
export type AnalysisStatus = 'pending' | 'in_progress' | 'finish';

export type QueryValue = string | number | boolean | null | undefined;

export interface ApiFieldError {
  input?: string;
  inputId?: string;
  message: string;
}

export interface HealthResponse {
  status: string;
}

/* ------------------------------- Sesión ---------------------------------- */

export interface CompanyRef {
  id: string;
  name: string;
  slug: string;
  active: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  lastName: string;
  Rol: UserRole;
  units?: unknown;
  notifications?: unknown;
  email: string;
  typeDocument: string;
  document: string;
  addres?: string | null;
  active: boolean;
  lastUpdate?: string | null;
  dateCreated?: string | null;
  companies: CompanyRef[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

/* ------------------------------ Empresas --------------------------------- */

export interface Company {
  id: string;
  name: string;
  slug: string;
  dbName: string;
  legalName: string | null;
  nit: string | null;
  logoFileId: string | null;
  mainResponsible: string | null;
  active: boolean;
  dateCreated: string;
  lastUpdate: string;
}

export type CompanyListQuery = {
  active?: boolean;
  limit?: number;
  offset?: number;
};

export interface CreateCompanyPayload {
  name: string;
  slug?: string;
  legalName?: string | null;
  nit?: string | null;
}

export interface UpdateCompanyPayload {
  name?: string;
  legalName?: string | null;
  nit?: string | null;
  active?: boolean;
  mainResponsible?: string | null;
  logoFileId?: string | null;
}

/* ------------------------------ Usuarios --------------------------------- */

export interface UserSummary {
  id: string;
  name: string;
  lastName: string;
  email: string;
  typeDocument: string;
  document: string;
  active: boolean;
}

export type User = AuthUser;

export type UserListQuery = {
  company?: string;
  role?: string;
  active?: boolean;
  limit?: number;
  offset?: number;
};

export interface CreateUserPayload {
  name: string;
  lastName: string;
  Rol: UserRole;
  units?: unknown;
  notifications?: unknown;
  email: string;
  typeDocument: string;
  document: string;
  addres?: string;
  active?: boolean;
  password: string;
  companies?: string[];
  company?: string;
}

export interface UpdateUserPayload {
  name?: string;
  lastName?: string;
  Rol?: UserRole;
  units?: unknown;
  notifications?: unknown;
  email?: string;
  typeDocument?: string;
  document?: string;
  addres?: string;
  active?: boolean;
  password?: string;
  companies?: string[];
  company?: string;
}

/* ------------------------------ Bitácora --------------------------------- */

export interface LogEntry {
  id: string;
  companyId: string | null;
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  detail: Record<string, unknown>;
  dateCreated: string;
}

export type LogListQuery = {
  companyId?: string;
  userId?: string;
  action?: string;
  entity?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

/* --------------------------- Menú y permisos ----------------------------- */

export interface MenuItem {
  id: string;
  name: string;
  iconName: string | null;
  route: string;
  icon: string | null;
  isChild: boolean;
  fatherName: string | null;
  uuidFather: string | null;
  active: boolean;
  lastUpdate?: string | null;
  dateCreated?: string | null;
  children?: MenuItem[];
}

export type MenuListQuery = {
  active?: boolean;
};

export interface CreateMenuItemPayload {
  name: string;
  iconName?: string | null;
  route: string;
  icon?: string | null;
  isChild?: boolean;
  fatherName?: string | null;
  uuidFather?: string | null;
  active?: boolean;
}

export type UpdateMenuItemPayload = Partial<CreateMenuItemPayload>;

export interface MenuPermission {
  id: string;
  menuId: string;
  role: UserRole;
  active: boolean;
  lastUpdate?: string | null;
  dateCreated?: string | null;
}

export type MenuPermissionListQuery = {
  menuId?: string;
  role?: UserRole;
};

export interface CreateMenuPermissionPayload {
  menuId: string;
  role: UserRole;
  active?: boolean;
}

export interface UpdateMenuPermissionPayload {
  active: boolean;
}

/* ------------------------------ Archivos --------------------------------- */

export interface FileRecord {
  id: string;
  name: string;
  kind: 'uploaded' | 'generate';
  extension: string;
  storageKey?: string;
  mimeType: string;
  size: number;
  dateCreated: string;
  lastUpdate: string;
  downloadUrl?: string;
}

export type FileListQuery = {
  kind?: 'uploaded' | 'generate';
  extension?: string;
};

/* ------------------------------ Parámetros ------------------------------- */

export interface EffectiveParam {
  id: string;
  globalParamId: string | null;
  source?: string;
  type: string;
  name: string;
  label: string | null;
  value: string | null;
  code: string | null;
  parentCode: string | null;
  active: boolean;
}

export type ParamsQuery = {
  type?: string;
  parentCode?: string;
};

export interface CompanyParam {
  id: string;
  type: string;
  name: string;
  label: string | null;
  value: string | null;
  code: string | null;
  parentCode: string | null;
  globalParamId: string | null;
  active: boolean;
  lastUpdate: string;
  dateCreated: string;
}

export type CompanyParamListQuery = {
  type?: string;
};

export interface CreateCompanyParamPayload {
  type: string;
  name: string;
  label?: string | null;
  value?: string | null;
  code?: string | null;
  parentCode?: string | null;
  globalParamId?: string | null;
  active?: boolean;
}

export type UpdateCompanyParamPayload = Partial<CreateCompanyParamPayload>;

/* --------------------------- Información legal --------------------------- */

export interface LegalLink {
  label: string;
  url: string;
}

export interface LegalInfo {
  id: string;
  name: string;
  title: string;
  content: string;
  links: LegalLink[];
  file: string | null;
  active: boolean;
  lastUpdate: string;
  dateCreated: string;
}

export type LegalInfoListQuery = {
  active?: boolean;
};

export interface CreateLegalInfoPayload {
  name: string;
  title: string;
  content: string;
  links?: LegalLink[];
  file?: string | null;
  active?: boolean;
}

export type UpdateLegalInfoPayload = Partial<CreateLegalInfoPayload>;

/* ------------------------------ Formularios ------------------------------ */

export interface InputValidation {
  type: string;
  value: string | number;
}

export interface FormInput {
  id: string;
  name: string;
  label: string;
  description: string | null;
  type: string;
  optionParam: string | null;
  active: boolean;
  requiered: boolean;
  hiddenValidationName: string | null;
  nameValidations: InputValidation[];
  sectionId: string;
  order: number;
  lastUpdate: string;
  dateCreated: string;
}

export interface FormSection {
  id: string;
  name: string;
  logName: string;
  codeSection: string;
  description: string | null;
  formId: string;
  order: number;
  lastUpdate: string;
  active: boolean;
  dateCreated: string;
  inputs: FormInput[];
}

export interface FormSummary {
  id: string;
  name: string;
  logName: string;
  userId: string;
  lastUpdate: string;
  active: boolean;
  expirationDate: string | null;
  status: string;
  dateCreated: string;
}

export interface FormTree extends FormSummary {
  sections: FormSection[];
}

export interface CreateFormPayload {
  name: string;
  logName: string;
  userId: string;
  active?: boolean;
  expirationDate?: string | null;
  status?: string;
}

export type UpdateFormPayload = Partial<CreateFormPayload>;

export interface CreateFormSectionPayload {
  name: string;
  logName: string;
  codeSection: string;
  description?: string | null;
  formId: string;
  order?: number;
  active?: boolean;
}

export type UpdateFormSectionPayload = Partial<CreateFormSectionPayload>;

export type FormSectionListQuery = {
  formId?: string;
};

export interface CreateFormInputPayload {
  name: string;
  label: string;
  description?: string | null;
  type: string;
  optionParam?: string | null;
  active?: boolean;
  requiered?: boolean;
  hiddenValidationName?: string | null;
  nameValidations?: InputValidation[];
  sectionId: string;
  order?: number;
}

export type UpdateFormInputPayload = Partial<CreateFormInputPayload>;

export type FormInputListQuery = {
  sectionId?: string;
};

/* ------------------------------ Invitaciones ----------------------------- */

export interface Invitation {
  id: string;
  userId: string;
  typeForm: string;
  createdBy: string | null;
  active: boolean;
  lastUpdate: string;
  dateCreated: string;
}

export interface InvitationListItem extends Invitation {
  url: string;
  user: UserSummary | null;
  formStatus: FormStatus | null;
  analysisStatus: AnalysisStatus | null;
}

export type InvitationListQuery = {
  userId?: string;
  typeForm?: string;
  active?: boolean;
  limit?: number;
  offset?: number;
};

export interface CreateInvitationPayload {
  userId: string;
  typeForm: string;
}

export interface CreateInvitationResponse extends Invitation {
  url: string;
  otp: string;
  otpExpiresAt: string;
}

export interface ResendOtpResponse {
  invitationId: string;
  url: string;
  otp: string;
  expiresAt: string;
}

/* --------------------------- Respuestas y análisis ----------------------- */

export type FormValue = string | number | boolean | string[] | null;

export interface FormAnswers {
  invitationId: string;
  values: Record<string, FormValue>;
  formStatus: FormStatus;
  finishedAt: string | null;
  lastUpdate: string | null;
  dateCreated: string | null;
}

export interface UpdateAnswersPayload {
  values?: Record<string, unknown>;
  formStatus?: FormStatus;
}

export interface UpdateAnswersResponse {
  answers: FormAnswers;
  analysis: Analysis | null;
}

export interface Analysis {
  id: string;
  uuidInvitacion: string;
  status: AnalysisStatus;
  dateStart: string;
  dateEnd: string | null;
  theme: string | null;
  observation: string | null;
  paidTransport: boolean;
  lastUpdate: string;
  dateCreated: string;
  /* Campos que agregan las consultas de lista y detalle. */
  userId?: string;
  typeForm?: string;
  invitationActive?: boolean;
  formStatus?: FormStatus | null;
  url?: string;
}

export type AnalysisListQuery = {
  status?: AnalysisStatus;
  uuidInvitacion?: string;
  paidTransport?: boolean;
  limit?: number;
  offset?: number;
};

export interface UpdateAnalysisPayload {
  status?: AnalysisStatus;
  theme?: string | null;
  observation?: string | null;
  paidTransport?: boolean;
}

export interface InvitationDetail extends Invitation {
  url: string;
  user: UserSummary;
  form: FormTree;
  answers: FormAnswers;
  analysis: Analysis | null;
}

/* --------------------------- Formulario público -------------------------- */

export interface RequestOtpResponse {
  sent: boolean;
  expiresAt: string;
  /** Solo viene cuando el backend tiene OTP_EXPOSE_CODE activo. */
  otp?: string;
}

export interface PublicFormInvitation {
  id: string;
  userId: string;
  typeForm: string;
  active: boolean;
  url: string;
}

export interface PublicFormSession {
  user: UserSummary;
  invitation: PublicFormInvitation;
  form: FormTree;
  answers: FormAnswers;
}

export interface VerifyOtpResponse extends PublicFormSession {
  token: string;
}

/* --------------------------------- PDF ----------------------------------- */

export interface PdfTable {
  headers?: string[];
  rows?: string[][];
}

export interface PdfSection {
  heading?: string;
  text?: string;
  paragraphs?: string[];
  items?: string[];
  table?: PdfTable;
}

export interface GeneratePdfPayload {
  title: string;
  subtitle?: string;
  body?: string;
  sections?: PdfSection[];
  footer?: string;
  fileName?: string;
}
