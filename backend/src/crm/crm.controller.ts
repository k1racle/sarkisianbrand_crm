import { CompanyScope, CompanyScopeGuard } from '../common/guards/company-scope.guard';
import { Body, Controller, Delete, Get, Header, Param, ParseEnumPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalIntPipe } from '../common/pipes/optional-int.pipe';
import { ApiTags } from '@nestjs/swagger';
import { TaskStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { internalWorkspaceRoles } from '../auth/workspace-role-catalog';
import { CrmService } from './crm.service';
import { CrmReadService } from './crm-read.service';
import { CrmTaskWriteService } from './task-write.service';
import { CrmLeadWriteService } from './lead-write.service';
import { CrmRemindersService } from './reminders.service';
import { CrmTaskPipelinesService, CreateTaskPipelineDto, ReorderTaskPipelinesDto, UpdateTaskPipelineDto } from './task-pipelines.service';
import { AddTaskParticipantDto, MoveTaskDto, TaskPeopleQueryDto } from './dto/crm.dto';
import { CreateChecklistItemDto, CreateTaskMemoDto, RespondTaskMemoDto, UpdateChecklistItemDto } from './dto/task-workflows.dto';
import { CreateInteractionDto, CreateLeadDto, CreatePipelineDto, CreatePipelineStageDto, CreateTaskCommentDto, CreateTaskDto, CreateTaskFromTemplateDto, CreateTaskTemplateDto, ReorderPipelineStagesDto, UpdateLeadDto, UpdatePipelineDto, UpdatePipelineStageDto, UpdateTaskDto, UpdateTaskTemplateDto } from './dto/crm.dto';

const crmSalesRoles = ['ADMIN', 'MANAGER_B2B', 'MANAGER_SALES', 'SUPERVISOR', 'EXECUTIVE'];

@ApiTags('crm')
@Controller('crm')
@UseGuards(JwtAuthGuard, RolesGuard, CompanyScopeGuard)
@Roles(...internalWorkspaceRoles)
export class CrmController {
  @Get('task-pipelines') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') listTaskPipelines(@Req() req: any) { return this.taskPipelines.list(req.user.sub); }
  @Post('task-pipelines') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') createTaskPipeline(@Req() req: any, @Body() dto: CreateTaskPipelineDto) { return this.taskPipelines.save(req.user.sub, dto); }
  @Post('task-pipelines/reorder') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') reorderTaskPipelines(@Req() req: any, @Body() dto: ReorderTaskPipelinesDto) { return this.taskPipelines.reorder(req.user.sub, dto); }
  @Patch('task-pipelines/:id') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') updateTaskPipeline(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateTaskPipelineDto) { return this.taskPipelines.save(req.user.sub, dto, id); }
  constructor(private readonly crm: CrmService, private readonly reads: CrmReadService, private readonly tasksWrite: CrmTaskWriteService, private readonly leadsWrite: CrmLeadWriteService, private readonly reminderService: CrmRemindersService, private readonly taskPipelines: CrmTaskPipelinesService) {}

  @Get('dashboard') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') dashboard(@Req() req: any) { return this.reads.dashboard(req.user.sub); }
  @Get('team') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') team(@Req() req: any) { return this.reads.team(req.user.sub); }
  @Get('task-people') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') taskPeople(@Req() req: any, @Query() query: TaskPeopleQueryDto) { return this.tasksWrite.people(req.user.sub, query.q, query.taskId); }
  @Post('tasks/:id/participants') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') addTaskParticipant(@Param('id') id: string, @Body() dto: AddTaskParticipantDto, @Req() req: any) { return this.tasksWrite.addParticipant(req.user.sub, id, dto.userId); }
  @Delete('tasks/:id/participants/:userId') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') removeTaskParticipant(@Param('id') id: string, @Param('userId') userId: string, @Req() req: any) { return this.tasksWrite.removeParticipant(req.user.sub, id, userId); }
  @Get('customers') @Header('Cache-Control', 'private, no-store') @Permissions('customers.read') customers(@Req() req: any) { return this.reads.customers(req.user.sub); }
  @Get('pipeline') @Header('Cache-Control', 'private, no-store') @Roles(...crmSalesRoles) @Permissions('crm.read') pipeline(@Req() req: any, @Query('pipelineId') pipelineId?: string) { return this.reads.pipeline(req.user.sub, pipelineId); }
  @Get('pipelines') @Header('Cache-Control', 'private, no-store') @Roles(...crmSalesRoles) @Permissions('crm.read') pipelines(@Req() req: any) { return this.reads.pipelines(req.user.sub); }
  @Post('pipelines') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') createPipeline(@Body() dto: CreatePipelineDto) { return this.crm.createPipeline(dto); }
  @Patch('pipelines/:id') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') updatePipeline(@Param('id') id: string, @Body() dto: UpdatePipelineDto) { return this.crm.updatePipeline(id, dto); }
  @Delete('pipelines/:id') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') archivePipeline(@Param('id') id: string) { return this.crm.archivePipeline(id); }
  @Post('pipelines/:id/stages') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') createStage(@Param('id') id: string, @Body() dto: CreatePipelineStageDto) { return this.crm.createPipelineStage(id, dto); }
  @Patch('pipeline-stages/:id') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') updateStage(@Param('id') id: string, @Body() dto: UpdatePipelineStageDto) { return this.crm.updatePipelineStage(id, dto); }
  @Delete('pipeline-stages/:id') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') deleteStage(@Param('id') id: string) { return this.crm.deletePipelineStage(id); }
  @Post('pipelines/:id/stages/reorder') @Roles(...crmSalesRoles) @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') reorderStages(@Param('id') id: string, @Body() dto: ReorderPipelineStagesDto) { return this.crm.reorderPipelineStages(id, dto); }
  @Get('leads') @Header('Cache-Control', 'private, no-store') @Roles(...crmSalesRoles) @Permissions('crm.read') leads(@Req() req: any, @Query('search') search?: string, @Query('limit', new OptionalIntPipe()) limit?: number) { return this.reads.leads(req.user.sub, search, limit); }
  @Get('leads/:id') @Header('Cache-Control', 'private, no-store') @Roles(...crmSalesRoles) @Permissions('crm.read') lead(@Param('id') id: string, @Req() req: any) { return this.reads.lead(req.user.sub, id); }
  @Post('leads') @Roles(...crmSalesRoles) @Permissions('crm.write') createLead(@Body() dto: CreateLeadDto, @Req() request: any) { return this.leadsWrite.create(request.user.sub, dto); }
  @Patch('leads/:id') @Roles(...crmSalesRoles) @Permissions('crm.write') updateLead(@Param('id') id: string, @Body() dto: UpdateLeadDto, @Req() request: any) { return this.leadsWrite.update(request.user.sub, id, dto); }
  @Post('leads/:id/interactions') @Roles(...crmSalesRoles) @Permissions('crm.write') interaction(@Param('id') id: string, @Body() dto: CreateInteractionDto, @Req() request: any) { return this.leadsWrite.interaction(request.user.sub, id, dto); }

  @Get('tasks') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') tasks(@Req() req: any, @Query('status', new ParseEnumPipe(TaskStatus, { optional: true })) status?: TaskStatus, @Query('assignedToId') assignedToId?: string, @Query('pipelineId') pipelineId?: string, @Query('search') search?: string, @Query('limit', new OptionalIntPipe()) limit?: number) { return this.reads.tasks(req.user.sub, status, assignedToId, pipelineId, search, limit); }
  @Get('tasks/:id') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') task(@Param('id') id: string, @Req() req: any) { return this.reads.task(req.user.sub, id); }
  @Post('tasks/memo') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') createMemo(@Body() dto: CreateTaskMemoDto, @Req() request: any) { return this.tasksWrite.createMemo(request.user.sub, dto); }
  @Post('tasks/:id/memo/respond') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') respondMemo(@Param('id') id: string, @Body() dto: RespondTaskMemoDto, @Req() request: any) { return this.tasksWrite.respondMemo(request.user.sub, id, dto); }
  @Post('tasks/:id/checklist') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') createChecklistItem(@Param('id') id: string, @Body() dto: CreateChecklistItemDto, @Req() request: any) { return this.tasksWrite.createChecklistItem(request.user.sub, id, dto); }
  @Patch('tasks/:id/checklist/:itemId') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') updateChecklistItem(@Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: UpdateChecklistItemDto, @Req() request: any) { return this.tasksWrite.updateChecklistItem(request.user.sub, id, itemId, dto); }
  @Delete('tasks/:id/checklist/:itemId') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') deleteChecklistItem(@Param('id') id: string, @Param('itemId') itemId: string, @Req() request: any) { return this.tasksWrite.deleteChecklistItem(request.user.sub, id, itemId); }
  @Post('tasks') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') createTask(@Body() dto: CreateTaskDto, @Req() request: any) { return this.tasksWrite.create(request.user.sub, dto); }
  @Patch('tasks/:id') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') updateTask(@Param('id') id: string, @Body() dto: UpdateTaskDto, @Req() request:any) { return this.tasksWrite.update(request.user.sub, id, dto); }
  @Delete('tasks/:id') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') archiveTask(@Param('id') id: string, @Req() request:any) { return this.tasksWrite.archive(request.user.sub, id); }
  @Post('tasks/:id/move') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') moveTask(@Param('id') id: string, @Body() dto: MoveTaskDto, @Req() request:any) { return this.tasksWrite.move(request.user.sub, id, dto.status, dto.beforeId); }
  @Get('tasks/:id/history') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') taskHistory(@Param('id') id:string,@Req() req:any,@Query('before') before?:string){return this.reads.history(req.user.sub,'task',id,before);}
  @Get('leads/:id/history') @Header('Cache-Control', 'private, no-store') @Roles(...crmSalesRoles) @Permissions('crm.read') leadHistory(@Param('id') id:string,@Req() req:any,@Query('before') before?:string){return this.reads.history(req.user.sub,'lead',id,before);}
  @Get('tasks/:id/comments') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') taskComments(@Param('id') id: string, @Req() req:any, @Query('before') before?: string) { return this.reads.comments(req.user.sub, id, before); }
  @Post('tasks/:id/comments') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') taskComment(@Param('id') id: string, @Body() dto: CreateTaskCommentDto, @Req() request: any) { return this.tasksWrite.comment(request.user.sub, id, dto); }
  @Get('task-templates') @Permissions('crm.read') @CompanyScope('crm.read') taskTemplates() { return this.crm.taskTemplates(); }
  @Post('task-templates') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') createTaskTemplate(@Body() dto: CreateTaskTemplateDto, @Req() request: any) { return this.crm.createTaskTemplate(dto, request.user.sub); }
  @Patch('task-templates/:id') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') updateTaskTemplate(@Param('id') id: string, @Body() dto: UpdateTaskTemplateDto) { return this.crm.updateTaskTemplate(id, dto); }
  @Delete('task-templates/:id') @Permissions('crm.write') @CompanyScope('crm.read', 'crm.write') archiveTaskTemplate(@Param('id') id: string) { return this.crm.archiveTaskTemplate(id); }
  @Post('task-templates/:id/create-task') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') taskFromTemplate(@Param('id') id: string, @Body() dto: CreateTaskFromTemplateDto, @Req() request: any) { return this.tasksWrite.fromTemplate(request.user.sub, id, dto); }
  @Get('reminders') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') reminders(@Req() request: any) { return this.reminderService.list(request.user.sub); }
  @Post('reminders/:id/dismiss') @Header('Cache-Control', 'private, no-store') @Permissions('crm.write') dismissReminder(@Param('id') id: string, @Req() request: any) { return this.reminderService.dismiss(request.user.sub, id); }

}
