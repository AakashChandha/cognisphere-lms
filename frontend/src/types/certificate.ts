export interface Certificate {
  id: string;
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

/** Public view of a certificate, as returned to anyone scanning its QR code. */
export type VerifiedCertificate = Pick<Certificate, "serial" | "studentName" | "courseTitle" | "completedAt"> & { issuedAt: string };
