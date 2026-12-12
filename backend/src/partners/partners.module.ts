import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RolesGuard } from '../common/guards/roles.guard';
import { PartnerAdminController, PartnerDocumentAdminController, PartnerGiftsAdminController, PartnerLegalAdminController, PartnerLinkController, PartnerParticipantWorkspaceController, PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';
import { PartnerDocumentsService } from './partner-documents.service';
import { PartnerGiftsService } from './partner-gifts.service';
import { PartnerWorkspaceService } from './partner-workspace.service';
import { OneCSyncModule } from '../1c-sync/1c-sync.module';
import { NotificationsModule } from '../notifications/notifications.module';
@Module({imports:[AuthModule,OneCSyncModule,NotificationsModule],controllers:[PartnerLinkController,PartnersController,PartnerDocumentAdminController,PartnerLegalAdminController,PartnerGiftsAdminController,PartnerParticipantWorkspaceController,PartnerAdminController],providers:[PartnersService,PartnerDocumentsService,PartnerGiftsService,PartnerWorkspaceService,RolesGuard]})
export class PartnersModule{}
