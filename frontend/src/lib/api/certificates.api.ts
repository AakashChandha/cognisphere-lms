import { apiClient, unwrap } from "./client";
import type { ApiEnvelope } from "@/types/api";
import type { CertificateStatus } from "@/types/certificate";

export const certificatesApi = {
  getForCourse(courseId: string) {
    return unwrap(apiClient.get<ApiEnvelope<CertificateStatus>>(`/student/courses/${courseId}/certificate`));
  },
};

export const certificateNumber = (serial: number) => `CMC/HSC/${1410000 + serial}`;
