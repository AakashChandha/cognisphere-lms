import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBooleanString, IsEnum, IsIn, IsOptional } from 'class-validator';
import { CourseStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const COURSE_SORT_FIELDS = ['createdAt', 'updatedAt', 'publishedAt', 'title'];

export class QueryCourseDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: COURSE_SORT_FIELDS, default: 'createdAt' })
  @IsOptional()
  @IsIn(COURSE_SORT_FIELDS)
  declare sortBy?: string;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ description: 'Master only: "true" lists courses with no tutor' })
  @IsOptional()
  @IsBooleanString()
  unassigned?: string;
}
