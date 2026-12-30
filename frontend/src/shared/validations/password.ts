export type PasswordStrengthScore = 1 | 2 | 3 | 4;

export interface PasswordStrength {
  /** 0 means empty password. */
  score: 0 | PasswordStrengthScore;
  label: string;
}

const LABELS: Record<PasswordStrengthScore, string> = {
  1: 'Muy débil',
  2: 'Débil',
  3: 'Buena',
  4: 'Fuerte',
};

/** Evaluate a password with simple rules: length, mixed case, digits and symbols. */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: '' };

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  const score: PasswordStrengthScore = points <= 1 ? 1 : points === 2 ? 2 : points === 3 ? 3 : 4;
  return { score, label: LABELS[score] };
}
