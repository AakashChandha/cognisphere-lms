import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { AuthenticatedUser } from '../../common/interfaces/jwt-payload.interface';
import { StudentsService } from './students.service';
import { StudentDashboardDto } from './dto/student-dashboard.dto';

@ApiTags('Students')
@ApiBearerAuth('access-token')
@Roles(AppRole.STUDENT)
@Controller('student')
export class StudentController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get the student dashboard summary' })
  getDashboard(@CurrentUser() user: AuthenticatedUser): Promise<StudentDashboardDto> {
    return this.studentsService.getDashboard(user.id);
  }
}
