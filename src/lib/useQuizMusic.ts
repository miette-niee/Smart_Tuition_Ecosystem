"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface QuizTrack {
  stepMs: number;
  bass: (number | null)[];
  lead?: (number | null)[];
  hihatSteps: number[];
  kickSteps?: number[];
}

export const LIVE_QUIZ_TRACK: QuizTrack = {
  stepMs: 250,
  bass: [110, null, 110, 146.83, null, 110, 164.81, 130.81],
  hihatSteps: [1, 3, 5, 7],
};

export const SIGN_QUIZ_TRACK: QuizTrack = {
  stepMs: 150,
  bass: [65.41, null, 65.41, null, 77.78, null, 87.31, null, 98, null, 87.31, 77.78, 65.41, null, 58.27, null],
  lead: [523.25, null, 622.25, null, 783.99, null, 622.25, null, 698.46, null, 622.25, null, 523.25, null, 466.16, null],
  hihatSteps: [2, 6, 10, 14],
  kickSteps: [0, 4, 8, 12],
};

export function useQuizMusic({ startOn = true, track = LIVE_QUIZ_TRACK }: { startOn?: boolean; track?: QuizTrack } = {}) {
  const [musicOn, setMusicOn] = useState(startOn);
  const soundOnRef = useRef(startOn);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepRef = useRef(0);

  const playBassNote = useCallback((freq: number, time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.55, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.24);
  }, []);

  const playHiHat = useCallback((time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 6000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    noise.start(time);
  }, []);

  const playLeadNote = useCallback((freq: number, time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.07, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.14);
  }, []);

  const playKick = useCallback((time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
    gain.gain.setValueAtTime(0.7, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.16);
  }, []);

  const pauseLoop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    ctxRef.current?.suspend();
  }, []);

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterGainRef.current = master;
    } else if (ctxRef.current.state === "suspended") {
      ctxRef.current.resume();
    }
    return { ctx: ctxRef.current, master: masterGainRef.current! };
  }, []);

  const playTone = useCallback(
    (freq: number, start: number, duration: number, type: OscillatorType, peak: number, endFreq?: number) => {
      const { ctx, master } = ensureContext();
      const t = ctx.currentTime + start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    },
    [ensureContext],
  );

  const playCorrect = useCallback(() => {
    if (!soundOnRef.current) return;
    playTone(659.25, 0, 0.18, "triangle", 0.45);
    playTone(987.77, 0.11, 0.35, "triangle", 0.45);
  }, [playTone]);

  const playWrong = useCallback(() => {
    if (!soundOnRef.current) return;
    playTone(220, 0, 0.22, "sawtooth", 0.3, 180);
    playTone(155.56, 0.2, 0.4, "sawtooth", 0.3, 110);
  }, [playTone]);

  const startLoop = useCallback(() => {
    if (intervalRef.current) return;
    ensureContext();
    intervalRef.current = setInterval(() => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const step = stepRef.current % track.bass.length;
      const bass = track.bass[step];
      const lead = track.lead?.[step];
      if (bass) playBassNote(bass, ctx.currentTime);
      if (lead) playLeadNote(lead, ctx.currentTime);
      if (track.kickSteps?.includes(step)) playKick(ctx.currentTime);
      if (track.hihatSteps.includes(step)) playHiHat(ctx.currentTime);
      stepRef.current++;
    }, track.stepMs);
  }, [ensureContext, playBassNote, playHiHat, playKick, playLeadNote, track]);

  const primeAudio = useCallback(() => {
    if (musicOn) startLoop();
  }, [musicOn, startLoop]);

  const playEndCelebration = useCallback(() => {
    if (!soundOnRef.current) return;
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    if (ctx.state === "suspended") ctx.resume();
    const now = ctx.currentTime;

    const CLAP_COUNT = 36;
    for (let i = 0; i < CLAP_COUNT; i++) {
      const t = now + 3 * Math.pow(Math.random(), 1.6);
      const bufferSize = Math.floor(ctx.sampleRate * 0.04);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let s = 0; s < bufferSize; s++) data[s] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1500 + Math.random() * 1500;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      noise.start(t);
    }

    const FANFARE_HZ = [523.25, 659.25, 783.99, 1046.5];
    FANFARE_HZ.forEach((freq, i) => {
      const t = now + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.4, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 1);
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn((wasOn) => {
      if (wasOn) pauseLoop();
      else startLoop();
      soundOnRef.current = !wasOn;
      return !wasOn;
    });
  }, [startLoop, pauseLoop]);


  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      ctxRef.current?.close();
    };
  }, []);

  return {
    musicOn,
    primeAudio,
    toggleMusic,
    stopMusic: pauseLoop,
    playEndCelebration,
    playCorrect,
    playWrong,
  };
}
