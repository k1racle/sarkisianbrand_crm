import { Module } from '@nestjs/common';
import { CrmController } from './crm.controller';
import { CrmService } from './crm.service';
import { AuthModule } from '../auth/auth.module';
import { RolesGuard } from '../common/guards/roles.guard';
import { PlatformChatModule } from '../platform-chat/platform-chat.module';
import { CrmReminderScheduler } from './crm-reminder.scheduler';
import { CrmDriveController } from './drive.controller';
import { CrmDriveService } from './drive.service';
import { CrmContentController } from './content.controller';
import { CrmContentService } from './content.service';
import { CrmReadService } from './crm-read.service';
import { CrmReadAccess } from './read-access';
import { CrmTaskWriteService } from './task-write.service';
import { CrmLeadWriteService } from './lead-write.service';
import { CrmRemindersService } from './reminders.service';
import { CrmTaskPipelinesService } from './task-pipelines.service';
import { NasWebdavService } from './nas-webdav.service';
import { NasSmbService } from './nas-smb.service';
import { SystemSettingsModule } from '../system-settings/system-settings.module';
import { CrmMaterialsController } from './materials.controller';
import { CrmMaterialsService } from './materials.service';

@Module({ imports: [AuthModule, PlatformChatModule, SystemSettingsModule], controllers: [CrmController, CrmDriveController, CrmContentController, CrmMaterialsController], providers: [CrmTaskPipelinesService, CrmService, CrmReadService, CrmReadAccess, CrmTaskWriteService, CrmLeadWriteService, CrmDriveService, CrmContentService, CrmMaterialsService, CrmRemindersService, CrmReminderScheduler, NasWebdavService, NasSmbService, RolesGuard] })
export class CrmModule {}
