import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import {
  AUTH_LOCKOUT_SECONDS,
  AUTH_MAX_FAILED_ATTEMPTS,
} from '@propflow/shared';
import { RedisService } from '../redis/redis.service';
import { CaptchaService } from './captcha.service';

interface LockoutState {
  failedAttempts: number;
  lockedUntilMs: number;
  captchaRequired: boolean;
}

const STATE_TTL_SECONDS = 30 * 60;

@Injectable()
export class AuthLockoutService {
  constructor(
    private readonly redis: RedisService,
    private readonly captchaService: CaptchaService,
  ) {}

  private buildKey(scope: 'login' | 'forgot-password', ip: string, identifier: string): string {
    return `auth:guard:${scope}:${ip}:${identifier.toLowerCase().trim()}`;
  }

  async getState(
    scope: 'login' | 'forgot-password',
    ip: string,
    identifier: string,
  ): Promise<LockoutState> {
    const raw = await this.redis.get(this.buildKey(scope, ip, identifier));
    if (!raw) {
      return { failedAttempts: 0, lockedUntilMs: 0, captchaRequired: false };
    }
    try {
      return JSON.parse(raw) as LockoutState;
    } catch {
      return { failedAttempts: 0, lockedUntilMs: 0, captchaRequired: false };
    }
  }

  async assertAllowedBeforeAttempt(
    scope: 'login' | 'forgot-password',
    ip: string,
    identifier: string,
    captchaToken?: string,
    captchaAnswer?: string,
  ): Promise<void> {
    const state = await this.getState(scope, ip, identifier);
    const now = Date.now();

    if (state.lockedUntilMs > now) {
      const lockoutSecondsRemaining = Math.ceil((state.lockedUntilMs - now) / 1000);
      throw new HttpException(
        {
          code: 'AUTH_TEMPORARILY_LOCKED',
          message: `Bạn đã nhập sai quá ${AUTH_MAX_FAILED_ATTEMPTS} lần. Tài khoản tạm khóa ${lockoutSecondsRemaining} giây và yêu cầu xác thực CAPTCHA.`,
          details: {
            failedAttempts: state.failedAttempts,
            lockoutSecondsRemaining,
            captchaRequired: true,
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (state.captchaRequired) {
      const valid = await this.captchaService.verifyChallenge(captchaToken, captchaAnswer);
      if (!valid) {
        throw new BadRequestException({
          code: 'CAPTCHA_REQUIRED',
          message: 'Vui lòng nhập chính xác mã xác thực CAPTCHA trước khi tiếp tục.',
          details: {
            failedAttempts: state.failedAttempts,
            lockoutSecondsRemaining: 0,
            captchaRequired: true,
          },
        });
      }
    }
  }

  async recordFailure(
    scope: 'login' | 'forgot-password',
    ip: string,
    identifier: string,
  ): Promise<{
    failedAttempts: number;
    lockoutSecondsRemaining: number;
    captchaRequired: boolean;
  }> {
    const state = await this.getState(scope, ip, identifier);
    const nextFailed = state.failedAttempts + 1;
    const triggeredLock = nextFailed >= AUTH_MAX_FAILED_ATTEMPTS;
    const lockedUntilMs = triggeredLock ? Date.now() + AUTH_LOCKOUT_SECONDS * 1000 : 0;

    const nextState: LockoutState = {
      failedAttempts: nextFailed,
      lockedUntilMs,
      captchaRequired: triggeredLock || state.captchaRequired,
    };

    await this.redis.set(
      this.buildKey(scope, ip, identifier),
      JSON.stringify(nextState),
      STATE_TTL_SECONDS,
    );

    return {
      failedAttempts: nextFailed,
      lockoutSecondsRemaining: triggeredLock ? AUTH_LOCKOUT_SECONDS : 0,
      captchaRequired: nextState.captchaRequired,
    };
  }

  async clearFailures(
    scope: 'login' | 'forgot-password',
    ip: string,
    identifier: string,
  ): Promise<void> {
    await this.redis.set(
      this.buildKey(scope, ip, identifier),
      JSON.stringify({ failedAttempts: 0, lockedUntilMs: 0, captchaRequired: false }),
      60,
    );
  }
}
