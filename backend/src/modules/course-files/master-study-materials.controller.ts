import { Controller } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { TutorStudyMaterialsController } from './tutor-study-materials.controller';

/** The tutor study-material routes under `/master`, for any course. */
@ApiTags('Master - Courses')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master')
export class MasterStudyMaterialsController extends TutorStudyMaterialsController {}
