"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Megaphone, Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AnnouncementFormDialog,
  type AnnouncementFormValues,
} from "@/components/announcements/announcement-form-dialog";
import { AnnouncementCard } from "@/components/announcements/announcement-card";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth/auth-context";
import { announcementsApi } from "@/lib/api/announcements.api";
import { masterCoursesApi, tutorCoursesApi } from "@/lib/api/courses.api";
import { AnnouncementAudience, type Announcement } from "@/types/announcement";
import { apiErrorMessage } from "@/types/api";
import type { StaffRole } from "@/types/auth";

const ROLE_CONFIG = {
  // Admins manage every announcement and can address tutors too.
  master: {
    coursesApi: masterCoursesApi,
    description: "Broadcast system-wide updates or manage announcements from any tutor.",
    emptyDescription: undefined,
    audienceOptions: undefined,
  },
  // Tutors manage only their own and speak to students.
  tutor: {
    coursesApi: tutorCoursesApi,
    description: "Post updates for your students or view announcements relevant to you.",
    emptyDescription: "Post your first announcement.",
    audienceOptions: [AnnouncementAudience.ALL, AnnouncementAudience.STUDENTS],
  },
};

export function AnnouncementsManager({ role }: { role: StaffRole }) {
  const config = ROLE_CONFIG[role];
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { page, pageSize, search, setPage, setPageSize, setSearch } = usePaginationState();
  const [formState, setFormState] = React.useState<{ open: boolean; announcement: Announcement | null }>({
    open: false,
    announcement: null,
  });
  const [deleteTarget, setDeleteTarget] = React.useState<Announcement | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["announcements", { page, pageSize, search }],
    queryFn: () => announcementsApi.list({ page, pageSize, search }),
  });

  const coursesQuery = useQuery({
    queryKey: [role, "courses", "all-for-select"],
    queryFn: () => config.coursesApi.list({ pageSize: 100 }),
  });

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["announcements"] });
  }

  const createMutation = useMutation({
    mutationFn: (values: AnnouncementFormValues) => announcementsApi.create(values),
    onSuccess: () => {
      toast.success("Announcement posted");
      setFormState({ open: false, announcement: null });
      invalidate();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Failed to post announcement")),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...values }: AnnouncementFormValues & { id: string }) =>
      announcementsApi.update(id, values),
    onSuccess: () => {
      toast.success("Announcement updated");
      setFormState({ open: false, announcement: null });
      invalidate();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Failed to update announcement")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => announcementsApi.remove(id),
    onSuccess: () => {
      toast.success("Announcement deleted");
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Failed to delete announcement")),
  });

  function handleSubmit(values: AnnouncementFormValues) {
    if (formState.announcement) {
      updateMutation.mutate({ ...values, id: formState.announcement.id });
    } else {
      createMutation.mutate(values);
    }
  }

  const courseOptions = coursesQuery.data?.items.map((c) => ({ id: c.id, title: c.title })) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description={config.description}
        actions={
          <Button size="sm" onClick={() => setFormState({ open: true, announcement: null })}>
            <Plus className="size-3.5" />
            New announcement
          </Button>
        }
      />
      <SearchInput value={search} onChange={setSearch} placeholder="Search announcements..." />

      {isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : data!.items.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={search ? "No announcements found" : "No announcements yet"}
          description={search ? "Try a different search term." : config.emptyDescription}
        />
      ) : (
        <>
          <div className="space-y-3">
            {data!.items.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
                actions={
                  role === "master" || announcement.authorId === user?.id ? (
                    <>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Edit "${announcement.title}"`}
                        onClick={() => setFormState({ open: true, announcement })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Delete "${announcement.title}"`}
                        onClick={() => setDeleteTarget(announcement)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </>
                  ) : undefined
                }
              />
            ))}
          </div>
          <PaginationControls meta={data!.meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </>
      )}

      <AnnouncementFormDialog
        open={formState.open}
        onOpenChange={(open) => setFormState((s) => ({ ...s, open }))}
        announcement={formState.announcement}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
        courses={courseOptions}
        audienceOptions={config.audienceOptions}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : "Delete this announcement?"}
        description="It disappears for everyone who could see it. This cannot be undone."
        confirmLabel="Delete announcement"
        destructive
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
