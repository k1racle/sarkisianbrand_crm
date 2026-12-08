import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { GiftCardIdDto, IssueGiftCardDto, ListGiftCardsDto, SaveGiftCardProductDto, UpdateGiftCardDto } from './gift-cards.dto';
import { GiftCardsService } from './gift-cards.service';

@ApiTags('gift-cards') @ApiBearerAuth()
@Controller('gift-cards/product') @UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'CONTENT_MANAGER', 'MANAGER_SALES', 'SUPERVISOR', 'EXECUTIVE')
export class GiftCardProductController {
  constructor(private readonly cards: GiftCardsService) {}
  @Get() @Permissions('gift_card_product.read') get() { return this.cards.getProduct(); }
  @Put() @Permissions('gift_card_product.read', 'gift_card_product.write') save(@Body() dto: SaveGiftCardProductDto, @Req() req: any) { return this.cards.saveProduct(dto, req.user.sub); }
}

@ApiTags('gift-cards') @ApiBearerAuth()
@Controller('gift-cards') @UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'MANAGER_SALES', 'SUPERVISOR', 'EXECUTIVE')
export class GiftCardsController {
  constructor(private readonly cards: GiftCardsService) {}
  @Get() @Permissions('gift_cards.read') list(@Query() query: ListGiftCardsDto) { return this.cards.list(query); }
  @Post('generate') @Permissions('gift_cards.read', 'gift_cards.write') generate() { return this.cards.generate(); }
  @Post() @Permissions('gift_cards.read', 'gift_cards.write') issue(@Body() dto: IssueGiftCardDto, @Req() req: any) { return this.cards.issue(dto, req.user.sub); }
  @Patch(':id') @Permissions('gift_cards.read', 'gift_cards.write') update(@Param() params: GiftCardIdDto, @Body() dto: UpdateGiftCardDto, @Req() req: any) { return this.cards.update(params.id, dto, req.user.sub); }
  @Post(':id/reveal') @Permissions('gift_cards.read', 'gift_cards.write') reveal(@Param() params: GiftCardIdDto, @Req() req: any) { return this.cards.reveal(params.id, req.user.sub); }
}
