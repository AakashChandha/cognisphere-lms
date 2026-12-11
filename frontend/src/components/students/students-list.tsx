"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { ActiveStatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { studentsApi } from "@/lib/api/students.api";
import { tutorsApi } from "@/lib/api/tutors.api";
import { formatDate, getInitials, pluralize } from "@/lib/utils/format";
import type { PaginationQuery } from "@/types/api";
import type { StaffRole } from "@/types/auth";
import type { Student } from "@/types/people";

const STUDENT_COLUMN: DataTableColumn<Student> = {
  id: "student",
  header: "Student",
  cell: (student) => (
    <div className="flex items-center gap-3">
      <Avatar size="sm">
        <AvatarFallback>{getInitials(student.firstName, student.lastName)}</AvatarFallback>
      </Avatar>
      <div>
        <p className="font-medium text-foreground">
          {student.firstName} {student.lastName}
        </p>
        <p className="text-xs text-muted-foreground">{student.email}</p>
      </div>
    </div>
  ),
};

const JOINED_COLUMN: DataTableColumn<Student> = {
  id: "joined",
  header: "Joined",
  cell: (student) => formatDate(student.createdAt),
};

const ROLE_CONFIG = {
  // Admins see every student, with account status.
  master: {
    list: (params: PaginationQuery) => studentsApi.listForMaster(params),
    title: "Students",
    description: "Everyone who learns. Click a student to see how far they have got. Accounts are managed under Users.",
    emptyTitle: "No students found",
    emptyDescription: undefined,
    columns: [
      STUDENT_COLUMN,
      { id: "courses", header: "Enrolled courses", cell: (student) => student.enrolledCoursesCount },
      { id: "status", header: "Status", cell: (student) => <ActiveStatusBadge isActive={student.isActive} /> },
      JOINED_COLUMN,
    ] satisfies DataTableColumn<Student>[],
  },
  // Tutors see only students enrolled in their own courses.
  tutor: {
    list: (params: PaginationQuery) => tutorsApi.listStudents(params),
    title: "My students",
    description: "Students enrolled across your courses. Click one to see how far they have got.",
    emptyTitle: "No students yet",
    emptyDescription: "Students appear here once you enrol them in one of your courses.",
    columns: [
      STUDENT_COLUMN,
      { id: "courses", header: "Enrolled in", cell: (student) => pluralize(student.enrolledCoursesCount, "course") },
      JOINED_COLUMN,
    ] satisfies DataTableColumn<Student>[],
  },
};

export function StudentsList({ role }: { role: StaffRole }) {
  const config = ROLE_CONFIG[role];
  const router = useRouter();
  const { page, pageSize, search, setPage, setPageSize, setSearch } = usePaginationState();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [role, "students", { page, pageSize, search }],
    queryFn: () => config.list({ page, pageSize, search }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={config.title} description={config.description} />
      <SearchInput value={search} onChange={setSearch} placeholder="Search students by name or email" />

      <DataTable
        columns={config.columns}
        data={data?.items ?? []}
        rowKey={(student) => student.id}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        emptyTitle={search ? "No students found" : config.emptyTitle}
        emptyDescription={search ? undefined : config.emptyDescription}
        onRowClick={(student) => router.push(`/${role}/students/${student.id}`)}
        rowAriaLabel={(student) => `View ${student.firstName} ${student.lastName}'s progress`}
      />

      {data ? <PaginationControls meta={data.meta} onPageChange={setPage} onPageSizeChange={setPageSize} /> : null}
    </div>
  );
}
