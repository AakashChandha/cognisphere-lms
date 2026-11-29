import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AssessmentStatus, AssessmentType, AttemptStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { evaluateCourse } from './progress.rules';

@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async evaluate(studentId: string, courseId: string) {
    const [course, lessons, assessments] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: courseId }, select: { progressionMode: true } }),
      this.prisma.lesson.findMany({
        where: { courseId },
        orderBy: { orderIndex: 'asc' },
        select: { id: true, title: true, orderIndex: true, completions: { where: { studentId } } },
      }),
      this.prisma.assessment.findMany({
        where: { courseId, status: AssessmentStatus.PUBLISHED },
        include: {
          attempts: {
            where: { studentId, status: AttemptStatus.PASSED },
            orderBy: { attemptNumber: 'asc' },
            take: 1,
          },
        },
      }),
    ]);
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const states = assessments.map((a) => ({
      ...a,
      passedAt: a.attempts[0] ? (a.attempts[0].gradedAt ?? a.attempts[0].startedAt) : null,
    }));
    const result = evaluateCourse(
      course.progressionMode,
      lessons.map((l) => ({ ...l, completedAt: l.completions[0]?.completedAt ?? null })),
      states,
    );
    return { ...result, assessments: new Map(states.map((a) => [a.id, a])) };
  }

  /** Course content is closed while a secure online exam of that course is open. */
  async assertNotInExam(studentId: string, courseId: string): Promise<void> {
    const open = await this.prisma.assessmentAttempt.findFirst({
      where: {
        studentId,
        status: AttemptStatus.IN_PROGRESS,
        assessment: {
          courseId,
          secureMode: true,
          type: AssessmentType.MCQ,
          status: AssessmentStatus.PUBLISHED,
        },
      },
      select: { assessment: { select: { title: true } } },
    });
    if (open) {
      throw new ForbiddenException(
        `Course content is locked while your exam "${open.assessment.title}" is in progress. Submit it to continue.`,
      );
    }
  }
}
