import { Module } from '@nestjs/common';
import { CertificateVerificationController } from './certificate-verification.controller';
import { CertificateVerificationService } from './certificate-verification.service';

@Module({ controllers: [CertificateVerificationController], providers: [CertificateVerificationService] })
export class CertificateVerificationModule {}
