"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ChevronDown,
  ClipboardList,
  Eye,
  EyeOff,
  Inbox,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  AssessmentFormDialog,
  type AssessmentFormValues,
} from "@/components/assessments/assessment-form-dialog";
import { AssessmentEditorBody } from "@/components/assessments/assessment-questions-editor";
import {
  AssessmentStatusBadge,
  AssessmentTypeBadge,
} from "@/components/assessments/assessment-badges";
import { assessmentsApiFor } from "@/lib/api/assessments.api";
import { pluralize } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { tutorLessonsApi } from "@/lib/api/lessons.api";
import { apiErrorMessage } from "@/types/api";
import type { AssessmentSummary } from "@/types/assessment";
import type { StaffRole } from "@/types/auth";

interface CourseAssessmentsManagerProps {
  courseId: string;
  role: StaffRole;
  /** Deactivated course seen by its tutor: everything is readable, nothing can change. */
  readOnly?: boolean;
}

function toPayloadLimit(value: AssessmentFormValues["timeLimitMinutes"]): number | null {
  return typeof value === "number" ? value : null;
}

function toGatePayload(values: AssessmentFormValues) {
  const isPlaced = values.placement !== "FINAL" && values.placement !== "POST_COURSE";
  return {
    lessonId: isPlaced ? values.placement : null,
    dueDaysAfterCompletion: values.placement === "POST_COURSE" ? values.dueDays : null,
    isMandatory: values.isMandatory,
    secureMode: values.secureMode,
  };
}

/** Everything a tutor or admin does with one course's assessments. */
export function CourseAssessmentsManager({ courseId, role, readOnly = false }: CourseAssessmentsManagerProps) {
  const api = assessmentsApiFor(role);
  const queryClient = useQueryClient();
  const listKey = React.useMemo(() => [role, "courses", courseId, "assessments"], [role, courseId]);

  const [formState, setFormState] = React.useState<{ open: boolean; assessment: AssessmentSummary | null }>({
    open: false,
    assessment: null,
  });
  const [deleteTarget, setDeleteTarget] = React.useState<AssessmentSummary | null>(null);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: listKey,
    queryFn: () => api.listForCourse(courseId, { pageSize: 100 }),
  });

  const assessments = data?.items ?? [];

  // Both roles may read through the tutor route; the admin is allowed everywhere a tutor is.
  const lessonsQuery = useQuery({
    queryKey: [role, "courses", courseId, "lessons"],
    queryFn: () => tutorLessonsApi.listForCourse(courseId),
  });
  const lessons = lessonsQuery.data ?? [];

  const invalidate = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: listKey });
    void queryClient.invalidateQueries({ queryKey: [role, "courses", courseId] });
  }, [queryClient, listKey, role, courseId]);

  const createMutation = useMutation({
    mutationFn: (values: AssessmentFormValues) =>
      api.create(courseId, {
        type: values.type,
        title: values.title,
        instructions: values.instructions,
        passPercent: values.passPercent,
        timeLimitMinutes: toPayloadLimit(values.timeLimitMinutes),
        ...toGatePayload(values),
      }),
    onSuccess: (assessment) => {
      toast.success(`"${assessment.title}" created`);
      setFormState({ open: false, assessment: null });
      setExpandedId(assessment.id);
      invalidate();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't create the assessment. Please try again.")),
  });

  const updateMutation = useMutation({
    mutationFn: (values: AssessmentFormValues & { id: string }) =>
      api.update(values.id, {
        title: values.title,
        instructions: values.instructions,
        passPercent: values.passPercent,
        timeLimitMinutes: toPayloadLimit(values.timeLimitMinutes),
        ...toGatePayload(values),
      }),
    onSuccess: (assessment) => {
      toast.success(`"${assessment.title}" saved`);
      setFormState({ open: false, assessment: null });
      void queryClient.invalidateQueries({ queryKey: [role, "assessments", assessment.id] });
      invalidate();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't save the assessment. Please try again.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.remove(id),
    onSuccess: () => {
      toast.success(deleteTarget ? `"${deleteTarget.title}" deleted` : "Assessment deleted");
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't delete the assessment. Please try again.")),
  });

  const publishMutation = useMutation({
    mutationFn: (payload: { id: string; publish: boolean }) =>
      payload.publish ? api.publish(payload.id) : api.unpublish(payload.id),
    onSuccess: (assessment, payload) => {
      toast.success(payload.publish ? `"${assessment.title}" is live for students` : `"${assessment.title}" unpublished`);
      void queryClient.invalidateQueries({ queryKey: [role, "assessments", assessment.id] });
      invalidate();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't change the status. Please try again.")),
  });

  function handleSubmit(values: AssessmentFormValues) {
    if (formState.assessment) {
      updateMutation.mutate({ ...values, id: formState.assessment.id });
    } else {
      createMutation.mutate(values);
    }
  }

  const pendingPublishId = publishMutation.isPending ? publishMutation.variables?.id : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {readOnly
            ? "This course is deactivated, so its assessments cannot be changed."
            : "Multiple-choice tests mark themselves. Question papers are marked by you."}
        </p>
        {!readOnly ? (
          <Button size="sm" onClick={() => setFormState({ open: true, assessment: null })}>
            <Plus className="size-3.5" />
            New assessment
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Couldn't load the assessments"
          description="The list didn't load. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assessments yet"
          description={
            readOnly
              ? "This course has no assessments."
              : "Add a multiple-choice test that marks itself, or hand out a question paper students answer in a PDF."
          }
          action={
            readOnly ? undefined : (
              <Button onClick={() => setFormState({ open: true, assessment: null })}>
                <Plus className="size-4" />
                Create your first assessment
              </Button>
            )
          }
        />
      ) : (
        <ul className="space-y-3">
          {assessments.map((assessment) => {
            const isExpanded = expandedId === assessment.id;
            const canPublish =
              assessment.type === "MCQ" ? assessment.questionCount > 0 : assessment.hasQuestionPaper;
            const isPublishing = pendingPublishId === assessment.id;
            return (
              <li key={assessment.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : assessment.id)}
                    aria-expanded={isExpanded}
                    className="group flex min-w-0 flex-1 items-start gap-2 text-left"
                  >
                    <ChevronDown
                      className={cn(
                        "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
                        isExpanded && "rotate-180",
                      )}
                    />
                    <span className="min-w-0 space-y-1.5">
                      <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">
                        {assessment.title}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <AssessmentTypeBadge type={assessment.type} />
                        <AssessmentStatusBadge status={assessment.status} />
                        {assessment.awaitingReviewCount > 0 ? (
                          <StatusBadge tone="warning">{assessment.awaitingReviewCount} to review</StatusBadge>
                        ) : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {assessment.type === "MCQ"
                          ? pluralize(assessment.questionCount, "question")
                          : assessment.hasQuestionPaper
                            ? "Question paper attached"
                            : "No question paper"}
                        {" · "}
                        Pass {assessment.passPercent}%
                        {assessment.timeLimitMinutes ? ` · ${assessment.timeLimitMinutes} min` : " · No time limit"}
                        {" · "}
                        {pluralize(assessment.attemptCount, "attempt")}
                        {" · "}
                        {assessment.stage === "LESSON"
                          ? `After ${lessons.find((l) => l.id === assessment.lessonId)?.title ?? "a lesson"}`
                          : assessment.stage === "FINAL"
                            ? "Final exam"
                            : `Post-course, ${assessment.dueDaysAfterCompletion} days`}
                        {assessment.isMandatory ? " · Mandatory" : " · Optional"}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href={`/${role}/assessments?assessmentId=${assessment.id}`} />}
                    >
                      <Inbox className="size-3.5" />
                      Attempts
                    </Button>
                    {!readOnly ? (
                      <>
                        <Button
                          size="sm"
                          variant={assessment.status === "PUBLISHED" ? "ghost" : "secondary"}
                          disabled={isPublishing || (assessment.status === "DRAFT" && !canPublish)}
                          onClick={() =>
                            publishMutation.mutate({
                              id: assessment.id,
                              publish: assessment.status !== "PUBLISHED",
                            })
                          }
                        >
                          {isPublishing ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : assessment.status === "PUBLISHED" ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                          {assessment.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setFormState({ open: true, assessment })}
                          aria-label={`Edit "${assessment.title}"`}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(assessment)}
                          aria-label={`Delete "${assessment.title}"`}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>

                {isExpanded ? (
                  <div className="border-t border-border bg-muted/20 p-4">
                    <AssessmentEditorBody
                      assessmentId={assessment.id}
                      role={role}
                      readOnly={readOnly}
                      onChanged={invalidate}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <AssessmentFormDialog
        lessons={lessons}
        open={formState.open}
        onOpenChange={(open) => setFormState((state) => ({ ...state, open }))}
        assessment={formState.assessment}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : "Delete this assessment?"}
        description={
          deleteTarget && deleteTarget.attemptCount > 0
            ? "Students have already attempted this assessment, so it cannot be deleted. Unpublish it instead."
            : "The assessment, its questions and its question paper are deleted permanently. This cannot be undone."
        }
        confirmLabel="Delete assessment"
        destructive
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
