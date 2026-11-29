import { CourseProgressionMode } from '@prisma/client';

export type AssessmentStage = 'LESSON' | 'FINAL' | 'POST_COURSE';

export interface LessonState {
  id: string;
  title: string;
  orderIndex: number;
  completedAt: Date | null;
}

export interface AssessmentState {
  id: string;
  lessonId: string | null;
  isMandatory: boolean;
  dueDaysAfterCompletion: number | null;
  passedAt: Date | null;
}

export function stageOf(a: Pick<AssessmentState, 'lessonId' | 'dueDaysAfterCompletion'>): AssessmentStage {
  if (a.lessonId) return 'LESSON';
  return a.dueDaysAfterCompletion === null ? 'FINAL' : 'POST_COURSE';
}

/**
 * The only place that decides what a student may open. `lessons` must be in
 * course order and `assessments` must be the published ones.
 */
export function evaluateCourse(
  mode: CourseProgressionMode,
  lessons: LessonState[],
  assessments: AssessmentState[],
) {
  const pending = (stage: AssessmentStage) =>
    assessments.filter((a) => stageOf(a) === stage && a.isMandatory && !a.passedAt);

  const lockedLessons = new Set<string>();
  if (mode === CourseProgressionMode.SEQUENTIAL) {
    let blocked = false;
    for (const lesson of lessons) {
      if (blocked) lockedLessons.add(lesson.id);
      blocked ||= !lesson.completedAt || pending('LESSON').some((a) => a.lessonId === lesson.id);
    }
  }

  const lessonsDone = lessons.every((l) => l.completedAt);
  const readyForFinal = lessonsDone && pending('LESSON').length === 0;
  const taughtDone = readyForFinal && pending('FINAL').length === 0;
  const latest = (dates: (Date | null)[]) =>
    new Date(Math.max(0, ...dates.map((d) => d?.getTime() ?? 0)));

  /** When the taught course was finished; post-course deadlines count from here. */
  const completedAt =
    taughtDone && lessons.length > 0
      ? latest([
          ...lessons.map((l) => l.completedAt),
          ...assessments.filter((a) => a.isMandatory && stageOf(a) !== 'POST_COURSE').map((a) => a.passedAt),
        ])
      : null;

  function lockReason(a: AssessmentState): string | null {
    if (a.passedAt) return null;
    switch (stageOf(a)) {
      case 'LESSON': {
        const lesson = lessons.find((l) => l.id === a.lessonId);
        return !lesson || (lesson.completedAt && !lockedLessons.has(lesson.id))
          ? null
          : `Complete the lesson "${lesson.title}" first`;
      }
      case 'FINAL':
        return readyForFinal ? null : 'Complete every lesson and required quiz first';
      case 'POST_COURSE':
        return taughtDone ? null : 'Complete the course first';
    }
  }

  return {
    lockedLessons,
    completedAt,
    lockReason,
    dueAt: (a: AssessmentState) =>
      completedAt && a.dueDaysAfterCompletion !== null
        ? new Date(completedAt.getTime() + a.dueDaysAfterCompletion * 86_400_000)
        : null,
    certificateEarned: completedAt !== null && pending('POST_COURSE').length === 0,
  };
}
