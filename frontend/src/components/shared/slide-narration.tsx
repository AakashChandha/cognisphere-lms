"use client";

import * as React from "react";
import JSZip from "jszip";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SLIDE, slideRelPart } from "@/components/shared/pptx-sanitize";

/** PowerPoint marks a slide's sound (recorded narration or Insert > Audio) with this. */
const AUDIO_LINK = /<a:audioFile\b[^>]*?\br:link\s*=\s*(["'])(.*?)\1/;
const REL_ID = /\bId\s*=\s*(["'])(.*?)\1/;
/** Safari picks a decoder from the type, so give the blob a real one. */
const AUDIO_TYPES: Record<string, string> = {
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
};

/** Maps each slide part (e.g. "ppt/slides/slide2.xml") to the audio embedded on it. */
export async function readSlideAudio(buffer: ArrayBuffer): Promise<Map<string, Blob>> {
  const zip = await JSZip.loadAsync(buffer);
  const audio = new Map<string, Blob>();
  for (const slide of Object.keys(zip.files).filter((name) => SLIDE.test(name))) {
    const id = AUDIO_LINK.exec(await zip.files[slide].async("string"))?.[2];
    if (!id) continue;
    const part = await slideRelPart(zip, slide, (rel) => REL_ID.exec(rel)?.[2] === id);
    if (!part) continue; // linked to a file outside the deck
    const type = AUDIO_TYPES[part.name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
    audio.set(slide, new Blob([await part.async("arraybuffer")], { type }));
  }
  return audio;
}

/**
 * Plays the audio recorded on each slide, as a PowerPoint slide show does: it
 * starts when the slide comes on screen and stops when the slide changes.
 * Browsers block sound until the user has interacted with the page; the Play
 * button is always there for that case. Renders nothing for a silent deck.
 */
export function SlideNarration({ buffer, slide }: { buffer: ArrayBuffer; slide?: string }) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [urls, setUrls] = React.useState<Map<string, string>>(new Map());
  const [playingSrc, setPlayingSrc] = React.useState<string | null>(null);
  const [muted, setMuted] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    let created: string[] = [];
    readSlideAudio(buffer)
      .then((audio) => {
        if (cancelled) return;
        const next = new Map([...audio].map(([part, blob]) => [part, URL.createObjectURL(blob)]));
        created = [...next.values()];
        setUrls(next);
      })
      // The slides still show; they are just silent.
      .catch((err) => console.error("Could not read slide audio", err));
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [buffer]);

  if (urls.size === 0) return null;

  const src = slide ? urls.get(slide) : undefined;
  const playing = !!src && playingSrc === src;

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => undefined);
    else audio.pause();
  }

  return (
    <>
      {/* One element per slide: removing it from the page stops its sound. No
          `controls`, so there is no browser menu offering a download. */}
      {src ? (
        <audio
          key={src}
          ref={audioRef}
          src={src}
          autoPlay
          muted={muted}
          onPlay={() => setPlayingSrc(src)}
          onPause={() => setPlayingSrc(null)}
        />
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={togglePlay}
        disabled={!src}
        aria-label={playing ? "Pause narration" : "Play narration"}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        {playing ? "Pause" : "Play"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setMuted((value) => !value)}
        aria-label={muted ? "Unmute narration" : "Mute narration"}
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </Button>
    </>
  );
}
