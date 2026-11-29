"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eraser, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/lib/auth/auth-context";
import { AppRole } from "@/types/auth";
import { signatureApi } from "@/lib/api/signature.api";
import { ApiError } from "@/types/api";

const WIDTH = 480;
const HEIGHT = 160;

/** Draw or upload a signature. Either way it is saved as one small PNG. */
export function SignaturePad({ onSaved }: { onSaved?: () => void }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [hasInk, setHasInk] = React.useState(false);
  const { data } = useQuery({ queryKey: ["signature"], queryFn: signatureApi.get });

  const saveMutation = useMutation({
    mutationFn: () => signatureApi.save(canvasRef.current!.toDataURL("image/png")),
    onSuccess: () => {
      toast.success("Signature saved");
      void queryClient.invalidateQueries({ queryKey: ["signature"] });
      onSaved?.();
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : "Couldn't save the signature."),
  });

  const directorMutation = useMutation({
    mutationFn: signatureApi.setDirector,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["signature"] }),
    onError: (error) => toast.error(error instanceof ApiError ? error.message : "Couldn't save that."),
  });

  const context = () => canvasRef.current!.getContext("2d")!;

  /** Pointer position in canvas pixels, whatever size the canvas is shown at. */
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return [
      ((event.clientX - box.left) / box.width) * WIDTH,
      ((event.clientY - box.top) / box.height) * HEIGHT,
    ] as const;
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const pen = context();
    Object.assign(pen, { lineWidth: 3, lineCap: "round", lineJoin: "round", strokeStyle: "#101a3a" });
    pen.beginPath();
    pen.moveTo(...point(event));
  }

  function draw(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    context().lineTo(...point(event));
    context().stroke();
    setHasInk(true);
  }

  function clear() {
    context().clearRect(0, 0, WIDTH, HEIGHT);
    setHasInk(false);
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const scale = Math.min(WIDTH / image.width, HEIGHT / image.height);
      const [width, height] = [image.width * scale, image.height * scale];
      clear();
      context().drawImage(image, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height);
      setHasInk(true);
    } catch {
      toast.error("That file is not an image.");
    }
  }

  return (
    <div className="space-y-3">
      {data?.image ? (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Current signature</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={data.image} alt="Your current signature" className="h-16 rounded-md bg-white px-2" />
          {user?.roles.includes(AppRole.MASTER) ? (
            <label className="flex items-center gap-2 pt-2 text-sm text-foreground">
              <Checkbox
                checked={data.isDirector}
                disabled={directorMutation.isPending}
                onCheckedChange={(checked) => directorMutation.mutate(checked === true)}
              />
              I am the Managing Director (my signature prints on certificates)
            </label>
          ) : null}
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        onPointerDown={start}
        onPointerMove={draw}
        aria-label="Draw your signature"
        className="w-full max-w-md touch-none rounded-lg border border-dashed border-border bg-white"
      />
      <p className="text-xs text-muted-foreground">Sign in the box, or upload a photo of your signature.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!hasInk || saveMutation.isPending} onClick={() => saveMutation.mutate()}>
          {saveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Save signature
        </Button>
        <Button type="button" variant="outline" onClick={clear}>
          <Eraser className="size-4" />
          Clear
        </Button>
        <Button type="button" variant="outline" nativeButton={false} render={<label />}>
          <Upload className="size-4" />
          Upload image
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
        </Button>
      </div>
    </div>
  );
}
