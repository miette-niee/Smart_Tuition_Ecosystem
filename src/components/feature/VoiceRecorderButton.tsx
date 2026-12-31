"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/cn";

const MAX_SECONDS = 120;

const CANDIDATE_TYPES = [
  { mimeType: "audio/webm;codecs=opus", ext: "webm" },
  { mimeType: "audio/webm", ext: "webm" },
  { mimeType: "audio/mp4", ext: "m4a" },
  { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
];

function supportedType(): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  return CANDIDATE_TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate.mimeType)) ?? null;
}

function subscribeToNothing(): () => void {
  return () => {};
}

function canRecordNow(): boolean {
  return Boolean(navigator.mediaDevices?.getUserMedia) && supportedType() !== null;
}

export function VoiceRecorderButton({
  onRecorded,
  onError,
  disabled,
}: {
  onRecorded: (file: File) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const available = useSyncExternalStore(subscribeToNothing, canRecordNow, () => false);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) recorderRef.current?.stop();
  }, [recording, seconds]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    const type = supportedType();
    if (!type) {
      onError("This browser cannot record audio.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError("Microphone access was blocked.");
      return;
    }

    const recorder = new MediaRecorder(stream, { mimeType: type.mimeType });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      setRecording(false);
      setSeconds(0);
      const blob = new Blob(chunks, { type: type.mimeType });
      if (blob.size === 0) return;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      onRecorded(new File([blob], `voice-note-${stamp}.${type.ext}`, { type: type.mimeType }));
    };

    recorderRef.current = recorder;
    setSeconds(0);
    setRecording(true);
    recorder.start();
  }

  if (!available) return null;

  if (recording) {
    return (
      <button
        type="button"
        onClick={() => recorderRef.current?.stop()}
        aria-label="Stop recording"
        title="Stop recording"
        className="flex h-8 items-center gap-1.5 rounded-full bg-error px-2.5 text-on-fill"
      >
        <Square className="h-3 w-3 shrink-0 fill-current" aria-hidden />
        <span className="text-xs font-medium tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled}
      aria-label="Record a voice message"
      title="Record a voice message"
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <Mic className="h-4 w-4" aria-hidden />
    </button>
  );
}
