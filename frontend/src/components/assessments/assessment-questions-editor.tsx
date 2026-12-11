"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { QuestionFormDialog, type QuestionFormValues } from "@/components/assessments/question-form-dialog";
import { QuestionPaperPanel } from "@/components/assessments/question-paper-panel";
import { assessmentsApiFor } from "@/lib/api/assessments.api";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/types/api";
import type { AssessmentDetail, AssessmentQuestionDto } from "@/types/assessment";
import type { StaffRole } from "@/types/auth";

function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Questions and question paper of one assessment, edited in place. */
export function AssessmentEditorBody({
  assessmentId,
  role,
  readOnly,
  onChanged,
}: {
  assessmentId: string;
  role: StaffRole;
  readOnly: boolean;
  onChanged: () => void;
}) {
  const api = assessmentsApiFor(role);
  const queryClient = useQueryClient();
  const detailKey = React.useMemo(() => [role, "assessments", assessmentId], [role, assessmentId]);

  const [questionForm, setQuestionForm] = React.useState<{ open: boolean; question: AssessmentQuestionDto | null }>({
    open: false,
    question: null,
  });
  const [deleteQuestion, setDeleteQuestion] = React.useState<AssessmentQuestionDto | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: detailKey,
    queryFn: () => api.getById(assessmentId),
  });

  const refresh = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: detailKey });
    onChanged();
  }, [queryClient, detailKey, onChanged]);

  const createQuestionMutation = useMutation({
    mutationFn: (values: QuestionFormValues) => api.createQuestion(assessmentId, values),
    onSuccess: () => {
      toast.success("Question added");
      setQuestionForm({ open: false, question: null });
      refresh();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't add the question. Please try again.")),
  });

  const updateQuestionMutation = useMutation({
    mutationFn: (payload: { questionId: string; values: QuestionFormValues }) =>
      api.updateQuestion(assessmentId, payload.questionId, payload.values),
    onSuccess: () => {
      toast.success("Question saved");
      setQuestionForm({ open: false, question: null });
      refresh();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't save the question. Please try again.")),
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (questionId: string) => api.deleteQuestion(assessmentId, questionId),
    onSuccess: () => {
      toast.success("Question deleted");
      setDeleteQuestion(null);
      refresh();
    },
    onError: (error) =>
      toast.error(apiErrorMessage(error, "Couldn't delete the question. Please try again.")),
  });

  const reorderMutation = useMutation({
    mutationFn: (questionIds: string[]) => api.reorderQuestions(assessmentId, questionIds),
    onSuccess: () => refresh(),
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: detailKey });
      toast.error(apiErrorMessage(error, "Couldn't save the new order. Please try again."));
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState title="Couldn't load this assessment" onRetry={() => void refetch()} />;
  }

  const questions = data.questions ?? [];

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    const next = moveItem(questions, index, target);
    // Optimistic: the row jumps immediately, the server order wins on refetch.
    queryClient.setQueryData<AssessmentDetail>(detailKey, (previous) =>
      previous ? { ...previous, questions: next.map((q, i) => ({ ...q, orderIndex: i })) } : previous,
    );
    reorderMutation.mutate(next.map((question) => question.id));
  }

  return (
    <div className="space-y-4">
      {data.instructions.trim() ? (
        <p className="text-sm whitespace-pre-line text-muted-foreground">{data.instructions}</p>
      ) : null}

      {data.status === "DRAFT" ? (
        <Alert>
          <AlertTitle>Not visible to students</AlertTitle>
          <AlertDescription>
            {data.type === "MCQ"
              ? "Publish once you have at least one question, each with two or more options and exactly one correct answer."
              : "Publish once a question paper is attached."}
          </AlertDescription>
        </Alert>
      ) : null}

      {data.type === "DOCUMENT" ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Question paper</h3>
          <QuestionPaperPanel
            assessmentId={assessmentId}
            role={role}
            questionPaper={data.questionPaper}
            readOnly={readOnly}
            onChanged={refresh}
          />
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Questions {questions.length > 0 ? `(${questions.length})` : ""}
            </h3>
            {!readOnly ? (
              <Button size="sm" variant="outline" onClick={() => setQuestionForm({ open: true, question: null })}>
                <Plus className="size-3.5" />
                Add question
              </Button>
            ) : null}
          </div>

          {questions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              No questions yet. Add the first one to make this test publishable.
            </p>
          ) : (
            <ol className="space-y-2">
              {questions.map((question, index) => (
                <li key={question.id} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-start gap-2">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-medium whitespace-pre-line text-foreground">{question.prompt}</p>
                      <ul className="space-y-1">
                        {question.options.map((option) => (
                          <li
                            key={option.id}
                            className={cn(
                              "flex items-start gap-2 text-xs",
                              option.isCorrect ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
                            )}
                          >
                            <span
                              className={cn(
                                "mt-1 size-1.5 shrink-0 rounded-full",
                                option.isCorrect ? "bg-emerald-600 dark:bg-emerald-400" : "bg-muted-foreground/40",
                              )}
                              aria-hidden
                            />
                            <span className="min-w-0">
                              {option.text}
                              {option.isCorrect ? " (correct)" : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs text-muted-foreground">
                        {question.points} {question.points === 1 ? "point" : "points"}
                      </p>
                    </div>
                    {!readOnly ? (
                      <div className="flex shrink-0 flex-col items-center gap-0.5 sm:flex-row">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={index === 0 || reorderMutation.isPending}
                          onClick={() => move(index, -1)}
                          aria-label="Move question up"
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={index === questions.length - 1 || reorderMutation.isPending}
                          onClick={() => move(index, 1)}
                          aria-label="Move question down"
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setQuestionForm({ open: true, question })}
                          aria-label="Edit question"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setDeleteQuestion(question)}
                          aria-label="Delete question"
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <QuestionFormDialog
        open={questionForm.open}
        onOpenChange={(open) => setQuestionForm((state) => ({ ...state, open }))}
        question={questionForm.question}
        isSubmitting={createQuestionMutation.isPending || updateQuestionMutation.isPending}
        onSubmit={(values) => {
          if (questionForm.question) {
            updateQuestionMutation.mutate({ questionId: questionForm.question.id, values });
          } else {
            createQuestionMutation.mutate(values);
          }
        }}
      />

      <ConfirmDialog
        open={!!deleteQuestion}
        onOpenChange={(open) => !open && setDeleteQuestion(null)}
        title="Delete this question?"
        description="The question and its options are deleted permanently. Scores already recorded are not recalculated."
        confirmLabel="Delete question"
        destructive
        isLoading={deleteQuestionMutation.isPending}
        onConfirm={() => {
          if (deleteQuestion) deleteQuestionMutation.mutate(deleteQuestion.id);
        }}
      />
    </div>
  );
}
