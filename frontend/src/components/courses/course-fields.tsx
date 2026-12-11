"use client";

import * as React from "react";
import { ImagePlus, Loader2, Lock, Trash2, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type { CourseProgressionMode } from "@/types/course";

/** Matches the API: `image/jpeg|png|webp`, at most 5 MB. */
const COVER_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const COVER_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
const COVER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Returns an error message, or null when the file is a usable cover image. */
function validateCoverImage(file: File): string | null {
  if (!COVER_IMAGE_TYPES.includes(file.type)) {
    return "Choose a JPEG, PNG or WebP image.";
  }
  if (file.size > COVER_IMAGE_MAX_BYTES) {
    return `That image is ${formatFileSize(file.size)}; the limit is ${formatFileSize(COVER_IMAGE_MAX_BYTES)}.`;
  }
  return null;
}

/**
 * Two plain-language options rather than the enum names. Shared with the course
 * editor so create and edit read identically.
 */
export function ProgressionModeField({
  value,
  onChange,
  name,
  disabled = false,
}: {
  value: CourseProgressionMode;
  onChange: (value: CourseProgressionMode) => void;
  /** Radio group name; must be unique on the page. */
  name: string;
  disabled?: boolean;
}) {
  const options: {
    value: CourseProgressionMode;
    icon: typeof Unlock;
    title: string;
    description: string;
  }[] = [
    {
      value: "FREE",
      icon: Unlock,
      title: "Students can move freely between lessons",
      description: "Anyone enrolled can open any lesson, in any order, as often as they like.",
    },
    {
      value: "SEQUENTIAL",
      icon: Lock,
      title: "Students must finish each lesson before the next unlocks",
      description:
        "A lesson stays locked until every earlier one is finished — every file read, watched or heard to the end.",
    },
  ];

  return (
    <div className="grid gap-2">
      {options.map((option) => {
        const checked = value === option.value;
        const Icon = option.icon;
        return (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
              checked ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <span className="min-w-0 space-y-0.5">
              <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                {option.title}
              </span>
              <span className="block text-xs text-muted-foreground">{option.description}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

/**
 * Cover image upload with a live preview. The caller decides what "chosen"
 * means: the create form keeps the file until the course exists, while the
 * editor uploads it straight away.
 */
export function CoverImagePicker({
  previewUrl,
  onFileChosen,
  onRemove,
  disabled = false,
  isBusy = false,
}: {
  previewUrl: string | null;
  onFileChosen: (file: File) => void;
  onRemove: () => void;
  disabled?: boolean;
  isBusy?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string | null>(null);

  function choose(file: File) {
    const message = validateCoverImage(file);
    setError(message);
    if (!message) onFileChosen(file);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted sm:w-56">
          {previewUrl ? (
            // The URL can be an object URL, an uploaded file or a pasted link.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Course cover preview" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-8 text-muted-foreground/60" />
          )}
          {isBusy ? (
            <div className="absolute inset-0 flex items-center justify-center bg-background/60">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled || isBusy}
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus className="size-3.5" />
              {previewUrl ? "Replace image" : "Upload image"}
            </Button>
            {previewUrl ? (
              <Button type="button" size="sm" variant="ghost" disabled={disabled || isBusy} onClick={onRemove}>
                <Trash2 className="size-3.5 text-destructive" />
                Remove
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG or WebP, up to {formatFileSize(COVER_IMAGE_MAX_BYTES)}. A wide 16:9 image looks best.
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={COVER_IMAGE_ACCEPT}
          className="hidden"
          disabled={disabled || isBusy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) choose(file);
            event.target.value = "";
          }}
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
