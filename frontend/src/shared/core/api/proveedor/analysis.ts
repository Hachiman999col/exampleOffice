/**
 * Escritura del análisis. Solo `proveedor`.
 * La lectura (`listAnalysis`, `getAnalysis`, `getAnalysisByInvitation`) se
 * comparte con `Administrador` en `general/general.ts`.
 */
import { patch, type ApiCallOptions } from '../config';
import type { Analysis, UpdateAnalysisPayload } from '../types';

export function updateAnalysis(
  id: string,
  payload: UpdateAnalysisPayload,
  options?: ApiCallOptions,
): Promise<Analysis> {
  return patch<Analysis>(`/analysis/${id}`, payload, {
    company: 'required',
    ...options,
  });
}
