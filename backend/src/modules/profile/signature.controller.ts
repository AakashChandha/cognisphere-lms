import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { AuthenticatedUser } from '../../common/interfaces/jwt-payload.interface';
import { ProfileService } from './profile.service';
import { DirectorDto, SignatureDto } from './dto/signature.dto';

@ApiTags('Signature')
@ApiBearerAuth('access-token')
@Roles(AppRole.TUTOR, AppRole.MASTER)
@Controller('signature')
export class SignatureController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'My certificate signature' })
  find(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getSignature(user.id);
  }

  @Put()
  @ApiOperation({ summary: 'Add or replace my certificate signature' })
  save(@CurrentUser() user: AuthenticatedUser, @Body() dto: SignatureDto) {
    return this.profileService.saveSignature(user.id, dto.image);
  }

  @Put('director')
  @Roles(AppRole.MASTER)
  @ApiOperation({ summary: 'Take or give up the Managing Director signature' })
  setDirector(@CurrentUser() user: AuthenticatedUser, @Body() dto: DirectorDto) {
    return this.profileService.setDirector(user.id, dto.isDirector);
  }
}
