import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { internalWorkspaceRoles } from '../auth/workspace-role-catalog';
import { CrmMaterialsService } from './materials.service';
import { MaterialLinkDto, MaterialProjectDto, MaterialProjectUpdateDto } from './dto/material.dto';

@Controller('crm/materials')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...internalWorkspaceRoles)
export class CrmMaterialsController {
  constructor(private readonly materials: CrmMaterialsService) {}
  @Get() @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') list(@Req() req: any) { return this.materials.list(req.user.sub); }
  @Get(':id') @Header('Cache-Control', 'private, no-store') @Permissions('crm.read') detail(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) { return this.materials.detailFor(req.user.sub, id); }
  @Post() @Permissions('crm.write') create(@Body() dto: MaterialProjectDto, @Req() req: any) { return this.materials.create(req.user.sub, dto); }
  @Patch(':id') @Permissions('crm.write') update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MaterialProjectUpdateDto, @Req() req: any) { return this.materials.update(req.user.sub, id, dto); }
  @Delete(':id') @Permissions('crm.write') remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) { return this.materials.remove(req.user.sub, id); }
  @Post(':id/links') @Permissions('crm.write') addLink(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MaterialLinkDto, @Req() req: any) { return this.materials.addLink(req.user.sub, id, dto); }
  @Patch(':id/links/:linkId') @Permissions('crm.write') updateLink(@Param('id', ParseUUIDPipe) id: string, @Param('linkId', ParseUUIDPipe) linkId: string, @Body() dto: MaterialLinkDto, @Req() req: any) { return this.materials.updateLink(req.user.sub, id, linkId, dto); }
  @Delete(':id/links/:linkId') @Permissions('crm.write') removeLink(@Param('id', ParseUUIDPipe) id: string, @Param('linkId', ParseUUIDPipe) linkId: string, @Req() req: any) { return this.materials.removeLink(req.user.sub, id, linkId); }
}
