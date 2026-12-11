"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, ShieldX } from "lucide-react";
import { AuthLayout } from "@/components/layout/auth-layout";
import { FullPageSpinner } from "@/components/shared/full-page-spinner";
import { certificateNumber } from "@/lib/api/certificates.api";
import { certificateVerificationApi } from "@/lib/api/certificate-verification.api";

const formatDate = (value: string) => new Date(value).toLocaleDateString("en-GB");

/** Public page the certificate QR code opens; no sign-in needed. */
export default function VerifyCertificatePage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["certificate-verification", id],
    queryFn: () => certificateVerificationApi.verify(id),
    retry: false,
  });

  if (isLoading) return <FullPageSpinner />;
  if (!data) {
    return (
      <AuthLayout title="Certificate not found" description="This certificate could not be verified.">
        <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <ShieldX className="size-10 text-destructive" />
          The link is invalid or the certificate was not issued by Cognisphere.
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Valid certificate" description="Issued by Cognisphere Management and Consultancy.">
      <div className="flex flex-col items-center gap-4">
        <BadgeCheck className="size-10 text-green-600" />
        <dl className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {[
            ["Certificate number", certificateNumber(data.serial)],
            ["Awarded to", data.studentName],
            ["Course", data.courseTitle],
            ["Completed", formatDate(data.completedAt)],
            ["Issued", formatDate(data.issuedAt)],
          ].map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </AuthLayout>
  );
}
