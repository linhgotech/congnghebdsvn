import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthLockoutService } from './auth-lockout.service';
import { CaptchaService } from './captcha.service';
import { MailService } from './mail.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Global()
@Module({
  imports: [
    JwtModule.register({
      secret:
        process.env.JWT_ACCESS_SECRET ||
        'propflow-dev-access-secret-key-min-32-chars-change-prod',
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthLockoutService,
    CaptchaService,
    MailService,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [
    AuthService,
    AuthLockoutService,
    CaptchaService,
    MailService,
    JwtModule,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class AuthModule {}
