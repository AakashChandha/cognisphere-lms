import { Controller } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { TutorCourseThumbnailController } from './tutor-course-thumbnail.controller';

/** The tutor cover-image routes under `/master`, for any course. */
@ApiTags('Master - Courses')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master/courses')
export class MasterCourseThumbnailController extends TutorCourseThumbnailController {}
