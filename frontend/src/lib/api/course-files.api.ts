import { apiClient, unwrap, unwrapPaginated } from "./client";
import { cleanParams } from "./query-string";
import type { ApiEnvelope, PaginationQuery } from "@/types/api";
import type { StaffRole } from "@/types/auth";
import type { CourseFile, FileStreamUrl, PreviewFile } from "@/types/course-file";
import type { FileViewedResult } from "@/types/lesson";

function toRelativeApiUrl(url: string): string {
  // `apiClient`'s baseURL already includes `/api`; strip it from URLs returned
  // by the backend (e.g. `CourseFile.downloadUrl`) to avoid a doubled prefix.
  return url.startsWith("/api/") ? url.slice(4) : url;
}

/** Bearer-authenticated bytes of a stored file the role may read (the tutor route keeps its older path). */
export function fileBytesUrl(role: StaffRole | "student", fileId: string): string {
  return role === "tutor" ? `/tutor/files/${fileId}/stream` : `/${role}/files/${fileId}`;
}

/**
 * Ask the API for a short-lived, same-origin URL a `<video>` can play
 * directly. It cannot send the Bearer header, and a video must be streamed
 * with Range requests rather than downloaded whole.
 */
export async function getFileStreamUrl(file: PreviewFile): Promise<FileStreamUrl> {
  if (!file.streamUrlEndpoint) throw new Error("This file cannot be played here.");
  const url = toRelativeApiUrl(file.streamUrlEndpoint);
  return unwrap(
    file.streamUrlMethod === "POST"
      ? apiClient.post<ApiEnvelope<FileStreamUrl>>(url)
      : apiClient.get<ApiEnvelope<FileStreamUrl>>(url),
  );
}

/** Authenticated fetch of a stored file as a Blob. */
export async function fetchFileBlob(url: string, signal?: AbortSignal): Promise<Blob> {
  const response = await apiClient.get<Blob>(toRelativeApiUrl(url), {
    responseType: "blob",
    timeout: 120_000,
    signal,
  });
  return response.data;
}

/** Bytes for a client-side renderer (PDF, PPTX). */
export async function fetchPreviewBytes(file: PreviewFile, signal?: AbortSignal): Promise<ArrayBuffer> {
  const blob = await fetchFileBlob(file.downloadUrl, signal);
  return blob.arrayBuffer();
}

export const tutorFilesApi = {
  listForCourse(courseId: string, params: PaginationQuery = {}) {
    return unwrapPaginated(
      apiClient.get<ApiEnvelope<CourseFile[]>>(`/tutor/courses/${courseId}/files`, {
        params: cleanParams(params),
      }),
    );
  },
  upload(courseId: string, file: File, lessonId?: string, onProgress?: (percent: number) => void) {
    const formData = new FormData();
    formData.append("file", file);
    if (lessonId) formData.append("lessonId", lessonId);

    return unwrap(
      apiClient.post<ApiEnvelope<CourseFile>>(`/tutor/courses/${courseId}/files`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        // Course videos can be hundreds of MB on an ordinary upload link.
        timeout: 30 * 60 * 1000,
        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      }),
    );
  },
  /** Attach to a lesson, or pass null to make the file a course-wide resource. */
  setLesson(id: string, lessonId: string | null) {
    return unwrap(apiClient.patch<ApiEnvelope<CourseFile>>(`/tutor/files/${id}`, { lessonId }));
  },
  remove(id: string) {
    return unwrap(apiClient.delete<ApiEnvelope<null>>(`/tutor/files/${id}`));
  },
};

export const studentFilesApi = {
  listForCourse(courseId: string, params: PaginationQuery = {}) {
    return unwrapPaginated(
      apiClient.get<ApiEnvelope<CourseFile[]>>(`/student/courses/${courseId}/files`, {
        params: cleanParams(params),
      }),
    );
  },
  /**
   * Records that the student reached the end of this file. Idempotent on the
   * server; the response says whether that was the last file the lesson needed.
   */
  markViewed(fileId: string) {
    return unwrap(apiClient.post<ApiEnvelope<FileViewedResult>>(`/student/files/${fileId}/viewed`));
  },
};
