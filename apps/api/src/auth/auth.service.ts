import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OAuthProvider as PrismaOAuthProvider, UserRole as PrismaUserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import {
  ActivityStatus,
  AUTH_MAX_FAILED_ATTEMPTS,
  ForgotPasswordInput,
  LoginInput,
  OAuthProvider,
  RegisterGmailInput,
  ResetPasswordOtpInput,
  UserRole,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { AuthLockoutService } from './auth-lockout.service';
import { MailService } from './mail.service';
import { AuthUser, JwtPayload } from './auth.types';

export interface RequestMeta {
  ip: string;
  userAgent: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly redis: RedisService,
    private readonly lockout: AuthLockoutService,
    private readonly mailService: MailService,
    private readonly activityLogs: ActivityLogsService,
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

  private toAuthUser(user: any): AuthUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      provinceScope: user.provinceScope ?? ['92'],
    };
  }

  private serializeUserProfile(user: any) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? null,
      avatarUrl: user.avatarUrl ?? null,
      authProvider: user.authProvider ?? 'LOCAL',
      role: user.role as UserRole,
      provinceScope: user.provinceScope ?? ['92'],
    };
  }

  async login(input: LoginInput, meta: RequestMeta) {
    const email = input.email.toLowerCase().trim();

    try {
      await this.lockout.assertAllowedBeforeAttempt(
        'login',
        meta.ip,
        email,
        input.captchaToken,
        input.captchaAnswer,
      );
    } catch (err) {
      await this.activityLogs.record({
        userEmail: email,
        action: 'LOGIN_LOCKED_OR_CAPTCHA',
        module: 'AUTH',
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: ActivityStatus.BLOCKED,
      });
      throw err;
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    const passwordOk = user ? await bcrypt.compare(input.password, user.passwordHash) : false;

    if (!user || !passwordOk || user.isActive === false) {
      const failState = await this.lockout.recordFailure('login', meta.ip, email);
      await this.activityLogs.record({
        userId: user?.id ?? null,
        userEmail: email,
        userFullName: user?.fullName ?? null,
        userRole: user?.role ?? null,
        action: 'LOGIN_FAILED',
        module: 'AUTH',
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: ActivityStatus.FAILED,
        metadata: failState,
      });

      if (failState.lockoutSecondsRemaining > 0) {
        throw new HttpException(
          {
            code: 'AUTH_TEMPORARILY_LOCKED',
            message: `Bạn đã nhập sai quá ${AUTH_MAX_FAILED_ATTEMPTS} lần. Tạm khóa ${failState.lockoutSecondsRemaining} giây và yêu cầu xác thực CAPTCHA.`,
            details: failState,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu không chính xác.',
        details: failState,
      });
    }

    await this.lockout.clearFailures('login', meta.ip, email);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const authUser = this.toAuthUser(user);
    const tokens = await this.issueTokens(authUser);

    await this.activityLogs.record({
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      userRole: user.role,
      action: 'LOGIN_SUCCESS',
      module: 'AUTH',
      targetId: user.id,
      targetLabel: user.email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      status: ActivityStatus.SUCCESS,
    });

    return { user: this.serializeUserProfile(user), ...tokens };
  }

  async registerWithGmail(input: RegisterGmailInput, meta: RequestMeta) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Địa chỉ Gmail này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng chức năng Quên mật khẩu.',
      });
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: input.fullName.trim(),
        phone: input.phone?.trim() || null,
        authProvider: 'GMAIL_REGISTER',
        emailVerified: false,
        role: PrismaUserRole.MEMBER,
        provinceScope: ['92'],
        lastLoginAt: new Date(),
      },
    });

    const authUser = this.toAuthUser(created);
    const tokens = await this.issueTokens(authUser);

    await this.activityLogs.record({
      userId: created.id,
      userEmail: created.email,
      userFullName: created.fullName,
      userRole: created.role,
      action: 'REGISTER_GMAIL',
      module: 'AUTH',
      targetId: created.id,
      targetLabel: created.email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      status: ActivityStatus.SUCCESS,
    });

    return { user: this.serializeUserProfile(created), ...tokens };
  }

  async requestForgotPasswordOtp(input: ForgotPasswordInput, meta: RequestMeta) {
    const email = input.email.toLowerCase().trim();

    await this.lockout.assertAllowedBeforeAttempt(
      'forgot-password',
      meta.ip,
      email,
      input.captchaToken,
      input.captchaAnswer,
    );

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      const failState = await this.lockout.recordFailure('forgot-password', meta.ip, email);
      await this.activityLogs.record({
        userEmail: email,
        action: 'FORGOT_PASSWORD_EMAIL_NOT_FOUND',
        module: 'AUTH',
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: ActivityStatus.FAILED,
        metadata: failState,
      });

      if (failState.lockoutSecondsRemaining > 0) {
        throw new HttpException(
          {
            code: 'AUTH_TEMPORARILY_LOCKED',
            message: `Bạn đã nhập sai Gmail quá ${AUTH_MAX_FAILED_ATTEMPTS} lần. Tạm khóa ${failState.lockoutSecondsRemaining} giây và yêu cầu xác thực CAPTCHA.`,
            details: failState,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadRequestException({
        code: 'GMAIL_NOT_FOUND',
        message: 'Địa chỉ Gmail không tồn tại trong hệ thống. Vui lòng kiểm tra lại.',
        details: failState,
      });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const codeHash = crypto.createHash('sha256').update(`${email}:${otpCode}`).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.prisma.passwordResetOtp.create({
      data: {
        email,
        codeHash,
        expiresAt,
        ipAddress: meta.ip,
      },
    });

    await this.mailService.sendOtpEmail(email, user.fullName, otpCode);
    await this.lockout.clearFailures('forgot-password', meta.ip, email);

    await this.activityLogs.record({
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      userRole: user.role,
      action: 'FORGOT_PASSWORD_OTP_SENT',
      module: 'AUTH',
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      status: ActivityStatus.SUCCESS,
    });

    return {
      sent: true,
      email,
      expiresInSeconds: 600,
      message: 'Mã OTP 6 chữ số đã được gửi tới hộp thư Gmail của bạn (hiệu lực 10 phút).',
      ...(process.env.NODE_ENV === 'test' ? { _testOtp: otpCode } : {}),
    };
  }

  async resetPasswordWithOtp(input: ResetPasswordOtpInput, meta: RequestMeta) {
    const email = input.email.toLowerCase().trim();

    await this.lockout.assertAllowedBeforeAttempt(
      'forgot-password',
      meta.ip,
      email,
      input.captchaToken,
      input.captchaAnswer,
    );

    const latestOtp = await this.prisma.passwordResetOtp.findFirst({
      where: {
        email,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    const expectedHash = crypto
      .createHash('sha256')
      .update(`${email}:${input.otp.trim()}`)
      .digest('hex');

    if (!latestOtp || latestOtp.codeHash !== expectedHash) {
      const failState = await this.lockout.recordFailure('forgot-password', meta.ip, email);
      if (failState.lockoutSecondsRemaining > 0) {
        throw new HttpException(
          {
            code: 'AUTH_TEMPORARILY_LOCKED',
            message: `Bạn đã nhập sai OTP quá ${AUTH_MAX_FAILED_ATTEMPTS} lần. Tạm khóa ${failState.lockoutSecondsRemaining} giây và yêu cầu CAPTCHA.`,
            details: failState,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_OTP',
        message: 'Mã OTP không chính xác hoặc đã hết hạn.',
        details: failState,
      });
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestException({
        code: 'GMAIL_NOT_FOUND',
        message: 'Tài khoản không tồn tại.',
      });
    }

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, emailVerified: true },
      }),
      this.prisma.passwordResetOtp.update({
        where: { id: latestOtp.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await this.lockout.clearFailures('forgot-password', meta.ip, email);
    await this.lockout.clearFailures('login', meta.ip, email);

    await this.activityLogs.record({
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      userRole: user.role,
      action: 'PASSWORD_RESET_SUCCESS',
      module: 'AUTH',
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      status: ActivityStatus.SUCCESS,
    });

    return {
      reset: true,
      message: 'Đổi mật khẩu thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới.',
    };
  }

  getOAuthProvidersStatus() {
    const apiBase = (process.env.API_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
    return [
      {
        provider: OAuthProvider.GOOGLE,
        label: 'Google / Gmail',
        configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        authUrl: `${apiBase}/api/v1/auth/oauth/google`,
      },
      {
        provider: OAuthProvider.FACEBOOK,
        label: 'Facebook',
        configured: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
        authUrl: `${apiBase}/api/v1/auth/oauth/facebook`,
      },
      {
        provider: OAuthProvider.ZALO,
        label: 'Zalo',
        configured: Boolean(process.env.ZALO_APP_ID && process.env.ZALO_APP_SECRET),
        authUrl: `${apiBase}/api/v1/auth/oauth/zalo`,
      },
    ];
  }

  async buildOAuthAuthorizationUrl(rawProvider: string, apiOrigin: string): Promise<string> {
    const provider = rawProvider.toLowerCase();
    const state = crypto.randomBytes(16).toString('hex');
    await this.redis.set(`auth:oauth:state:${state}`, provider, 600);
    const callbackUrl = `${apiOrigin.replace(/\/+$/, '')}/api/v1/auth/oauth/${provider}/callback`;

    if (provider === 'google') {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
        return this.buildFrontendOAuthErrorUrl(
          'google',
          'Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trên Render.',
        );
      }
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'select_account',
        state,
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    if (provider === 'facebook') {
      const appId = process.env.FACEBOOK_APP_ID;
      if (!appId || !process.env.FACEBOOK_APP_SECRET) {
        return this.buildFrontendOAuthErrorUrl(
          'facebook',
          'Chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET trên Render.',
        );
      }
      const params = new URLSearchParams({
        client_id: appId,
        redirect_uri: callbackUrl,
        scope: 'email,public_profile',
        response_type: 'code',
        state,
      });
      return `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`;
    }

    if (provider === 'zalo') {
      const appId = process.env.ZALO_APP_ID;
      if (!appId || !process.env.ZALO_APP_SECRET) {
        return this.buildFrontendOAuthErrorUrl(
          'zalo',
          'Chưa cấu hình ZALO_APP_ID / ZALO_APP_SECRET trên Render.',
        );
      }
      const params = new URLSearchParams({
        app_id: appId,
        redirect_uri: callbackUrl,
        state,
      });
      return `https://oauth.zaloapp.com/v4/permission?${params.toString()}`;
    }

    return this.buildFrontendOAuthErrorUrl(provider, 'Nhà cung cấp OAuth không được hỗ trợ.');
  }

  async handleOAuthCallback(
    rawProvider: string,
    code: string | undefined,
    state: string | undefined,
    apiOrigin: string,
    meta: RequestMeta,
  ): Promise<{ redirectUrl: string; refreshToken?: string }> {
    const provider = rawProvider.toLowerCase();
    if (!code || !state) {
      return {
        redirectUrl: this.buildFrontendOAuthErrorUrl(provider, 'Người dùng đã hủy hoặc thiếu mã xác thực OAuth.'),
      };
    }

    const storedProvider = await this.redis.get(`auth:oauth:state:${state}`);
    if (storedProvider !== provider) {
      return {
        redirectUrl: this.buildFrontendOAuthErrorUrl(provider, 'Phiên xác thực OAuth (state) không hợp lệ hoặc đã hết hạn.'),
      };
    }

    const callbackUrl = `${apiOrigin.replace(/\/+$/, '')}/api/v1/auth/oauth/${provider}/callback`;

    try {
      let profile: {
        providerEnum: PrismaOAuthProvider;
        providerAccountId: string;
        email: string;
        fullName: string;
        avatarUrl: string | null;
      };

      if (provider === 'google') {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID || '',
            client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
            redirect_uri: callbackUrl,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) throw new Error('Google token exchange failed');
        const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const gUser = (await userRes.json()) as {
          sub?: string;
          email?: string;
          name?: string;
          picture?: string;
        };
        if (!gUser.sub || !gUser.email) throw new Error('Google userinfo missing email');
        profile = {
          providerEnum: PrismaOAuthProvider.GOOGLE,
          providerAccountId: gUser.sub,
          email: gUser.email.toLowerCase(),
          fullName: gUser.name || gUser.email.split('@')[0],
          avatarUrl: gUser.picture || null,
        };
      } else if (provider === 'facebook') {
        const tokenParams = new URLSearchParams({
          client_id: process.env.FACEBOOK_APP_ID || '',
          client_secret: process.env.FACEBOOK_APP_SECRET || '',
          redirect_uri: callbackUrl,
          code,
        });
        const tokenRes = await fetch(
          `https://graph.facebook.com/v20.0/oauth/access_token?${tokenParams.toString()}`,
        );
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) throw new Error('Facebook token exchange failed');
        const fbRes = await fetch(
          `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(tokenData.access_token)}`,
        );
        const fbUser = (await fbRes.json()) as {
          id?: string;
          name?: string;
          email?: string;
          picture?: { data?: { url?: string } };
        };
        if (!fbUser.id) throw new Error('Facebook profile missing id');
        profile = {
          providerEnum: PrismaOAuthProvider.FACEBOOK,
          providerAccountId: fbUser.id,
          email: (fbUser.email || `fb_${fbUser.id}@facebook.local`).toLowerCase(),
          fullName: fbUser.name || `Thành viên Facebook ${fbUser.id.slice(-4)}`,
          avatarUrl: fbUser.picture?.data?.url || null,
        };
      } else if (provider === 'zalo') {
        const tokenRes = await fetch('https://oauth.zaloapp.com/v4/access_token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            secret_key: process.env.ZALO_APP_SECRET || '',
          },
          body: new URLSearchParams({
            code,
            app_id: process.env.ZALO_APP_ID || '',
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) throw new Error('Zalo token exchange failed');
        const zaloRes = await fetch('https://graph.zalo.me/v2.0/me?fields=id,name,picture', {
          headers: { access_token: tokenData.access_token },
        });
        const zUser = (await zaloRes.json()) as {
          id?: string;
          name?: string;
          picture?: { data?: { url?: string } };
        };
        if (!zUser.id) throw new Error('Zalo profile missing id');
        profile = {
          providerEnum: PrismaOAuthProvider.ZALO,
          providerAccountId: zUser.id,
          email: `zalo_${zUser.id}@zalo.local`,
          fullName: zUser.name || `Thành viên Zalo ${zUser.id.slice(-4)}`,
          avatarUrl: zUser.picture?.data?.url || null,
        };
      } else {
        throw new Error('Unsupported OAuth provider');
      }

      // Link or upsert user + cnbds_oauth_accounts
      const existingLink = await this.prisma.oAuthAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: profile.providerEnum,
            providerAccountId: profile.providerAccountId,
          },
        },
        include: { user: true },
      });

      let user = existingLink?.user ?? (await this.prisma.user.findUnique({ where: { email: profile.email } }));
      if (!user) {
        const randomPass = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
        user = await this.prisma.user.create({
          data: {
            email: profile.email,
            passwordHash: randomPass,
            fullName: profile.fullName,
            avatarUrl: profile.avatarUrl,
            authProvider: profile.providerEnum,
            emailVerified: true,
            role: PrismaUserRole.MEMBER,
            provinceScope: ['92'],
            lastLoginAt: new Date(),
          },
        });
      } else {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            avatarUrl: profile.avatarUrl || user.avatarUrl,
            emailVerified: true,
            lastLoginAt: new Date(),
          },
        });
      }

      await this.prisma.oAuthAccount.upsert({
        where: {
          provider_providerAccountId: {
            provider: profile.providerEnum,
            providerAccountId: profile.providerAccountId,
          },
        },
        update: {
          email: profile.email,
          displayName: profile.fullName,
          avatarUrl: profile.avatarUrl,
        },
        create: {
          userId: user.id,
          provider: profile.providerEnum,
          providerAccountId: profile.providerAccountId,
          email: profile.email,
          displayName: profile.fullName,
          avatarUrl: profile.avatarUrl,
        },
      });

      const tokens = await this.issueTokens(this.toAuthUser(user));
      await this.activityLogs.record({
        userId: user.id,
        userEmail: user.email,
        userFullName: user.fullName,
        userRole: user.role,
        action: `OAUTH_LOGIN_${profile.providerEnum}`,
        module: 'AUTH',
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: ActivityStatus.SUCCESS,
      });

      const appBase = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const userB64 = Buffer.from(JSON.stringify(this.serializeUserProfile(user)), 'utf8').toString('base64url');
      return {
        redirectUrl: `${appBase}/auth/callback?accessToken=${encodeURIComponent(tokens.accessToken)}&user=${encodeURIComponent(userB64)}`,
        refreshToken: tokens.refreshToken,
      };
    } catch (err) {
      this.logger.warn(`OAuth ${provider} callback error: ${String(err)}`);
      return {
        redirectUrl: this.buildFrontendOAuthErrorUrl(
          provider,
          'Xác thực OAuth không thành công. Vui lòng thử lại hoặc đăng nhập bằng Gmail.',
        ),
      };
    }
  }

  private buildFrontendOAuthErrorUrl(provider: string, message: string): string {
    const appBase = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const qs = new URLSearchParams({ provider, oauthError: message });
    return `${appBase}/auth/login?${qs.toString()}`;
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

      const tokens = await this.issueTokens(this.toAuthUser(user));
      return { user: this.serializeUserProfile(user), ...tokens };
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
