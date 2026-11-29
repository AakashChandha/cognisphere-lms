"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { certificatesApi } from "@/lib/api/certificates.api";

/** Shown only on courses that award a certificate. */
export function CertificateCard({ courseId }: { courseId: string }) {
  const { data } = useQuery({
    queryKey: ["student", "courses", courseId, "certificate"],
    queryFn: () => certificatesApi.getForCourse(courseId),
  });

  if (!data || (!data.enabled && !data.certificate)) return null;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
      <Award className="size-8 shrink-0 text-primary" />
      <div className="flex-1">
        <h2 className="text-sm font-semibold text-foreground">Course completion certificate</h2>
        <p className="text-sm text-muted-foreground">
          {data.certificate
            ? "Congratulations, your certificate is ready."
            : data.awaitingSignature
              ? "You have earned it. It will appear once your trainer's signature is added."
              : "Complete every lesson and pass the required assessments to earn it."}
        </p>
      </div>
      {data.certificate ? (
        <Button nativeButton={false} render={<Link href={`/student/certificates/${courseId}`} />}>
          View certificate
        </Button>
      ) : null}
    </section>
  );
}
