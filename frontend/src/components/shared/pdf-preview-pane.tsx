"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ProtectedViewer } from "@/components/shared/protected-viewer";
import { PreviewMessage } from "@/components/shared/preview-message";

const PDF_ERROR_MESSAGE = "This PDF could not be shown in the browser. Ask your tutor to re-upload it.";

/** pdf.js only runs in the browser, so it and its worker are loaded on first use. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs;
}

/**
 * Shows a PDF one page at a time, drawn to a canvas. There is no text layer,
 * so nothing can be selected or copied, and the file never has a URL of its own.
 */
export function PdfPreviewPane({
  buffer,
  onReachedLastPage,
}: {
  buffer: ArrayBuffer;
  /** Fired once the final page is on screen. */
  onReachedLastPage?: () => void;
}) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = React.useState<PDFDocumentProxy | null>(null);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [width, setWidth] = React.useState(0);
  const [renderedKey, setRenderedKey] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const renderKey = `${pageIndex}:${width}`;

  React.useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    loadPdfjs()
      .then((pdfjs) => {
        if (cancelled) return null;
        // pdf.js moves the bytes to its worker and empties them, so it gets a copy.
        loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) });
        return loadingTask.promise;
      })
      .then((doc) => {
        if (doc && !cancelled) setPdf(doc);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("pdf.js failed to open the document", err);
        setError(PDF_ERROR_MESSAGE);
      });

    return () => {
      cancelled = true;
      // Also destroys the document and releases its worker.
      void loadingTask?.destroy();
    };
  }, [buffer]);

  React.useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => setWidth(frame.clientWidth));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas || width < 40) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    pdf
      .getPage(pageIndex + 1)
      .then((page) => {
        if (cancelled) return;
        // Fit the page to the frame's width, at the screen's pixel density so text stays sharp.
        const scale = (width / page.getViewport({ scale: 1 }).width) * window.devicePixelRatio;
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        task = page.render({ canvas, viewport });
        return task.promise;
      })
      .then(() => {
        if (!cancelled) setRenderedKey(renderKey);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("pdf.js failed to render a page", err);
        setError(PDF_ERROR_MESSAGE);
      });

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageIndex, width, renderKey]);

  const pageCount = pdf?.numPages ?? 0;
  const goTo = (delta: number) => {
    setPageIndex((index) => Math.min(Math.max(index + delta, 0), pageCount - 1));
    frameRef.current?.scrollTo({ top: 0 });
  };

  if (error) return <PreviewMessage message={error} />;

  const isRendering = !pdf || renderedKey !== renderKey;

  return (
    <ProtectedViewer
      pager={{
        index: pageIndex,
        count: pageCount,
        unit: "Page",
        busy: isRendering,
        onPrevious: () => goTo(-1),
        onNext: () => goTo(1),
        onReachedEnd: onReachedLastPage,
      }}
    >
      {/* The reserved scrollbar gutter keeps the width steady, so a tall page
          does not trigger a resize loop when its scrollbar appears. */}
      <div
        ref={frameRef}
        className="relative max-h-[75dvh] min-h-60 flex-1 overflow-y-auto bg-muted/30 [scrollbar-gutter:stable] [:fullscreen_&]:max-h-none"
      >
        {isRendering ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : null}
        <canvas ref={canvasRef} className="block h-auto w-full" />
      </div>
    </ProtectedViewer>
  );
}
