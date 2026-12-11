import { apiClient, unwrap } from "./client";
import type { ApiEnvelope } from "@/types/api";
import type { VerifiedCertificate } from "@/types/certificate";

export const certificateVerificationApi = {
  verify(id: string) {
    return unwrap(apiClient.get<ApiEnvelope<VerifiedCertificate>>(`/certificate-verification/${id}`));
  },
};
