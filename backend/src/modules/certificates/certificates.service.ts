import { Injectable, NotFoundException } from '@nestjs/common';
import { CourseStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { findSigners } from '../profile/signers';
import { ProgressService } from '../progress/progress.service';

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
  ) {}

  /** Issued the first time an entitled student asks; afterwards the stored one is returned. */
  async getForStudent(userId: string, courseId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        courseId,
        student: { userId },
        course: { status: CourseStatus.PUBLISHED, deactivatedAt: null },
      },
      include: { course: true, student: { include: { user: true } } },
    });
    if (!enrollment) {
      throw new NotFoundException('Course not found');
    }
    const { course, student } = enrollment;
    const key = { studentId_courseId: { studentId: student.id, courseId } };

    let certificate = await this.prisma.certificate.findUnique({ where: key });
    let awaitingSignature = false;
    if (!certificate && course.certificateEnabled) {
      const { certificateEarned, completedAt } = await this.progress.evaluate(student.id, courseId);
      const signers = certificateEarned ? await findSigners(this.prisma, course.tutorId) : null;
      awaitingSignature = certificateEarned && !signers;
      if (signers && completedAt) {
        certificate = await this.prisma.certificate.upsert({
          where: key,
          update: {},
          create: {
            studentId: student.id,
            courseId,
            studentName: `${student.user.firstName} ${student.user.lastName}`,
            courseTitle: course.title,
            text: course.certificateText,
            completedAt,
            ...signers,
          },
        });
      }
    }

    return { enabled: course.certificateEnabled, awaitingSignature, certificate };
  }
}
