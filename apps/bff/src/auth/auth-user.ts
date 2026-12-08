import type { AuthUser } from '@bhavano/types';
import type { User } from '@prisma/client';

/** The user as the auth endpoints return it. */
export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    phone: user.phone ?? undefined,
    email: user.email ?? undefined,
    name: user.name ?? undefined,
    role: user.role,
  };
}
