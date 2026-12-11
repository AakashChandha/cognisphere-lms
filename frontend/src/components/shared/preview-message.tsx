import { FileWarning } from "lucide-react";

export function PreviewMessage({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-96 flex-col items-center justify-center gap-3 p-6 text-center">
      <FileWarning className="size-10 text-amber-500" />
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
