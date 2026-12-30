import type { Company, LogEntry, User } from '../../../shared/core/api/types';
import type { LogRow } from './types';

const DETAIL_MAX_LENGTH = 140;

export function buildLogLookups(companies: Company[], users: User[]) {
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));
  const userLabels = new Map(
    users.map((user) => [
      user.id,
      `${user.name ?? ''} ${user.lastName ?? ''}`.trim() || user.email || user.id,
    ]),
  );
  return { companyNames, userLabels };
}

export function formatLogDetail(detail: unknown): string {
  if (detail === undefined || detail === null) return '';
  let text: string;
  if (typeof detail === 'string') {
    text = detail;
  } else {
    try {
      text = JSON.stringify(detail);
    } catch {
      text = String(detail);
    }
  }
  if (text.length <= DETAIL_MAX_LENGTH) return text;
  return `${text.slice(0, DETAIL_MAX_LENGTH - 1)}…`;
}

export function mapLogRow(
  log: LogEntry,
  companyNames: Map<string, string>,
  userLabels: Map<string, string>,
): LogRow {
  return {
    ...log,
    companyName: log.companyId ? (companyNames.get(log.companyId) ?? log.companyId) : '—',
    userLabel: log.userId ? (userLabels.get(log.userId) ?? log.userId) : '—',
    detailText: formatLogDetail(log.detail),
  };
}
