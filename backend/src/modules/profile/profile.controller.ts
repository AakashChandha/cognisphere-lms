import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { AuthenticatedUser } from '../../common/interfaces/jwt-payload.interface';
import { ProfileService } from './profile.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

/**
 * The signed-in user's own profile. Served under each role's prefix; the two
 * subclasses below only change the path and the role allowed on it.
 */
@ApiTags('Profile')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master/profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get the current user profile' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getProfile(user.id);
  }

  @Put()
  @ApiOperation({ summary: 'Update the current user profile' })
  async updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    const profile = await this.profileService.updateProfile(user.id, dto);
    return { message: 'Profile updated successfully', data: profile };
  }
}

@Roles(AppRole.TUTOR)
@Controller('tutor/profile')
export class TutorProfileController extends ProfileController {}

@Roles(AppRole.STUDENT)
@Controller('student/profile')
export class StudentProfileController extends ProfileController {}
