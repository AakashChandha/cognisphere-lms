import { apiClient, unwrap, unwrapPaginated } from "./client";
import { cleanParams } from "./query-string";
import { fileBytesUrl } from "./course-files.api";
import type { ApiEnvelope, PaginationQuery } from "@/types/api";
import type {
  AssessmentDetail,
  AssessmentQuestionDto,
  AssessmentSummary,
  AttemptDetail,
  AttemptSummary,
  AttemptsQuery,
  CreateAssessmentPayload,
  GradeAttemptPayload,
  QuestionPayload,
  StudentAssessmentDetail,
  StudentAssessmentSummary,
  SubmitMcqPayload,
  UpdateAssessmentPayload,
} from "@/types/assessment";
import type { StaffRole } from "@/types/auth";

/** Question papers and submissions are PDF or Word; the API accepts nothing else. */
export const DOCUMENT_ACCEPT = ".pdf,.docx";
export const isWordFile = (name: string) => /\.docx$/i.test(name);
export const PDF_MAX_BYTES = 50 * 1024 * 1024;

function uploadPdf<T>(path: string, file: File, onProgress?: (percent: number) => void) {
  const formData = new FormData();
  formData.append("file", file);
  return unwrap(
    apiClient.post<ApiEnvelope<T>>(path, formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 10 * 60 * 1000,
      onUploadProgress: (event) => {
        if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
      },
    }),
  );
}

/**
 * Authoring + grading surface. TUTOR is scoped to its own courses, MASTER to
 * everything; the two controllers are identical apart from the prefix, so one
 * factory serves both.
 */
function createAuthoringApi(role: StaffRole) {
  const base = `/${role}`;
  return {
    role,
    listForCourse(courseId: string, params: PaginationQuery = {}) {
      return unwrapPaginated(
        apiClient.get<ApiEnvelope<AssessmentSummary[]>>(`${base}/courses/${courseId}/assessments`, {
          params: cleanParams(params),
        }),
      );
    },
    create(courseId: string, payload: CreateAssessmentPayload) {
      return unwrap(
        apiClient.post<ApiEnvelope<AssessmentDetail>>(`${base}/courses/${courseId}/assessments`, payload),
      );
    },
    getById(id: string) {
      return unwrap(apiClient.get<ApiEnvelope<AssessmentDetail>>(`${base}/assessments/${id}`));
    },
    update(id: string, payload: UpdateAssessmentPayload) {
      return unwrap(apiClient.patch<ApiEnvelope<AssessmentDetail>>(`${base}/assessments/${id}`, payload));
    },
    remove(id: string) {
      return unwrap(apiClient.delete<ApiEnvelope<null>>(`${base}/assessments/${id}`));
    },
    publish(id: string) {
      return unwrap(apiClient.post<ApiEnvelope<AssessmentDetail>>(`${base}/assessments/${id}/publish`));
    },
    unpublish(id: string) {
      return unwrap(apiClient.post<ApiEnvelope<AssessmentDetail>>(`${base}/assessments/${id}/unpublish`));
    },
    createQuestion(assessmentId: string, payload: QuestionPayload) {
      return unwrap(
        apiClient.post<ApiEnvelope<AssessmentQuestionDto>>(
          `${base}/assessments/${assessmentId}/questions`,
          payload,
        ),
      );
    },
    updateQuestion(assessmentId: string, questionId: string, payload: QuestionPayload) {
      return unwrap(
        apiClient.patch<ApiEnvelope<AssessmentQuestionDto>>(
          `${base}/assessments/${assessmentId}/questions/${questionId}`,
          payload,
        ),
      );
    },
    deleteQuestion(assessmentId: string, questionId: string) {
      return unwrap(
        apiClient.delete<ApiEnvelope<null>>(`${base}/assessments/${assessmentId}/questions/${questionId}`),
      );
    },
    reorderQuestions(assessmentId: string, questionIds: string[]) {
      return unwrap(
        apiClient.patch<ApiEnvelope<AssessmentQuestionDto[]>>(
          `${base}/assessments/${assessmentId}/questions/reorder`,
          { questionIds },
        ),
      );
    },
    uploadQuestionPaper(assessmentId: string, file: File, onProgress?: (percent: number) => void) {
      return uploadPdf<AssessmentDetail>(`${base}/assessments/${assessmentId}/question-paper`, file, onProgress);
    },
    deleteQuestionPaper(assessmentId: string, fileId: string) {
      return unwrap(
        apiClient.delete<ApiEnvelope<null>>(`${base}/assessments/${assessmentId}/question-paper/${fileId}`),
      );
    },
    listAttempts(assessmentId: string, params: AttemptsQuery = {}) {
      return unwrapPaginated(
        apiClient.get<ApiEnvelope<AttemptSummary[]>>(`${base}/assessments/${assessmentId}/attempts`, {
          params: cleanParams(params),
        }),
      );
    },
    /** Cross-course review queue: every attempt the actor can see. */
    listAllAttempts(params: AttemptsQuery = {}) {
      return unwrapPaginated(
        apiClient.get<ApiEnvelope<AttemptSummary[]>>(`${base}/assessment-attempts`, {
          params: cleanParams(params),
        }),
      );
    },
    getAttempt(attemptId: string) {
      return unwrap(apiClient.get<ApiEnvelope<AttemptDetail>>(`${base}/attempts/${attemptId}`));
    },
    gradeAttempt(attemptId: string, payload: GradeAttemptPayload) {
      return unwrap(
        apiClient.post<ApiEnvelope<AttemptDetail>>(`${base}/attempts/${attemptId}/grade`, payload),
      );
    },
    /** Bearer-authenticated bytes of a submitted document. */
    submissionUrl(attemptId: string, fileId: string) {
      return `${base}/attempts/${attemptId}/files/${fileId}`;
    },
    /** A question paper is read through the role's file route, which serves any file the actor owns. */
    fileUrl(fileId: string) {
      return fileBytesUrl(role, fileId);
    },
  };
}

export const tutorAssessmentsApi = createAuthoringApi("tutor");
export const masterAssessmentsApi = createAuthoringApi("master");

export type AssessmentsAuthoringApi = ReturnType<typeof createAuthoringApi>;

/** Picks the controller pair that matches the signed-in role. */
export function assessmentsApiFor(role: StaffRole): AssessmentsAuthoringApi {
  return role === "master" ? masterAssessmentsApi : tutorAssessmentsApi;
}

export const studentAssessmentsApi = {
  listForCourse(courseId: string) {
    return unwrap(
      apiClient.get<ApiEnvelope<StudentAssessmentSummary[]>>(`/student/courses/${courseId}/assessments`),
    );
  },
  getById(id: string) {
    return unwrap(apiClient.get<ApiEnvelope<StudentAssessmentDetail>>(`/student/assessments/${id}`));
  },
  /** Returns the existing IN_PROGRESS attempt when there is one; 409 after a pass. */
  startAttempt(id: string, identity?: { password: string; declarationAccepted: boolean }) {
    return unwrap(apiClient.post<ApiEnvelope<AttemptDetail>>(`/student/assessments/${id}/attempts`, identity));
  },
  submitMcq(attemptId: string, payload: SubmitMcqPayload) {
    return unwrap(apiClient.post<ApiEnvelope<AttemptDetail>>(`/student/attempts/${attemptId}/submit`, payload));
  },
  uploadDocument(attemptId: string, file: File, onProgress?: (percent: number) => void) {
    return uploadPdf<AttemptDetail>(`/student/attempts/${attemptId}/document`, file, onProgress);
  },
  listAttempts(params: AttemptsQuery = {}) {
    return unwrapPaginated(
      apiClient.get<ApiEnvelope<AttemptSummary[]>>("/student/attempts", { params: cleanParams(params) }),
    );
  },
  getAttempt(attemptId: string) {
    return unwrap(apiClient.get<ApiEnvelope<AttemptDetail>>(`/student/attempts/${attemptId}`));
  },
  /** Bearer-authenticated bytes of the question paper. */
  questionPaperUrl(assessmentId: string) {
    return `/student/assessments/${assessmentId}/question-paper`;
  },
  /** Bearer-authenticated bytes of a document the student submitted. */
  submissionUrl(attemptId: string, fileId: string) {
    return `/student/attempts/${attemptId}/files/${fileId}`;
  },
};
