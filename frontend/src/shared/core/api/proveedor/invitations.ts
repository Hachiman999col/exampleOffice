/**
 * Invitaciones que crea el `proveedor`.
 * La lectura (`listInvitations`, `getInvitation`) se comparte en
 * `general/general.ts`.
 */
import { post, type ApiCallOptions } from '../config';
import type {
  CreateInvitationPayload,
  CreateInvitationResponse,
  ResendOtpResponse,
} from '../types';

export function createInvitation(
  payload: CreateInvitationPayload,
  options?: ApiCallOptions,
): Promise<CreateInvitationResponse> {
  return post<CreateInvitationResponse>('/invitations', payload, {
    company: 'required',
    ...options,
  });
}

export function resendInvitationOtp(
  invitationId: string,
  options?: ApiCallOptions,
): Promise<ResendOtpResponse> {
  return post<ResendOtpResponse>(`/invitations/${invitationId}/otp`, undefined, {
    company: 'required',
    ...options,
  });
}
