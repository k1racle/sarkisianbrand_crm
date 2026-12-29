import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUrl, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { COLLABORATION_TYPES, SOCIAL_PLATFORMS } from './partner-workspace.rules';

export class PartnerManualCreateDto {
  @IsString() @MinLength(2) @MaxLength(120) displayName!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) instagram?: string;
  @IsOptional() @IsString() @MaxLength(120) nickname?: string;
  @IsOptional() @IsString() @MaxLength(200) telegram?: string;
  @IsOptional() @IsIn(COLLABORATION_TYPES as unknown as string[]) collaborationType?: string | null;
  @IsOptional() @IsDateString() birthDate?: string | null;
  @IsOptional() @IsString() @MaxLength(500) shippingAddress?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class PartnerWorkspaceProfileDto {
  @IsString() @MinLength(1) @MaxLength(120) displayName!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) instagram?: string;
  @IsOptional() @IsString() @MaxLength(120) nickname?: string;
  @IsOptional() @IsString() @MaxLength(200) telegram?: string;
  @IsOptional() @IsIn(COLLABORATION_TYPES as unknown as string[]) collaborationType?: string | null;
  @IsOptional() @IsDateString() birthDate?: string | null;
  @IsOptional() @IsString() @MaxLength(500) shippingAddress?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class PartnerSelfChannelDto {
  @IsIn(SOCIAL_PLATFORMS as unknown as string[]) platform!: string;
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @MaxLength(500) url!: string;
}

export class PartnerSelfProfileDto {
  @IsString() @MinLength(1) @MaxLength(120) displayName!: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) shippingAddress?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => PartnerSelfChannelDto) channels?: PartnerSelfChannelDto[];
}

export class PartnerChannelVerificationDto {
  @IsBoolean() verified!: boolean;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class PartnerPasswordDto {
  @IsString() @MinLength(10) @MaxLength(72)
  @Matches(/[a-zа-я]/i, { message: 'Пароль должен содержать буквы' })
  @Matches(/\d/, { message: 'Пароль должен содержать цифры' })
  password!: string;
}

export class PartnerDocumentReviewDto {
  @IsIn(['APPROVED', 'REJECTED']) decision!: 'APPROVED' | 'REJECTED';
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class PartnerContentCreateDto {
  @IsString() @MinLength(2) @MaxLength(240) title!: string;
  @IsDateString() dueDate!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @IsIn(SOCIAL_PLATFORMS as unknown as string[], { each: true }) platforms?: string[];
}

export class PartnerContentUpdateDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(240) title?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsIn(['PENDING', 'SUBMITTED', 'PUBLISHED']) status?: string;
  @IsOptional() @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @MaxLength(1000) publishedUrl?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @IsIn(SOCIAL_PLATFORMS as unknown as string[], { each: true }) platforms?: string[];
}

export class PartnerContentSubmitDto {
  @IsOptional() @IsString() @MaxLength(1000) publishedUrl?: string;
}

export class PartnerCommentDto {
  @IsString() @MinLength(1) @MaxLength(3000) body!: string;
  @IsOptional() @IsUUID() contentId?: string;
}

export class PartnerCommonTaskDto {
  @IsString() @MinLength(2) @MaxLength(240) title!: string;
  @IsDateString() dueDate!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
}

export class PartnerCardTaskDto {
  @IsString() @MinLength(2) @MaxLength(240) title!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsUUID() assignedToId!: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsIn(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']) priority?: string;
}

class MemoLineDto {
  @IsUUID() variantId!: string;
  @IsInt() @Min(1) @Max(100) quantity!: number;
}

export class PartnerMemoCreateDto {
  @IsUUID() requestKey!: string;
  @IsString() @MinLength(2) @MaxLength(240) title!: string;
  @IsString() @MaxLength(180) recipientName!: string;
  @IsString() @MaxLength(40) recipientPhone!: string;
  @IsOptional() @IsEmail() @MaxLength(180) recipientEmail?: string;
  @IsString() @MinLength(10) @MaxLength(500) deliveryAddress!: string;
  @IsOptional() @IsString() @MaxLength(100) deliveryService?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => MemoLineDto) items!: MemoLineDto[];
}

export class PartnerClosingDocumentDto {
  @IsUUID() entityId!: string;
  @IsIn(['SERVICE_ACT', 'INVOICE']) documentType!: 'SERVICE_ACT' | 'INVOICE';
  @IsString() month!: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(100000000) amount?: number;
}
