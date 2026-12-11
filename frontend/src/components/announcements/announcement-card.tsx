import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { AudienceBadge } from "@/components/shared/status-badge";
import { formatDateTime } from "@/lib/utils/format";
import type { Announcement } from "@/types/announcement";

/** One announcement; `actions` (edit, delete) sit beside the audience badge. */
export function AnnouncementCard({ announcement, actions }: { announcement: Announcement; actions?: React.ReactNode }) {
  const badge = <AudienceBadge audience={announcement.audience} />;

  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium text-foreground">{announcement.title}</h3>
          {actions ? (
            <div className="flex items-center gap-2">
              {badge}
              {actions}
            </div>
          ) : (
            badge
          )}
        </div>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{announcement.content}</p>
        <p className="text-xs text-muted-foreground">
          {announcement.authorName}
          {announcement.courseTitle ? ` · ${announcement.courseTitle}` : ""} ·{" "}
          {formatDateTime(announcement.createdAt)}
        </p>
      </CardContent>
    </Card>
  );
}
