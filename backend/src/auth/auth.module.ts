import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { PasswordResetRequestController } from './password-reset-request.controller';
import { CrmReadAccess } from '../crm/read-access';
import { CompanyScopeGuard } from '../common/guards/company-scope.guard';
import { TwoFactorService } from './two-factor.service';

@Module({ imports: [JwtModule.register({}), NotificationsModule], controllers: [AuthController, PasswordResetRequestController], providers: [AuthService, TwoFactorService, JwtAuthGuard, OptionalJwtAuthGuard, CrmReadAccess, CompanyScopeGuard], exports: [AuthService, JwtModule, JwtAuthGuard, OptionalJwtAuthGuard, CrmReadAccess, CompanyScopeGuard] })
export class AuthModule {}
