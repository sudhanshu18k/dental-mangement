/**
 * Super admin email — sourced from environment variable.
 * Never hardcode emails directly in components.
 */
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || '').toLowerCase().trim();

export function isSuperAdminEmail(email: string | undefined | null): boolean {
  if (!email || !SUPER_ADMIN_EMAIL) return false;
  return email.toLowerCase().trim() === SUPER_ADMIN_EMAIL;
}

