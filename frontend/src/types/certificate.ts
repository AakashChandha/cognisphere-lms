export interface Certificate {
  serial: number;
  studentName: string;
  courseTitle: string;
  text: string | null;
  completedAt: string;
  coordinatorSignature: string;
  directorSignature: string;
}

export interface CertificateStatus {
  enabled: boolean;
  /** Earned, but a signature is still missing. */
  awaitingSignature: boolean;
  certificate: Certificate | null;
}
