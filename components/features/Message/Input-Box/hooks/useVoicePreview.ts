"use client"

import { useEffect, useRef, useState } from 'react';

export function useVoicePreview(blob: Blob | null) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Create the player once per blob, tear it down on unmount / blob change.
  useEffect(() => {
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.preload = "metadata";

    audio.onloadedmetadata = () => {
      setDuration(isFinite(audio.duration) ? audio.duration : 0);
      setProgress(0);
    };
    audio.onplay = () => setPlaying(true);
    audio.onpause = () => setPlaying(false);
    audio.ontimeupdate = () => setProgress(audio.currentTime);
    audio.onended = () => {
      audio.currentTime = 0;
      setProgress(0);
    };

    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = "";
      URL.revokeObjectURL(url);
      audioRef.current = null;
    };
  }, [blob]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  };

  const seekTo = (ratio: number) => {
    const audio = audioRef.current;
    const total = audio?.duration ?? duration;
    if (!audio || !isFinite(total) || total <= 0) return;
    audio.currentTime = Math.min(Math.max(ratio, 0), 1) * total;
    setProgress(audio.currentTime);
  };

  return {
    playing,
    progress,
    duration,
    audioRef,
    toggle,
    seekTo,
  };
}
