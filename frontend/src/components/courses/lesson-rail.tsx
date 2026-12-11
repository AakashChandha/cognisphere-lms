"use client";

import Link from "next/link";
import { CheckCircle2, Circle, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isLessonComplete, type Lesson } from "@/types/lesson";

const LOCKED_HINT = "Finish the earlier lessons first — this course has to be worked through in order.";

/** The lesson list beside the student lesson viewer: progress, locks and links. */
export function LessonRail({
  lessons,
  currentId,
  courseId,
  courseTitle,
  isError,
  onNavigate,
}: {
  lessons: Lesson[];
  currentId: string;
  courseId: string;
  courseTitle?: string;
  isError: boolean;
  onNavigate: () => void;
}) {
  const doneCount = lessons.filter(isLessonComplete).length;
  return (
    <nav aria-label="Course lessons" className="space-y-3">
      <div className="px-2">
        <Link href={`/student/courses/${courseId}`} className="text-sm font-semibold text-foreground hover:underline">
          {courseTitle ?? "Course"}
        </Link>
        <p className="text-xs text-muted-foreground">
          {lessons.length === 0 ? "No lessons yet" : `${doneCount} of ${lessons.length} complete`}
        </p>
      </div>
      {isError ? (
        <p className="px-2 text-sm text-destructive">Unable to load the lesson list.</p>
      ) : (
        <ol className="space-y-0.5">
          {lessons.map((item, index) => {
            const isCurrent = item.id === currentId;
            const isDone = isLessonComplete(item);
            const isLocked = item.isLocked === true && !isCurrent;

            const label = (
              <>
                {isLocked ? (
                  <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                ) : isDone ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className={cn("mt-0.5 size-4 shrink-0", isCurrent ? "text-primary" : "text-muted-foreground/60")} />
                )}
                <span className="min-w-0">
                  <span className="block leading-snug">
                    {index + 1}. {item.title}
                  </span>
                </span>
              </>
            );

            return (
              <li key={item.id}>
                {isLocked ? (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <div
                          aria-disabled="true"
                          className="flex cursor-not-allowed items-start gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground/80"
                        />
                      }
                    >
                      {label}
                    </TooltipTrigger>
                    <TooltipContent>{LOCKED_HINT}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Link
                    href={`/student/courses/${courseId}/lessons/${item.id}`}
                    onClick={onNavigate}
                    aria-current={isCurrent ? "page" : undefined}
                    className={cn(
                      "flex items-start gap-2 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted",
                      isCurrent ? "bg-primary/10 font-medium text-primary" : "text-foreground",
                    )}
                  >
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}
