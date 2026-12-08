import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class HomeworkAssignmentDto {
  @IsString() @MinLength(1) @MaxLength(10000) instructions!: string;
  @IsOptional() @IsDateString() dueAt?: string | null;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsInt() @Min(1) revision?: number;
}

export class HomeworkSubmissionDto {
  @IsString() @MinLength(1) @MaxLength(10000) body!: string;
  @IsOptional() @IsString() @MaxLength(2048) link?: string;
}

export class HomeworkReviewDto {
  @IsIn(['ACCEPTED', 'RETURNED']) status!: 'ACCEPTED' | 'RETURNED';
  @IsOptional() @IsString() @MaxLength(5000) feedback?: string;
  @IsInt() @Min(1) expectedRevision!: number;
}
