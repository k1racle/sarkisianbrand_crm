import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage, memoryStorage } from 'multer';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { resolve } from 'path';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PartnersService } from './partners.service';
import { PartnerInviteDto, PartnerJoinDto, PartnerParticipantDto, PartnerPayoutDecisionDto, PartnerPayoutRequestDto, PartnerSettingsDto, PartnerTrackDto, PartnerVerificationDto } from './partners.dto';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { PartnerDocumentsService } from './partner-documents.service';
import { PartnerAdminGenerateDto, PartnerDocumentSettingsDto, PartnerDocumentTemplateDto, PartnerGenerateDocumentsDto, PartnerLegalEntityDto, PartnerLegalProfileDto, PartnerDocumentSignRequestDto, PartnerDocumentVerifyDto } from './partner-documents.dto';
import { PartnerGiftsService } from './partner-gifts.service';
import { PartnerWorkspaceService } from './partner-workspace.service';
import { PartnerCardTaskDto, PartnerChannelVerificationDto, PartnerClosingDocumentDto, PartnerCommentDto, PartnerCommonTaskDto, PartnerContentCreateDto, PartnerContentSubmitDto, PartnerContentUpdateDto, PartnerDocumentReviewDto, PartnerManualCreateDto, PartnerMemoCreateDto, PartnerPasswordDto, PartnerSelfProfileDto, PartnerWorkspaceProfileDto } from './partner-workspace.dto';

const partnerWriteRoles = ['ADMIN', 'SUPERVISOR'];
const partnerVideoStorage = diskStorage({
  destination: (_req, _file, callback) => { const root = resolve(process.env.CRM_DRIVE_STORAGE_DIR || 'private-crm-files', 'partner-attachments'); mkdirSync(root, { recursive: true, mode: 0o700 }); callback(null, root); },
  filename: (_req, _file, callback) => callback(null, randomUUID()),
});

@Controller('partners/link')
@UseGuards(ThrottlerGuard)
export class PartnerLinkController {
 constructor(private readonly service:PartnersService){}
 @Get(':code') link(@Param('code') code:string){return this.service.link(code);}
 @Post(':code/visit') @Throttle({default:{limit:10,ttl:60000}}) track(@Param('code') code:string,@Body() dto:PartnerTrackDto){return this.service.track(code,dto);}
}
@Controller('partners')
@UseGuards(JwtAuthGuard)
export class PartnersController {
 constructor(private readonly service:PartnersService,private readonly docs:PartnerDocumentsService,private readonly workspaceService:PartnerWorkspaceService){}
 @Get('me/profile') selfProfile(@Req() req:any){return this.workspaceService.selfProfile(req.user.sub);}
 @Patch('me/profile') updateSelfProfile(@Req() req:any,@Body() dto:PartnerSelfProfileDto){return this.workspaceService.updateSelfProfile(req.user.sub,dto);}
 @Get('me/:kind') me(@Req() req:any,@Param('kind') kind:string){return this.service.me(req.user.sub,kind);}
 @Get('documents/:kind') documents(@Req() req:any,@Param('kind') kind:string){return this.docs.workspace(req.user.sub,kind);}
 @Patch('legal-profile') legalProfile(@Req() req:any,@Body() dto:PartnerLegalProfileDto){return this.docs.saveProfile(req.user.sub,dto);}
 @Post('documents/:kind/generate') generate(@Req() req:any,@Param('kind') kind:string,@Body() dto:PartnerGenerateDocumentsDto){return this.docs.generate(req.user.sub,kind,dto);}
 @Post('documents/:id/sign') signDocument(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerDocumentSignRequestDto){return this.docs.requestSigning(req.user.sub,id,dto.requestKey);}
 @Post('documents/:id/verify') verifyDocument(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerDocumentVerifyDto){return this.docs.verifySigning(req.user.sub,id,dto.code);}
 @Get('documents/download/:id') async download(@Req() req:any,@Param('id') id:string,@Res() res:Response){const doc=await this.docs.download(req.user.sub,id);res.setHeader('Content-Type','application/msword; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="${doc.fileName}"`);res.send('﻿'+doc.contentHtml);}
 @Get('attachments/:id/download') async attachment(@Req() req:any,@Param('id') id:string,@Res() res:Response){const file=await this.workspaceService.ownAttachmentContent(req.user.sub,id);res.setHeader('Content-Type',file.mime||'application/octet-stream');res.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");res.send(file.buffer);}
 @Post('join') join(@Req() req:any,@Body() dto:PartnerJoinDto){return this.service.join(req.user.sub,dto);}
 @Post('payouts') payout(@Req() req:any,@Body() dto:PartnerPayoutRequestDto){return this.service.requestPayout(req.user.sub,dto);}
 @Post('payouts/:id/cancel') cancel(@Req() req:any,@Param('id') id:string){return this.service.cancelPayout(req.user.sub,id);}
 @Post('content') createOwnContent(@Req() req:any,@Body() dto:PartnerContentCreateDto){return this.workspaceService.createOwnContent(req.user.sub,dto);}
 @Post('content/:id/video') @UseInterceptors(FileInterceptor('file',{storage:partnerVideoStorage,limits:{fileSize:200*1024*1024,files:1,fields:0}})) uploadVideo(@Req() req:any,@Param('id') id:string,@UploadedFile() file:any){return this.workspaceService.uploadOwnVideo(req.user.sub,id,file);}
 @Post('content/:id/comments') commentOwnContent(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerCommentDto){return this.workspaceService.commentOwnContent(req.user.sub,id,dto);}
 @Post('content/:id/submit') submitContent(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerContentSubmitDto){return this.workspaceService.submitContent(req.user.sub,id,dto);}
}

@Controller('partners/admin/legal-entities')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('ADMIN','SUPERVISOR','EXECUTIVE')
export class PartnerLegalAdminController {
 constructor(private readonly docs:PartnerDocumentsService){}
 @Get() @Permissions('partners.read') list(){return this.docs.adminEntities();}
 @Post() @Roles(...partnerWriteRoles) @Permissions('partners.write') create(@Body() dto:PartnerLegalEntityDto){return this.docs.saveEntity(dto);}
 @Patch(':id') @Roles(...partnerWriteRoles) @Permissions('partners.write') update(@Param('id') id:string,@Body() dto:PartnerLegalEntityDto){return this.docs.saveEntity(dto,id);}
}

@Controller('partners/admin/documents')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('ADMIN','SUPERVISOR','EXECUTIVE')
export class PartnerDocumentAdminController {
 constructor(private readonly docs:PartnerDocumentsService){}
 @Get('workspace') @Permissions('partners.read') workspace(){return this.docs.adminWorkspace();}
 @Get('participants') @Permissions('partners.read') participants(@Query('search') search?:string){return this.docs.adminParticipants(search);}
 @Post('templates') @Roles(...partnerWriteRoles) @Permissions('partners.write') template(@Body() dto:PartnerDocumentTemplateDto){return this.docs.saveTemplate(dto);}
 @Post('templates/:id/activate') @Roles(...partnerWriteRoles) @Permissions('partners.write') activate(@Param('id') id:string){return this.docs.activateTemplate(id);}
 @Patch('settings') @Roles(...partnerWriteRoles) @Permissions('partners.write') settings(@Body() dto:PartnerDocumentSettingsDto){return this.docs.saveDocumentSettings(dto);}
 @Post('generate') @Roles(...partnerWriteRoles) @Permissions('partners.write') generate(@Body() dto:PartnerAdminGenerateDto){return this.docs.adminGenerate(dto);}
 @Get('download/:id') @Roles(...partnerWriteRoles) @Permissions('partners.write') async download(@Param('id') id:string,@Res() res:Response){const doc=await this.docs.adminDownload(id);res.setHeader('Content-Type','application/msword; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="${doc.fileName}"`);res.send('﻿'+doc.contentHtml);}
}

@Controller('partners/admin/gifts')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('ADMIN','SUPERVISOR','EXECUTIVE')
export class PartnerGiftsAdminController {
 constructor(private readonly gifts:PartnerGiftsService){}
 @Get() @Permissions('partners.read') workspace(){return this.gifts.workspace();}
}

@Controller('partners/admin/workspace')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('ADMIN','SUPERVISOR','MANAGER_SALES','EXECUTIVE')
export class PartnerParticipantWorkspaceController {
 constructor(private readonly workspace:PartnerWorkspaceService){}
 @Get('participants/:id') @Permissions('partners.read') detail(@Param('id') id:string){return this.workspace.detail(id);}
 @Patch('participants/:id') @Roles(...partnerWriteRoles) @Permissions('partners.write') profile(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerWorkspaceProfileDto){return this.workspace.updateProfile(req.user.sub,id,dto);}
 @Patch('participants/:id/channels/:channelId') @Roles(...partnerWriteRoles) @Permissions('partners.write') verifyChannel(@Req() req:any,@Param('id') id:string,@Param('channelId') channelId:string,@Body() dto:PartnerChannelVerificationDto){return this.workspace.verifyChannel(req.user.sub,id,channelId,dto);}
 @Patch('participants/:id/password') @Roles('ADMIN') @Permissions('partners.write') password(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerPasswordDto){return this.workspace.setPassword(req.user.sub,id,dto);}
 @Post('participants/:id/avatar') @Roles(...partnerWriteRoles) @Permissions('partners.write') @UseInterceptors(FileInterceptor('file',{storage:memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:0}})) avatar(@Req() req:any,@Param('id') id:string,@UploadedFile() file:any){return this.workspace.saveAvatar(req.user.sub,id,file);}
 @Delete('participants/:id/avatar') @Roles(...partnerWriteRoles) @Permissions('partners.write') removeAvatar(@Req() req:any,@Param('id') id:string){return this.workspace.removeAvatar(req.user.sub,id);}
 @Post('participants/:id/content') @Roles(...partnerWriteRoles) @Permissions('partners.write') content(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerContentCreateDto){return this.workspace.createContent(req.user.sub,id,dto);}
 @Patch('content/:id') @Roles(...partnerWriteRoles) @Permissions('partners.write') updateContent(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerContentUpdateDto){return this.workspace.updateContent(req.user.sub,id,dto);}
 @Post('participants/:id/comments') @Roles(...partnerWriteRoles) @Permissions('partners.write') comment(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerCommentDto){return this.workspace.comment(req.user.sub,id,dto);}
 @Post('common-tasks') @Roles(...partnerWriteRoles) @Permissions('partners.write') commonTask(@Req() req:any,@Body() dto:PartnerCommonTaskDto){return this.workspace.createCommonTask(req.user.sub,dto);}
 @Post('participants/:id/tasks') @Roles(...partnerWriteRoles) @Permissions('partners.write') task(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerCardTaskDto){return this.workspace.createTask(req.user.sub,id,dto);}
 @Post('participants/:id/memos') @Roles(...partnerWriteRoles) @Permissions('partners.write') memo(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerMemoCreateDto){return this.workspace.createMemo(req.user.sub,id,dto);}
 @Post('participants/:id/attachments/:category') @Roles(...partnerWriteRoles) @Permissions('partners.write') @UseInterceptors(FileInterceptor('file',{storage:memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:0}})) upload(@Req() req:any,@Param('id') id:string,@Param('category') category:string,@Query('requestId') requestId:string|undefined,@UploadedFile() file:any){return this.workspace.uploadAttachment(req.user.sub,id,category,requestId,file);}
 @Get('attachments/:id/download') @Permissions('partners.read') async attachment(@Param('id') id:string,@Res() res:Response){const file=await this.workspace.attachmentContent(id);res.setHeader('Content-Type',file.mime||'application/octet-stream');res.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");res.send(file.buffer);}
 @Post('documents/:id/review') @Roles(...partnerWriteRoles) @Permissions('partners.write') review(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerDocumentReviewDto){return this.workspace.reviewDocument(req.user.sub,id,dto);}
 @Post('participants/:id/closing-documents') @Roles(...partnerWriteRoles) @Permissions('partners.write') closing(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerClosingDocumentDto){return this.workspace.createClosingDocument(req.user.sub,id,dto);}
 @Get('memos/task/:taskId') @Permissions('partners.read') memoByTask(@Req() req:any,@Param('taskId') taskId:string){return this.workspace.memoByTask(req.user.sub,taskId);}
 @Post('memos/:id/sign') @Permissions('partners.read') sign(@Req() req:any,@Param('id') id:string){return this.workspace.signMemo(req.user.sub,id);}
 @Get('memos/:id/print') @Permissions('partners.read') async print(@Param('id') id:string,@Res() res:Response){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.send(await this.workspace.printMemo(id));}
}

@Controller('partners/admin')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('ADMIN','SUPERVISOR','MANAGER_SALES','EXECUTIVE')
export class PartnerAdminController {
 constructor(private readonly service:PartnersService){}
 @Post('bloggers/invite') @Roles(...partnerWriteRoles) @Permissions('partners.write') invite(@Req() req:any,@Body() dto:PartnerInviteDto){return this.service.invite(dto,req.user.sub);}
 @Post('bloggers/manual') @Roles(...partnerWriteRoles) @Permissions('partners.write') manual(@Req() req:any,@Body() dto:PartnerManualCreateDto){return this.service.createManualBlogger(dto,req.user.sub);}
 @Get(':kind/:section') @Permissions('partners.read') overview(@Param('kind') kind:string,@Param('section') section:string,@Query('search') search?:string,@Query('page') page?:string,@Query('collaborationType') collaborationType?:string){return this.service.overview(kind,section,search,page,collaborationType);}
 @Patch(':kind/settings') @Roles(...partnerWriteRoles) @Permissions('partners.write') settings(@Param('kind') kind:string,@Body() dto:PartnerSettingsDto){return this.service.updateSettings(kind,dto);}
 @Patch('participants/:id') @Roles(...partnerWriteRoles) @Permissions('partners.write') participant(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerParticipantDto){return this.service.participant(id,dto,req.user.sub);}
 @Patch('participants/:id/verification') @Roles('ADMIN') @Permissions('partners.payouts') verification(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerVerificationDto){return this.service.verify(id,dto,req.user.sub);}
 @Post('registrations/:id/verify') @Roles(...partnerWriteRoles) @Permissions('partners.write') registration(@Param('id') id:string,@Body() dto:PartnerVerificationDto,@Req() req:any){return this.service.verifyRegistration(id,dto.note,req.user.sub);}
 @Post('settle') @Roles(...partnerWriteRoles) @Permissions('partners.write') settle(@Req() req:any){return this.service.settle(req.user.sub);}
 @Patch('payouts/:id') @Roles('ADMIN') @Permissions('partners.payouts') decide(@Req() req:any,@Param('id') id:string,@Body() dto:PartnerPayoutDecisionDto){return this.service.decidePayout(id,dto,req.user.sub);}
}
