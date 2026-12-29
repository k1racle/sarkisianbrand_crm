import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class MaterialProjectDto {
  @IsString() @MaxLength(160) title!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class MaterialProjectUpdateDto {
  @IsOptional() @IsString() @MaxLength(160) title?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class MaterialLinkDto {
  @IsString() @MaxLength(200) title!: string;
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @MaxLength(2000) url!: string;
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
}
