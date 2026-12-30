import { ANALYSIS_ROUTE } from '../../../pages/private/analysis-page/config';
import { COMPANIES_ROUTE } from '../../../pages/private/companies-page/config';
import { COMPANY_PARAMS_ROUTE } from '../../../pages/private/company-params-page/config';
import { FORMS_ROUTE } from '../../../pages/private/forms-page/config';
import { INVITATION_DETAIL_ROUTE } from '../../../pages/private/invitation-detail-page/config';
import { INVITATIONS_ROUTE } from '../../../pages/private/invitations-page/config';
import { LEGAL_INFO_ROUTE } from '../../../pages/private/legal-info-page/config';
import { LOGS_ROUTE } from '../../../pages/private/logs-page/config';
import { MY_INVITATION_DETAIL_ROUTE } from '../../../pages/private/my-invitation-detail-page/config';
import { MY_INVITATIONS_ROUTE } from '../../../pages/private/my-invitations-page/config';
import { NAVIGATION_ROUTE } from '../../../pages/private/navigation-page/config';
import { PRIVATE_LAYOUT_ROUTE } from '../../../pages/private/private-layout/config';
import { SELECT_COMPANY_ROUTE } from '../../../pages/private/select-company-page/config';
import { USERS_ROUTE } from '../../../pages/private/users-page/config';
import { FORM_COMPLETE_ROUTE } from '../../../pages/public/form-complete-page/config';
import { FORM_OTP_ROUTE } from '../../../pages/public/form-otp-page/config';
import { LOGIN_ROUTE } from '../../../pages/public/login-page/config';
import { RECOVER_NEW_PASSWORD_ROUTE } from '../../../pages/public/recover-new-password-page/config';
import { RECOVER_OTP_ROUTE } from '../../../pages/public/recover-otp-page/config';
import { RECOVER_PASSWORD_ROUTE } from '../../../pages/public/recover-password-page/config';
import type { RouteConfig } from '../types/router';

/**
 * Route table.
 * Each route is configured in the `config.ts` file of its page folder.
 * - `access` is inherited by children. Default is 'private'.
 * - `roles` is inherited by children when defined.
 * - `children` paths are relative to the parent. '' or '/' is the index child.
 * - ':param' in a path captures a segment and is passed to the page as `routeParams`.
 * - A parent needs a `<router-outlet>` element where its children render.
 * - All private routes are children of PRIVATE_LAYOUT_ROUTE so they share the
 *   sidebar, header and scrollable content area.
 */
export const ROUTES: RouteConfig[] = [
  LOGIN_ROUTE,
  RECOVER_PASSWORD_ROUTE,
  RECOVER_OTP_ROUTE,
  RECOVER_NEW_PASSWORD_ROUTE,
  FORM_OTP_ROUTE,
  FORM_COMPLETE_ROUTE,
  {
    ...PRIVATE_LAYOUT_ROUTE,
    children: [
      SELECT_COMPANY_ROUTE,
      USERS_ROUTE,
      COMPANIES_ROUTE,
      LOGS_ROUTE,
      LEGAL_INFO_ROUTE,
      NAVIGATION_ROUTE,
      COMPANY_PARAMS_ROUTE,
      FORMS_ROUTE,
      INVITATIONS_ROUTE,
      INVITATION_DETAIL_ROUTE,
      ANALYSIS_ROUTE,
      MY_INVITATIONS_ROUTE,
      MY_INVITATION_DETAIL_ROUTE,
    ],
  },
];
