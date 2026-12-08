import { IsDateString, IsString, IsUUID, MaxLength, MinLength, IsBoolean, IsOptional } from 'class-validator';

export class CreateLmsLiveDto {
  @IsUUID() courseId!: string;
  @IsUUID() lessonId!: string;
  @IsUUID() hostId!: string;
  @IsString() @MinLength(1) @MaxLength(140) title!: string;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
}

export class LmsLiveMessageDto {
  @IsString() @MinLength(1) @MaxLength(1000) body!: string;
}

export class LmsLiveModerationDto {
  @IsBoolean() hidden!: boolean;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}
