import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CertificateVerificationService {
  constructor(private readonly prisma: PrismaService) {}

  /** The unguessable id is the token; only what is printed on the certificate is returned. */
  async verify(id: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id },
      select: { serial: true, studentName: true, courseTitle: true, completedAt: true, issuedAt: true },
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }
    return certificate;
  }
}
