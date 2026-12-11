"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { sanitizePptx } from "@/components/shared/pptx-sanitize";
import { PdfPreviewPane } from "@/components/shared/pdf-preview-pane";
import { PptxPreviewPane } from "@/components/shared/pptx-preview-pane";
import { ProtectedViewer } from "@/components/shared/protected-viewer";
import { PreviewMessage } from "@/components/shared/preview-message";
import { fetchPreviewBytes, getFileStreamUrl, studentFilesApi } from "@/lib/api/course-files.api";
import { getFilePreviewKind } from "@/lib/utils/file-preview";
import type { PreviewFile } from "@/types/course-file";
import type { FileViewedResult } from "@/types/lesson";
import { apiErrorMessage } from "@/types/api";

/**
 * Files already reported in this browser session. Keeps the call idempotent on
 * the client as well as the server, so re-opening a file costs nothing.
 */
const reportedFileIds = new Set<string>();

/** A video counts as watched at this share of its duration. */
const VIDEO_COMPLETE_RATIO = 0.95;

/**
 * Reports "the student reached the end of this file" exactly once, never
 * blocking or interrupting the UI: a failure is swallowed and simply leaves the
 * file open to being reported again later.
 */
function useViewReporter(
  file: PreviewFile,
  enabled: boolean,
  onViewed: ((result: FileViewedResult) => void) | undefined,
) {
  const onViewedRef = React.useRef(onViewed);

  React.useEffect(() => {
    onViewedRef.current = onViewed;
  }, [onViewed]);

  const report = React.useCallback(() => {
    if (!enabled || reportedFileIds.has(file.id)) return;
    reportedFileIds.add(file.id);
    void studentFilesApi
      .markViewed(file.id)
      .then((result) => onViewedRef.current?.(result))
      .catch(() => {
        // Offline or a transient 5xx: forget it so a later attempt can retry.
        reportedFileIds.delete(file.id);
      });
  }, [enabled, file.id]);

  return report;
}

interface FilePreviewPaneProps {
  file: PreviewFile;
  /** Fired when a video plays to the end (used to auto-complete a lesson). */
  onVideoEnded?: () => void;
  /**
   * Student mode: record progress through the file with
   * `POST /student/files/:id/viewed` when its end is reached.
   */
  trackViewing?: boolean;
  /** Called once the server has accepted the view. */
  onViewed?: (result: FileViewedResult) => void;
}

export function FilePreviewPane({ file, onVideoEnded, trackViewing = false, onViewed }: FilePreviewPaneProps) {
  const previewKind = getFilePreviewKind(file.mimeType, file.originalName);
  // Video gets a signed same-origin URL the browser streams directly (Range
  // requests, no full download). PDF and PPTX are drawn here from bytes
  // fetched with the Bearer token, so they never have a URL of their own.
  const [streamUrl, setStreamUrl] = React.useState<string | null>(null);
  const [arrayBuffer, setArrayBuffer] = React.useState<ArrayBuffer | null>(null);
  const [isLoading, setIsLoading] = React.useState(previewKind !== null);
  const [error, setError] = React.useState<string | null>(null);
  const report = useViewReporter(file, trackViewing, onViewed);

  React.useEffect(() => {
    let cancelled = false;
    // Closing the viewer cancels a large deck download still in flight.
    const controller = new AbortController();

    async function load() {
      if (!previewKind) return;

      setIsLoading(true);
      setError(null);
      setStreamUrl(null);
      setArrayBuffer(null);

      try {
        if (previewKind === "video") {
          const { url } = await getFileStreamUrl(file);
          if (cancelled) return;
          setStreamUrl(url);
        } else {
          const bytes = await fetchPreviewBytes(file, controller.signal);
          // Drop dangling [Content_Types] overrides that crash pptx-preview
          // (common in PptxGenJS decks).
          const ready = previewKind === "pptx" ? await sanitizePptx(bytes) : bytes;
          if (cancelled) return;
          setArrayBuffer(ready);
        }
      } catch (err) {
        if (!cancelled) {
          setError(apiErrorMessage(err, "Failed to load this file"));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
    // Keyed on the id: a refetched lesson hands over a new `file` object for the
    // same file, and reloading it would send the deck back to slide 1.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id, previewKind]);

  if (!previewKind) {
    return (
      <PreviewMessage message="This file type cannot be viewed in the browser. PDF, PPTX and MP4 video are supported." />
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-full min-h-96 flex-col gap-3 p-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="min-h-80 flex-1 w-full" />
      </div>
    );
  }

  if (error) return <PreviewMessage message={error} />;

  if (previewKind === "pdf" && arrayBuffer) {
    return <PdfPreviewPane buffer={arrayBuffer} onReachedLastPage={report} />;
  }

  if (previewKind === "video" && streamUrl) {
    return (
      <VideoPreviewPane
        src={streamUrl}
        title={file.originalName}
        onEnded={() => {
          report();
          onVideoEnded?.();
        }}
        onMostlyWatched={report}
      />
    );
  }

  if (previewKind === "pptx" && arrayBuffer) {
    return <PptxPreviewPane buffer={arrayBuffer} onReachedLastSlide={report} />;
  }

  return <PreviewMessage message="The file could not be prepared for preview." />;
}

function VideoPreviewPane({
  src,
  title,
  onEnded,
  onMostlyWatched,
}: {
  src: string;
  title: string;
  onEnded?: () => void;
  onMostlyWatched?: () => void;
}) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <PreviewMessage message="This video could not be played. It may use a codec the browser does not support; ask your tutor to re-upload it as MP4 (H.264/AAC)." />
    );
  }

  return (
    <ProtectedViewer>
      <div className="flex max-h-[75dvh] min-h-[40vh] flex-1 items-center justify-center bg-black sm:min-h-[60vh] [:fullscreen_&]:max-h-none">
        {/* preload="metadata" fetches only the header, so the first frame and
            duration appear without downloading the whole file. The player's own
            full-screen button is hidden: the frame's button keeps the watermark. */}
        <video
          src={src}
          title={title}
          controls
          controlsList="nodownload nofullscreen"
          disablePictureInPicture
          preload="metadata"
          playsInline
          onError={() => setFailed(true)}
          onEnded={onEnded}
          // Counts as watched at 95%: nobody sits through the end credits, and
          // `ended` never fires if the student closes the tab a second early.
          onTimeUpdate={
            onMostlyWatched
              ? (event) => {
                  const video = event.currentTarget;
                  if (video.duration > 0 && video.currentTime / video.duration >= VIDEO_COMPLETE_RATIO) {
                    onMostlyWatched();
                  }
                }
              : undefined
          }
          className="max-h-[75dvh] max-w-full object-contain [:fullscreen_&]:max-h-full"
        >
          Your browser does not support video playback.
        </video>
      </div>
    </ProtectedViewer>
  );
}
