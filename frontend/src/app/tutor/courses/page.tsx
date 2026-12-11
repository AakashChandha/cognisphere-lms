"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, MoreHorizontal, Pencil, UploadCloud, Archive, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CourseStatusBadge } from "@/components/shared/status-badge";
import { useCourseActions, type CourseAction } from "@/components/courses/use-course-actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { tutorCoursesApi } from "@/lib/api/courses.api";
import { formatDate, pluralize } from "@/lib/utils/format";
import { CourseStatus, type Course } from "@/types/course";

const STATUS_ITEMS: Record<string, string> = {
  ALL: "All statuses",
  [CourseStatus.DRAFT]: "Draft",
  [CourseStatus.PUBLISHED]: "Published",
  [CourseStatus.ARCHIVED]: "Archived",
  [CourseStatus.DEACTIVATED]: "Deactivated",
};

export default function TutorCoursesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { page, pageSize, search, setPage, setPageSize, setSearch } = usePaginationState();
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [pendingAction, setPendingAction] = React.useState<{ course: Course; type: CourseAction } | null>(null);

  const queryKey = ["tutor", "courses", { page, pageSize, search, statusFilter }];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      tutorCoursesApi.list({
        page,
        pageSize,
        search,
        status: statusFilter === "ALL" ? undefined : (statusFilter as CourseStatus),
      }),
  });

  const actionMutation = useCourseActions({
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["tutor", "courses"] }),
    onSettled: () => setPendingAction(null),
  });

  function renderActions(course: Course) {
    return (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for "${course.title}"`}>
                <MoreHorizontal className="size-4" />
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => router.push(`/tutor/courses/${course.id}`)}>
              <Pencil /> {course.status === CourseStatus.DEACTIVATED ? "View" : "Manage"}
            </DropdownMenuItem>
            {course.status === CourseStatus.DEACTIVATED ? (
              <DropdownMenuItem disabled>Deactivated by the admin</DropdownMenuItem>
            ) : null}
            {course.status !== CourseStatus.PUBLISHED && course.status !== CourseStatus.DEACTIVATED ? (
              <DropdownMenuItem
                disabled={course.lessonsCount === 0}
                onClick={() => setPendingAction({ course, type: "publish" })}
              >
                <UploadCloud /> {course.status === CourseStatus.ARCHIVED ? "Restore and publish" : "Publish"}
              </DropdownMenuItem>
            ) : null}
            {course.status !== CourseStatus.ARCHIVED && course.status !== CourseStatus.DEACTIVATED ? (
              <DropdownMenuItem onClick={() => setPendingAction({ course, type: "archive" })}>
                <Archive /> Archive
              </DropdownMenuItem>
            ) : null}
            {course.status !== CourseStatus.DEACTIVATED ? (
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setPendingAction({ course, type: "delete" })}
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
    );
  }

  const columns: DataTableColumn<Course>[] = [
    {
      id: "title",
      header: "Course",
      cell: (course) => (
        <Link href={`/tutor/courses/${course.id}`} className="font-medium text-foreground hover:underline">
          {course.title}
        </Link>
      ),
    },
    { id: "status", header: "Status", cell: (course) => <CourseStatusBadge status={course.status} /> },
    { id: "lessons", header: "Lessons", cell: (course) => course.lessonsCount },
    { id: "students", header: "Students", cell: (course) => course.enrollmentsCount },
    { id: "updated", header: "Last updated", cell: (course) => formatDate(course.updatedAt) },
    {
      id: "actions",
      header: "",
      headerClassName: "w-16",
      stopRowClick: true,
      cell: renderActions,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My courses"
        description="Create, publish and manage your courses."
        actions={
          <Button nativeButton={false} render={<Link href="/tutor/courses/new" />}>
            <Plus className="size-4" />
            New course
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Search courses..." />
        <FilterSelect items={STATUS_ITEMS} value={statusFilter} onChange={setStatusFilter} className="w-full sm:w-40" />
      </div>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(course) => course.id}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        emptyTitle={search || statusFilter !== "ALL" ? "No courses found" : "No courses yet"}
        emptyDescription={search || statusFilter !== "ALL" ? undefined : "Create your first course to get started."}
        onRowClick={(course) => router.push(`/tutor/courses/${course.id}`)}
        rowAriaLabel={(course) => `Open "${course.title}"`}
        renderCard={(course) => (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="truncate font-medium text-foreground">{course.title}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <CourseStatusBadge status={course.status} />
                <span>{pluralize(course.lessonsCount, "lesson")}</span>
                <span>·</span>
                <span>{pluralize(course.enrollmentsCount, "student")}</span>
              </div>
              <p className="text-xs text-muted-foreground">Updated {formatDate(course.updatedAt)}</p>
            </div>
            <div onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
              {renderActions(course)}
            </div>
          </div>
        )}
      />

      {data ? <PaginationControls meta={data.meta} onPageChange={setPage} onPageSizeChange={setPageSize} /> : null}

      <ConfirmDialog
        open={pendingAction?.type === "publish"}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction ? `Publish "${pendingAction.course.title}"?` : "Publish this course?"}
        description="Students you enrol will be able to open the course. You can unpublish at any time."
        confirmLabel="Publish"
        isLoading={actionMutation.isPending}
        onConfirm={() => {
          if (pendingAction) actionMutation.mutate({ action: "publish", courseId: pendingAction.course.id });
        }}
      />
      <ConfirmDialog
        open={pendingAction?.type === "archive"}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction ? `Archive "${pendingAction.course.title}"?` : "Archive this course?"}
        description="Archived courses are hidden from new enrolments but students already enrolled keep access."
        confirmLabel="Archive"
        isLoading={actionMutation.isPending}
        onConfirm={() => {
          if (pendingAction) actionMutation.mutate({ action: "archive", courseId: pendingAction.course.id });
        }}
      />
      <ConfirmDialog
        open={pendingAction?.type === "delete"}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction ? `Delete "${pendingAction.course.title}"?` : "Delete this course?"}
        description={
          pendingAction
            ? `This permanently deletes the course, its ${pluralize(pendingAction.course.lessonsCount, "lesson")} and files. ${pluralize(pendingAction.course.enrollmentsCount, "enrolled student")} will lose access. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete course"
        destructive
        isLoading={actionMutation.isPending}
        onConfirm={() => {
          if (pendingAction) actionMutation.mutate({ action: "delete", courseId: pendingAction.course.id });
        }}
      />
    </div>
  );
}
