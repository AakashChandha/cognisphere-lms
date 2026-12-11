"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Loader2, Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { PreviewMessage } from "@/components/shared/preview-message";

type PptxPreviewer = ReturnType<(typeof import("pptx-preview"))["init"]>;

const PPTX_MIN_HEIGHT = 240;
const PPTX_MIN_WIDTH = 320;
/** Give up on a hung render after this long and show an error instead of a spinner. */
const PPTX_RENDER_TIMEOUT_MS = 20_000;
const PPTX_NO_SLIDES_MESSAGE =
  "Preview unavailable: this PowerPoint file has no slides the viewer can read. Ask your tutor to re-upload it, ideally saved from PowerPoint or as a PDF.";

/** 16:9 until the deck's real slide ratio has been measured. */
const DEFAULT_SLIDE_RATIO = 9 / 16;

/**
 * Work out the pixel box the slide should be rendered into.
 *
 * The height is derived from the measured width and the deck's slide ratio,
 * so it never depends on an ancestor having a definite height (the lesson
 * page wraps the pane in a plain content-sized div). When the frame does have
 * its own definite height (the viewer dialog) the box is capped to it, and the
 * width is reduced so the whole slide still fits.
 */
function computePptxSize(width: number, availableHeight: number, viewportHeight: number, ratio: number) {
  // On a normal page the slide leaves room for the rest of it; full screen has nothing else to show.
  const share = document.fullscreenElement ? 1 : 0.75;
  let maxHeight = Math.max(PPTX_MIN_HEIGHT, Math.floor(viewportHeight * share));
  if (availableHeight > 40) maxHeight = Math.max(PPTX_MIN_HEIGHT, Math.min(maxHeight, Math.floor(availableHeight)));
  const naturalHeight = Math.max(PPTX_MIN_HEIGHT, Math.floor(width * ratio));
  const height = Math.min(maxHeight, naturalHeight);
  const fittedWidth = naturalHeight > height ? Math.floor(height / ratio) : Math.floor(width);
  return { width: Math.max(PPTX_MIN_WIDTH, fittedWidth), height };
}

export function PptxPreviewPane({
  buffer,
  onReachedLastSlide,
}: {
  buffer: ArrayBuffer;
  /** Fired once the deck's final slide is on screen (however it was reached). */
  onReachedLastSlide?: () => void;
}) {
  const { ref: fullscreenRef, isActive: isFullscreen, isSupported: canFullscreen, toggle: toggleFullscreen } =
    useFullscreen<HTMLDivElement>();
  const frameRef = React.useRef<HTMLDivElement>(null);
  const hostRef = React.useRef<HTMLDivElement>(null);
  const previewerRef = React.useRef<PptxPreviewer | null>(null);
  const slideIndexRef = React.useRef(0);
  const [error, setError] = React.useState<string | null>(null);
  const [isRendering, setIsRendering] = React.useState(true);
  const [slideIndex, setSlideIndex] = React.useState(0);
  const [slideCount, setSlideCount] = React.useState(0);
  React.useEffect(() => {
    const frameElement = frameRef.current;
    const hostElement = hostRef.current;
    if (!frameElement || !hostElement) return;
    const frame: HTMLDivElement = frameElement;
    const host: HTMLDivElement = hostElement;

    let disposed = false;
    let renderToken = 0;
    let lastSize = "";
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    // Learned from the first render; null until then.
    let slideRatio: number | null = null;
    let lastMeasure = { width: 0, availableHeight: 0 };

    function clearWatchdog() {
      if (watchdog) clearTimeout(watchdog);
      watchdog = null;
    }

    async function mount(width: number, height: number) {
      const sizeKey = `${width}x${height}`;
      if (sizeKey === lastSize && previewerRef.current) return;
      lastSize = sizeKey;

      const token = ++renderToken;
      const resumeAt = slideIndexRef.current;
      setIsRendering(true);
      setError(null);
      host.innerHTML = "";
      previewerRef.current?.destroy();
      previewerRef.current = null;

      clearWatchdog();
      watchdog = setTimeout(() => {
        if (disposed || token !== renderToken) return;
        renderToken++; // invalidate the hung render so a late result is ignored
        host.innerHTML = "";
        setError("Unable to render this PowerPoint file in the browser. (Rendering timed out.)");
        setIsRendering(false);
      }, PPTX_RENDER_TIMEOUT_MS);

      try {
        const { init } = await import("pptx-preview");
        if (disposed || token !== renderToken) return;

        const previewer = init(host, { width, height, mode: "slide" });
        await previewer.preview(buffer);
        if (disposed || token !== renderToken) {
          previewer.destroy();
          return;
        }

        // Hide the library's built-in chrome; we render our own Prev/Next bar.
        host
          .querySelectorAll(".pptx-preview-wrapper-next, .pptx-preview-wrapper-pagination")
          .forEach((el) => el.remove());

        const count = previewer.slideCount ?? 0;
        if (count === 0) {
          previewer.destroy();
          host.innerHTML = "";
          setError(PPTX_NO_SLIDES_MESSAGE);
          return;
        }

        // The library scales the slide to the box width and keeps the deck's
        // own aspect ratio (4:3 decks are taller than 16:9). Learn that ratio
        // once, and if the box we guessed does not fit it, re-render in a box
        // that does. This runs at most once per file.
        if (slideRatio === null) {
          const slide = host.querySelector<HTMLElement>(".pptx-preview-slide-wrapper");
          const slideWidth = slide?.offsetWidth ?? 0;
          const slideHeight = slide?.offsetHeight ?? 0;
          slideRatio = slideWidth > 0 && slideHeight > 0 ? slideHeight / slideWidth : DEFAULT_SLIDE_RATIO;
          const fitted = computePptxSize(
            lastMeasure.width,
            lastMeasure.availableHeight,
            window.innerHeight,
            slideRatio,
          );
          if (Math.abs(fitted.width - width) > 2 || Math.abs(fitted.height - height) > 2) {
            previewer.destroy();
            host.innerHTML = "";
            host.style.height = `${fitted.height}px`;
            void mount(fitted.width, fitted.height);
            return;
          }
        }

        const safeIndex = Math.min(Math.max(resumeAt, 0), count - 1);
        if (safeIndex > 0) {
          previewer.renderSingleSlide(safeIndex);
        }

        previewerRef.current = previewer;
        slideIndexRef.current = previewer.currentIndex;
        setSlideCount(count);
        setSlideIndex(previewer.currentIndex);
      } catch (err) {
        if (!disposed && token === renderToken) {
          // pptx-preview swallows its loader errors and then throws on an empty
          // slide list (e.g. "reading 'background'"), so the message is never
          // useful to a learner: show the no-slides text and keep the detail for us.
          console.error("pptx-preview failed", err);
          host.innerHTML = "";
          setError(PPTX_NO_SLIDES_MESSAGE);
        }
      } finally {
        if (!disposed && token === renderToken) {
          clearWatchdog();
          setIsRendering(false);
        }
      }
    }

    const measureAndMount = () => {
      const width = frame.clientWidth;
      if (width < 40) return;

      // Collapse the host for one synchronous layout so the frame reports the
      // height its *ancestors* give it, not the height the host itself adds.
      // A content-sized frame (lesson page) collapses to ~0; a frame inside a
      // fixed-height flex column (viewer dialog) keeps its real height.
      const previousHeight = host.style.height;
      host.style.height = "0px";
      const availableHeight = frame.clientHeight;
      host.style.height = previousHeight;

      lastMeasure = { width, availableHeight };
      const size = computePptxSize(width, availableHeight, window.innerHeight, slideRatio ?? DEFAULT_SLIDE_RATIO);
      host.style.height = `${size.height}px`;
      void mount(size.width, size.height);
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let firstObservation = true;
    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      // ResizeObserver delivers an initial observation on observe(); mount
      // straight away on that one, debounce the rest.
      if (firstObservation) {
        firstObservation = false;
        measureAndMount();
        return;
      }
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!disposed) measureAndMount();
      }, 180);
    });
    resizeObserver.observe(frame);

    return () => {
      disposed = true;
      clearWatchdog();
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      previewerRef.current?.destroy();
      previewerRef.current = null;
      host.innerHTML = "";
      host.style.height = "";
    };
  }, [buffer]);

  const goToPrevious = React.useCallback(() => {
    const previewer = previewerRef.current;
    if (!previewer || previewer.slideCount <= 1) return;
    previewer.renderPreSlide();
    slideIndexRef.current = previewer.currentIndex;
    setSlideIndex(previewer.currentIndex);
  }, []);

  const goToNext = React.useCallback(() => {
    const previewer = previewerRef.current;
    if (!previewer || previewer.slideCount <= 1) return;
    previewer.renderNextSlide();
    slideIndexRef.current = previewer.currentIndex;
    setSlideIndex(previewer.currentIndex);
  }, []);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      const previewer = previewerRef.current;
      if (!previewer || previewer.slideCount <= 1) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToPrevious();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goToNext();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToNext, goToPrevious]);

  // Reaching the final slide — by Next or by the keyboard — means the student
  // has been through the whole deck. Every route sets `slideIndex`, so watching
  // it covers all of them (including a one-slide deck, which is complete as soon
  // as it renders).
  const lastSlideReached = slideCount > 0 && slideIndex >= slideCount - 1;
  React.useEffect(() => {
    if (lastSlideReached) onReachedLastSlide?.();
  }, [lastSlideReached, onReachedLastSlide]);

  if (error) return <PreviewMessage message={error} />;

  return (
    <div ref={fullscreenRef} className="flex h-full flex-col bg-background">
      {canFullscreen ? (
        <div className="flex items-center border-b border-border bg-background px-3 py-2">
          <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
            {isFullscreen ? "Exit full screen" : "Full screen"}
          </Button>
        </div>
      ) : null}

      {/* The frame only supplies width (and height when an ancestor fixes it);
          the host gets an explicit pixel height from the effect, so the pane
          renders even inside a content-sized wrapper. */}
      <div ref={frameRef} className="relative min-h-0 flex-1 overflow-hidden bg-muted/30">
        {isRendering ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : null}
        {/* pptx-preview sets a unitless background-size ("960 540") that browsers
            drop, so picture backgrounds show at full size, cropped to a corner. */}
        <div
          ref={hostRef}
          className="w-full [&>div]:mx-auto [&_.slide-background]:[background-size:100%_100%]"
          style={{ height: PPTX_MIN_HEIGHT }}
        />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-background px-3 py-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={goToPrevious}
          disabled={isRendering || slideCount <= 1}
          aria-label="Previous slide"
        >
          <ChevronLeft className="size-4" />
          Previous
        </Button>

        <p className="text-sm tabular-nums text-muted-foreground">
          {slideCount > 0 ? `Slide ${slideIndex + 1} of ${slideCount}` : "Preparing slides…"}
        </p>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={goToNext}
          disabled={isRendering || slideCount <= 1}
          aria-label="Next slide"
        >
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
