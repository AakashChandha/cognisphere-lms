import { RoleName } from '@prisma/client';

/**
 * Canonical role names used across guards, decorators and seed data. Reuses
 * Prisma's generated `RoleName` enum directly (single source of truth for
 * role values, defined once in `schema.prisma`) instead of maintaining a
 * parallel, easily-out-of-sync copy.
 */
export const AppRole = RoleName;
export type AppRole = RoleName;

/** The staff view a user gets on routes shared by tutors and Masters: a Master sees everything. */
export function staffRoleOf(roles: AppRole[]): 'TUTOR' | 'MASTER' {
  return roles.includes(AppRole.MASTER) ? 'MASTER' : 'TUTOR';
}
