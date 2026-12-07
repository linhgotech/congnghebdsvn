import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { LoginInput, UserRole } from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtPayload } from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private get accessSecret(): string {
    return (
      process.env.JWT_ACCESS_SECRET ||
      'propflow-dev-access-secret-key-min-32-chars-change-prod'
    );
  }

  private get refreshSecret(): string {
    return (
      process.env.JWT_REFRESH_SECRET ||
      'propflow-dev-refresh-secret-key-min-32-chars-change-prod'
    );
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase().trim() },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu không chính xác.',
      });
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu không chính xác.',
      });
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      provinceScope: user.provinceScope,
    };

    const tokens = await this.issueTokens(authUser);
    return { user: authUser, ...tokens };
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Không tìm thấy Refresh Token.',
      });
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });

      if (payload.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) {
        throw new Error('User not found');
      }

      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role as UserRole,
        provinceScope: user.provinceScope,
      };

      const tokens = await this.issueTokens(authUser);
      return { user: authUser, ...tokens };
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh Token đã hết hạn hoặc không hợp lệ.',
      });
    }
  }

  async issueTokens(user: AuthUser) {
    const basePayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      provinceScope: user.provinceScope,
    };

    const accessTtl = (process.env.JWT_ACCESS_TTL || '15m') as `${number}${'s' | 'm' | 'h' | 'd'}`;
    const refreshTtl = (process.env.JWT_REFRESH_TTL || '7d') as `${number}${'s' | 'm' | 'h' | 'd'}`;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { ...basePayload, type: 'access' as const },
        { secret: this.accessSecret, expiresIn: accessTtl },
      ),
      this.jwtService.signAsync(
        { ...basePayload, type: 'refresh' as const },
        { secret: this.refreshSecret, expiresIn: refreshTtl },
      ),
    ]);

    return { accessToken, refreshToken };
  }
}
