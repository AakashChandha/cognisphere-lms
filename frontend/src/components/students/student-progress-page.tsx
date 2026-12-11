"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/shared/error-state";
import { FullPageSpinner } from "@/components/shared/full-page-spinner";
import { StudentProgressView } from "@/components/students/student-progress-view";
import { studentsApi } from "@/lib/api/students.api";
import { tutorsApi } from "@/lib/api/tutors.api";
import { ApiError } from "@/types/api";
import type { StaffRole } from "@/types/auth";

const ROLE_CONFIG = {
  // Every course, unscoped.
  master: {
    get: (studentId: string) => studentsApi.getForMaster(studentId),
    notFound: "That student account no longer exists.",
  },
  // The tutor's own courses only.
  tutor: {
    get: (studentId: string) => tutorsApi.getStudent(studentId),
    notFound: "This student is not enrolled in any of your courses, or their account no longer exists.",
  },
};

/** How far the student in the URL has got. */
export function StudentProgressPage({ role }: { role: StaffRole }) {
  const config = ROLE_CONFIG[role];
  const params = useParams<{ id: string }>();
  const studentId = params.id;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [role, "students", studentId],
    queryFn: () => config.get(studentId),
  });

  if (isLoading) return <FullPageSpinner label="Loading progress..." />;

  if (isError || !data) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <ErrorState
        title={notFound ? "Student not found" : "Couldn't load this student"}
        description={notFound ? config.notFound : "Their progress didn't load. Check your connection and try again."}
        onRetry={notFound ? undefined : () => void refetch()}
      />
    );
  }

  return <StudentProgressView detail={data} role={role} />;
}
