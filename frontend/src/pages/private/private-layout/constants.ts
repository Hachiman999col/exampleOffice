import adjustmentsHorizontalOutline from 'heroicons/24/outline/adjustments-horizontal.svg?raw';
import bellAlertOutline from 'heroicons/24/outline/bell-alert.svg?raw';
import buildingOfficeOutline from 'heroicons/24/outline/building-office.svg?raw';
import chartBarOutline from 'heroicons/24/outline/chart-bar.svg?raw';
import clipboardDocumentListOutline from 'heroicons/24/outline/clipboard-document-list.svg?raw';
import documentTextOutline from 'heroicons/24/outline/document-text.svg?raw';
import envelopeOutline from 'heroicons/24/outline/envelope.svg?raw';
import inboxOutline from 'heroicons/24/outline/inbox.svg?raw';
import queueListOutline from 'heroicons/24/outline/queue-list.svg?raw';
import squares2x2Outline from 'heroicons/24/outline/squares-2x2.svg?raw';
import usersOutline from 'heroicons/24/outline/users.svg?raw';

export const BRAND_NAME = 'exampleOffice';
export const PANEL_LABEL = 'Panel';

export const NAV_ICONS: Record<string, string> = {
  '/companies': buildingOfficeOutline,
  '/users': usersOutline,
  '/logs': bellAlertOutline,
  '/legal-info': documentTextOutline,
  '/navigation': queueListOutline,
  '/company-params': adjustmentsHorizontalOutline,
  '/forms': clipboardDocumentListOutline,
  '/invitations': envelopeOutline,
  '/analysis': chartBarOutline,
  '/my-invitations': inboxOutline,
};

export const DEFAULT_NAV_ICON = squares2x2Outline;

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador del sistema',
  Administrador: 'Administrador de empresa',
  proveedor: 'Proveedor',
  cliente: 'Cliente',
};
