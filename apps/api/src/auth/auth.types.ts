import { UserRole } from '@propflow/shared';

export interface JwtPayload {
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
  provinceScope: string[];
  type: 'access' | 'refresh';
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  provinceScope: string[];
}
