/**
 * Password strength checker.
 * Returns a score 0-4 and descriptive label.
 */

export const PASSWORD_RULES = [
  { id: 'length',    label: 'At least 8 characters',               test: (p) => p.length >= 8 },
  { id: 'uppercase', label: 'One uppercase letter (A–Z)',           test: (p) => /[A-Z]/.test(p) },
  { id: 'lowercase', label: 'One lowercase letter (a–z)',           test: (p) => /[a-z]/.test(p) },
  { id: 'number',    label: 'One number (0–9)',                     test: (p) => /\d/.test(p) },
  { id: 'special',   label: 'One special character (!@#$%^&*)',     test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const LEVELS = [
  { score: 0, label: '',          color: 'bg-[#e8edf4]',   textColor: 'text-[#52657A]' },
  { score: 1, label: 'Weak',      color: 'bg-red-400',     textColor: 'text-red-500'   },
  { score: 2, label: 'Fair',      color: 'bg-orange-400',  textColor: 'text-orange-500'},
  { score: 3, label: 'Good',      color: 'bg-yellow-400',  textColor: 'text-yellow-600'},
  { score: 4, label: 'Strong',    color: 'bg-[#2687B4]',   textColor: 'text-[#2687B4]' },
  { score: 5, label: 'Very Strong', color: 'bg-green-500', textColor: 'text-green-600' },
];

/**
 * @param {string} password
 * @returns {{ score: number, level: object, passed: string[], failed: string[] }}
 */
export function checkPasswordStrength(password) {
  if (!password) return { score: 0, level: LEVELS[0], passed: [], failed: PASSWORD_RULES.map(r => r.id) };

  const passed = PASSWORD_RULES.filter(r => r.test(password)).map(r => r.id);
  const failed = PASSWORD_RULES.filter(r => !r.test(password)).map(r => r.id);
  const score = Math.min(passed.length, 5);
  const level = LEVELS[score] || LEVELS[0];

  return { score, level, passed, failed };
}
