import { Body, Controller, Get, Header, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AutomationService } from './automation.service';

class UpdateAutomationRuleDto { @IsBoolean() isEnabled!: boolean; }

@Controller('crm/automation-rules')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Permissions('system.manage')
export class AutomationController {
  constructor(private readonly automation: AutomationService) {}
  @Get() @Header('Cache-Control', 'private, no-store') list() { return this.automation.list(); }
  @Patch(':key') update(@Param('key') key: string, @Body() dto: UpdateAutomationRuleDto, @Req() request: any) { return this.automation.setEnabled(key, dto.isEnabled, request.user.sub); }
}
