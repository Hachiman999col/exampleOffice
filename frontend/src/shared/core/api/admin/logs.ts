/** Bitácora. Solo `admin` del sistema. */
import { get, type ApiCallOptions } from '../config';
import type { LogEntry, LogListQuery } from '../types';

export function listLogs(
  query?: LogListQuery,
  options?: ApiCallOptions,
): Promise<LogEntry[]> {
  return get<LogEntry[]>('/logs', { query, company: 'none', ...options });
}

export function getLog(id: string, options?: ApiCallOptions): Promise<LogEntry> {
  return get<LogEntry>(`/logs/${id}`, { company: 'none', ...options });
}
