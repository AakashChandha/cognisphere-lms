"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { FullPageSpinner } from "@/components/shared/full-page-spinner";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { certificatesApi } from "@/lib/api/certificates.api";

/** Printing shows the certificate alone, so "Save as PDF" is the download. */
const PRINT_CSS = `@media print {
  @page { size: A4 landscape; margin: 0; }
  body * { visibility: hidden; }
  #certificate, #certificate * { visibility: visible; }
  #certificate { position: fixed; inset: 0; width: 100vw; height: 100vh; box-shadow: none; print-color-adjust: exact; }
}`;

export default function CertificatePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["student", "courses", courseId, "certificate"],
    queryFn: () => certificatesApi.getForCourse(courseId),
  });

  if (isLoading) return <FullPageSpinner />;
  if (!data?.certificate) {
    return <ErrorState title="No certificate yet" description="Complete the course to earn it." onRetry={() => void refetch()} />;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <style>{PRINT_CSS}</style>
      <PageBreadcrumb
        items={[
          { label: "My courses", href: "/student/courses" },
          { label: data.certificate.courseTitle, href: `/student/courses/${courseId}` },
          { label: "Certificate" },
        ]}
      />
      <Button onClick={() => window.print()}>
        <Printer className="size-4" />
        Download / print
      </Button>
      <CertificateSheet certificate={data.certificate} />
    </div>
  );
}
