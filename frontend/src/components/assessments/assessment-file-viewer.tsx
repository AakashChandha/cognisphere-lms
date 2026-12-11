"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FilePreviewPane } from "@/components/shared/file-preview-pane";
import { formatFileSize } from "@/lib/utils/format";
import { saveBlob } from "@/lib/utils/save-blob";
import type { AssessmentFileRef } from "@/types/assessment";
import { fetchFileBlob } from "@/lib/api/course-files.api";
import { isWordFile } from "@/lib/api/assessments.api";
import { apiErrorMessage } from "@/types/api";

interface AssessmentFilePaneProps {
  file: AssessmentFileRef;
  /** Bearer-authenticated URL of the file's bytes. */
  url: string;
}

/**
 * View-only pane for question papers and submissions: a PDF opens in the
 * shared viewer. Word files are the exception: a browser cannot show them,
 * so they are handed over as a download.
 */
export function AssessmentFilePane({ file, url }: AssessmentFilePaneProps) {
  const [isSaving, setIsSaving] = React.useState(false);

  if (!isWordFile(file.originalName)) {
    return <FilePreviewPane file={{ ...file, downloadUrl: url }} />;
  }

  async function download() {
    setIsSaving(true);
    try {
      saveBlob(await fetchFileBlob(url), file.originalName);
    } catch (error) {
      toast.error(apiErrorMessage(error, "This file could not be downloaded."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex h-full min-h-40 items-center justify-center p-6">
      <Button onClick={() => void download()} disabled={isSaving}>
        Download {file.originalName}
      </Button>
    </div>
  );
}

interface AssessmentFileViewerDialogProps extends AssessmentFilePaneProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  description?: string;
}

export function AssessmentFileViewerDialog({
  open,
  onOpenChange,
  file,
  url,
  description,
}: AssessmentFileViewerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-dvh w-full max-w-full flex-col gap-3 rounded-none sm:h-[90vh] sm:max-w-[calc(100%-2rem)] sm:rounded-xl lg:max-w-6xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="truncate">{file.originalName}</DialogTitle>
          <DialogDescription>
            {description ?? formatFileSize(file.sizeBytes)}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-muted/30">
          {open ? (
            <AssessmentFilePane file={file} url={url} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
