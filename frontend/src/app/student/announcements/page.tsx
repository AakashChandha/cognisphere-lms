"use client";

import { useQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { AnnouncementCard } from "@/components/announcements/announcement-card";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { announcementsApi } from "@/lib/api/announcements.api";

export default function StudentAnnouncementsPage() {
  const { page, pageSize, search, setPage, setPageSize, setSearch } = usePaginationState();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["announcements", { page, pageSize, search }],
    queryFn: () => announcementsApi.list({ page, pageSize, search }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Announcements" description="Updates from your tutors and administrators." />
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
          description={search ? "Try a different search term." : undefined}
        />
      ) : (
        <>
          <div className="space-y-3">
            {data!.items.map((announcement) => (
              <AnnouncementCard key={announcement.id} announcement={announcement} />
            ))}
          </div>
          <PaginationControls meta={data!.meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </>
      )}
    </div>
  );
}
