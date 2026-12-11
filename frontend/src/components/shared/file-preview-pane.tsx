"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { sanitizePptx } from "@/components/shared/pptx-sanitize";
import { PptxPreviewPane } from "@/components/shared/pptx-preview-pane";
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
 * The native PDF viewer runs in a cross-origin iframe, so the page the student
 * is on cannot be read. Instead they confirm by hand, and the confirmation
 * only wakes up once the document has been open for this long.
 */
const PDF_MIN_OPEN_MS = 20_000;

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
  const alreadyKnown = file.isViewed === true || reportedFileIds.has(file.id);
  const [reported, setReported] = React.useState(enabled && alreadyKnown);
  const onViewedRef = React.useRef(onViewed);

  React.useEffect(() => {
    onViewedRef.current = onViewed;
  }, [onViewed]);

  const report = React.useCallback(() => {
    if (!enabled || reportedFileIds.has(file.id)) return;
    reportedFileIds.add(file.id);
    setReported(true);
    void studentFilesApi
      .markViewed(file.id)
      .then((result) => onViewedRef.current?.(result))
      .catch(() => {
        // Offline or a transient 5xx: forget it so a later attempt can retry.
        reportedFileIds.delete(file.id);
        setReported(false);
      });
  }, [enabled, file.id]);

  return { reported, report };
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
  // PDF and video get a signed same-origin URL the browser streams directly
  // (Range requests, no full download). PPTX is rendered client-side from
  // bytes, so it is still fetched as a blob.
  const [streamUrl, setStreamUrl] = React.useState<string | null>(null);
  const [arrayBuffer, setArrayBuffer] = React.useState<ArrayBuffer | null>(null);
  const [isLoading, setIsLoading] = React.useState(previewKind !== null);
  const [error, setError] = React.useState<string | null>(null);
  const { reported, report } = useViewReporter(file, trackViewing, onViewed);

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
        if (previewKind === "pptx") {
          const bytes = await fetchPreviewBytes(file, controller.signal);
          // Drop dangling [Content_Types] overrides that crash pptx-preview
          // (common in PptxGenJS decks).
          const cleaned = await sanitizePptx(bytes);
          if (cancelled) return;
          setArrayBuffer(cleaned);
        } else {
          const { url } = await getFileStreamUrl(file);
          if (cancelled) return;
          setStreamUrl(url);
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

  if (previewKind === "pdf" && streamUrl) {
    return (
      <PdfPreviewPane
        src={streamUrl}
        title={file.originalName}
        showConfirmation={trackViewing}
        confirmed={reported}
        onConfirm={report}
      />
    );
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

/**
 * The PDF is shown by the browser's own viewer inside an iframe with
 * `#toolbar=0`, which hides download and print. That iframe is cross-origin,
 * so the page number cannot be read and "reached the last page" cannot be
 * detected. Rather than pretend, the student confirms, and the confirmation
 * only becomes available once the document has been open for a sensible while.
 */
function PdfPreviewPane({
  src,
  title,
  showConfirmation,
  confirmed,
  onConfirm,
}: {
  src: string;
  title: string;
  showConfirmation: boolean;
  confirmed: boolean;
  onConfirm: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = React.useState(() =>
    showConfirmation ? Math.ceil(PDF_MIN_OPEN_MS / 1000) : 0,
  );

  React.useEffect(() => {
    if (!showConfirmation || confirmed) return;
    const opened = Date.now();
    const tick = setInterval(() => {
      const remaining = Math.ceil((PDF_MIN_OPEN_MS - (Date.now() - opened)) / 1000);
      setSecondsLeft(remaining > 0 ? remaining : 0);
      if (remaining <= 0) clearInterval(tick);
    }, 1000);
    return () => clearInterval(tick);
  }, [showConfirmation, confirmed]);

  const frame = (
    <iframe
      title={title}
      src={`${src}#toolbar=0`}
      className="h-full min-h-[60vh] w-full border-0 sm:min-h-[70vh]"
    />
  );

  if (!showConfirmation) return frame;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">{frame}</div>
      <div className="flex flex-col gap-2 border-t border-border bg-background px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground sm:text-sm">
          {confirmed
            ? "Marked as read. It counts towards completing this lesson."
            : secondsLeft > 0
              ? `Read to the end, then confirm below (available in ${secondsLeft}s).`
              : "Scrolled to the end? Confirm so this document counts as complete."}
        </p>
        {confirmed ? (
          <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-4" /> Finished
          </span>
        ) : (
          <Button size="sm" onClick={onConfirm} disabled={secondsLeft > 0} className="shrink-0">
            <CheckCircle2 className="size-4" />
            I&apos;ve finished reading this
          </Button>
        )}
      </div>
    </div>
  );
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
    <div className="flex h-full max-h-[75dvh] min-h-[40vh] items-center justify-center bg-black sm:min-h-[60vh]">
      {/* preload="metadata" fetches only the header, so the first frame and
          duration appear without downloading the whole file. */}
      <video
        src={src}
        title={title}
        controls
        controlsList="nodownload"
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
        className="max-h-[75dvh] max-w-full object-contain"
      >
        Your browser does not support video playback.
      </video>
    </div>
  );
}
