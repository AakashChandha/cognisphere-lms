import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppRole } from '../../common/constants/roles.constant';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/interfaces/jwt-payload.interface';
import { CertificatesService } from './certificates.service';

@ApiTags('Students')
@ApiBearerAuth('access-token')
@Roles(AppRole.STUDENT)
@Controller('student/courses/:courseId/certificate')
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Get()
  @ApiOperation({ summary: 'My certificate for a course; issued once the course is complete' })
  find(@Param('courseId') courseId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.certificates.getForStudent(user.id, courseId);
  }
}
