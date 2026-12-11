import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CertificateVerificationService } from './certificate-verification.service';

@ApiTags('Certificate verification')
@Controller('certificate-verification')
export class CertificateVerificationController {
  constructor(private readonly verification: CertificateVerificationService) {}

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Public check that a certificate (from its QR code) is genuine' })
  verify(@Param('id', ParseUUIDPipe) id: string) {
    return this.verification.verify(id);
  }
}
