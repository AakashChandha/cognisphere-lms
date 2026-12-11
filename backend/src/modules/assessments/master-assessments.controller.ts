import { Controller } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { TutorAssessmentsController } from './tutor-assessments.controller';

/**
 * The tutor routes under `/master`. Ownership is bypassed for MASTER inside
 * `CoursesService.assertTutorOwnsCourse`, so an admin can author and grade on
 * any course without a second rule set.
 */
@ApiTags('Master - Assessments')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master')
export class MasterAssessmentsController extends TutorAssessmentsController {}
