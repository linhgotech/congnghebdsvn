import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  ForgotPasswordInput,
  ForgotPasswordSchema,
  LoginInput,
  LoginSchema,
  RefreshTokenSchema,
  RegisterGmailInput,
  RegisterGmailSchema,
  ResetPasswordOtpInput,
  ResetPasswordOtpSchema,
} from '@propflow/shared';
import { RawResponse } from '../common/interceptors/response-envelope.interceptor';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import { CaptchaService } from './captcha.service';
import { CurrentUser, Public } from './decorators/roles.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AuthUser } from './auth.types';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

const REFRESH_COOKIE_NAME = 'pf_refresh_token';

@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly captchaService: CaptchaService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  private extractMeta(req: Request) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    return { ip, userAgent };
  }

  private getApiOrigin(req: Request): string {
    if (process.env.API_BASE_URL) return process.env.API_BASE_URL;
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = req.headers.host || 'localhost:4000';
    return `${proto}://${host}`;
  }

  @Public()
  @Get('captcha')
  getCaptcha() {
    return this.captchaService.generateChallenge();
  }

  @Public()
  @Get('oauth/providers')
  getOAuthProviders() {
    return this.authService.getOAuthProvidersStatus();
  }

  @Public()
  @RawResponse()
  @Get('oauth/:provider')
  async startOAuth(
    @Param('provider') provider: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const url = await this.authService.buildOAuthAuthorizationUrl(
      provider,
      this.getApiOrigin(req),
    );
    return res.redirect(302, url);
  }

  @Public()
  @RawResponse()
  @Get('oauth/:provider/callback')
  async oauthCallback(
    @Param('provider') provider: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const result = await this.authService.handleOAuthCallback(
      provider,
      code,
      state,
      this.getApiOrigin(req),
      this.extractMeta(req),
    );
    if (result.refreshToken) {
      this.setRefreshCookie(res, result.refreshToken);
    }
    return res.redirect(302, result.redirectUrl);
  }

  @Public()
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(RegisterGmailSchema)) body: RegisterGmailInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.registerWithGmail(body, this.extractMeta(req));
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) body: ForgotPasswordInput,
    @Req() req: Request,
  ) {
    return this.authService.requestForgotPasswordOtp(body, this.extractMeta(req));
  }

  @Public()
  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordOtpSchema)) body: ResetPasswordOtpInput,
    @Req() req: Request,
  ) {
    return this.authService.resetPasswordWithOtp(body, this.extractMeta(req));
  }

  @Public()
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Body(new ZodValidationPipe(RefreshTokenSchema)) body: { refreshToken?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await this.authService.refresh(cookieToken || body.refreshToken);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    const meta = this.extractMeta(req);
    await this.activityLogs.record({
      action: 'LOGOUT',
      module: 'AUTH',
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });
    return { loggedOut: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return user;
  }

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }
}
