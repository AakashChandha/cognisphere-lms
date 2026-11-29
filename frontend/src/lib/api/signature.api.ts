import { apiClient, unwrap } from "./client";
import type { ApiEnvelope } from "@/types/api";

export const signatureApi = {
  get() {
    return unwrap(apiClient.get<ApiEnvelope<{ image: string | null; isDirector: boolean }>>("/signature"));
  },
  setDirector(isDirector: boolean) {
    return unwrap(apiClient.put<ApiEnvelope<{ isDirector: boolean }>>("/signature/director", { isDirector }));
  },
  save(image: string) {
    return unwrap(apiClient.put<ApiEnvelope<{ image: string }>>("/signature", { image }));
  },
};
