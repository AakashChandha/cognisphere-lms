import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Max, IsUUID, Min, MinLength, ValidateIf } from 'class-validator';

export class UpdateAssessmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  title?: string;

  @ApiPropertyOptional({ description: 'Markdown shown to the student before starting' })
  @IsOptional()
  @IsString()
  instructions?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  passPercent?: number;

  @ApiPropertyOptional({
    nullable: true,
    minimum: 1,
    description: 'Send null to make a timed assessment untimed again.',
  })
  @IsOptional()
  @ValidateIf((dto: UpdateAssessmentDto) => dto.timeLimitMinutes !== null)
  @IsInt()
  @Min(1)
  timeLimitMinutes?: number | null;

  @ApiPropertyOptional({ nullable: true, description: 'Lesson this quiz follows' })
  @IsOptional()
  @IsUUID()
  lessonId?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  secureMode?: boolean;

  @ApiPropertyOptional({ nullable: true, minimum: 1, description: 'Makes this a post-course task' })
  @IsOptional()
  @IsInt()
  @Min(1)
  dueDaysAfterCompletion?: number | null;
}
