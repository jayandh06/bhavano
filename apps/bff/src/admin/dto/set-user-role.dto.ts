import { IsIn } from 'class-validator';
import type { UserRole } from '@bhavano/types';

const USER_ROLES: UserRole[] = ['user', 'admin'];

export class SetUserRoleDto {
  @IsIn(USER_ROLES)
  role!: UserRole;
}
