import { Controller } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { TutorQueriesController } from './tutor-queries.controller';

/** The tutor query routes under `/master`, without the course-ownership scope. Masters do not resolve either. */
@ApiTags('Master - Queries')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master/queries')
export class MasterQueriesController extends TutorQueriesController {}
