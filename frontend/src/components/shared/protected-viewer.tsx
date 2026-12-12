"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFullscreen } from "@/hooks/use-fullscreen";

interface Pager {
  /** Zero-based position of what is on screen. */
  index: number;
  count: number;
  /** What one step is called, e.g. "Slide" or "Page". */
  unit: string;
  busy: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** Fired once the last item is on screen, however it was reached. */
  onReachedEnd?: () => void;
  /** Extra controls shown beside the position, e.g. slide narration. */
  controls?: React.ReactNode;
}

/**
 * The frame every course-material viewer sits in: a full-screen button, an
 * optional Previous/Next bar with arrow keys, and the copy deterrents (no
 * right-click menu, no text selection, nothing when printed).
 */
export function ProtectedViewer({ pager, children }: { pager?: Pager; children: React.ReactNode }) {
  const { ref, isActive, isSupported, toggle } = useFullscreen<HTMLDivElement>();
  const canPage = !!pager && !pager.busy && pager.count > 1;
  const reachedEnd = !!pager && pager.count > 0 && pager.index >= pager.count - 1;

  // The latest handlers, so the key listener is not re-attached on every render.
  const pagerRef = React.useRef(pager);
  React.useEffect(() => {
    pagerRef.current = pager;
  });

  React.useEffect(() => {
    if (!canPage) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        pagerRef.current?.onPrevious();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        pagerRef.current?.onNext();
      }
    }
    // Capture phase: dialogs stop arrow keys from bubbling up to the window.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [canPage]);

  React.useEffect(() => {
    if (reachedEnd) pagerRef.current?.onReachedEnd?.();
  }, [reachedEnd]);

  return (
    <div
      ref={ref}
      onContextMenu={(event) => event.preventDefault()}
      className="relative flex h-full select-none flex-col bg-background print:hidden"
    >
      {isSupported ? (
        <div className="flex items-center border-b border-border bg-background px-3 py-2">
          <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={toggle}>
            {isActive ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
            {isActive ? "Exit full screen" : "Full screen"}
          </Button>
        </div>
      ) : null}

      {children}

      {pager ? (
        <div className="flex items-center justify-between gap-3 border-t border-border bg-background px-3 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={pager.onPrevious}
            disabled={!canPage}
            aria-label={`Previous ${pager.unit.toLowerCase()}`}
          >
            <ChevronLeft className="size-4" />
            Previous
          </Button>

          <div className="flex items-center gap-2">
            <p className="text-sm tabular-nums text-muted-foreground">
              {pager.count > 0
                ? `${pager.unit} ${pager.index + 1} of ${pager.count}`
                : `Preparing ${pager.unit.toLowerCase()}s…`}
            </p>
            {pager.controls}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={pager.onNext}
            disabled={!canPage}
            aria-label={`Next ${pager.unit.toLowerCase()}`}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
