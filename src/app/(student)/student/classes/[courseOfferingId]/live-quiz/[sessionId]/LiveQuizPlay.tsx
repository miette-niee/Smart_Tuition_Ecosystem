"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock, Crown, Medal, Trophy, Users, Volume2, VolumeX, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { joinLiveQuizSession, submitLiveQuizAnswer } from "@/services/actions/liveQuiz";
import { cn } from "@/lib/cn";
import type { LiveQuizSessionState } from "@/services/queries/liveQuiz";

const POLL_MS = 1000;

const OPTION_COLORS = [
  "bg-blue-500 border-blue-600 text-white hover:bg-blue-600",
  "bg-orange-500 border-orange-600 text-white hover:bg-orange-600",
  "bg-emerald-500 border-emerald-600 text-white hover:bg-emerald-600",
  "bg-purple-500 border-purple-600 text-white hover:bg-purple-600",
];

function useSessionState(sessionId: string) {
  const [state, setState] = useState<LiveQuizSessionState | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/live-quiz/sessions/${sessionId}/state`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as LiveQuizSessionState;
        if (!cancelled) setState(data);
      } catch {
      }
    }
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [sessionId]);
  return state;
}

function useCountdown(questionStartedAt: string | null, timeLimitSeconds: number | undefined) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!questionStartedAt || !timeLimitSeconds) return;
    const startedAt = new Date(questionStartedAt).getTime();
    function tick() {
      const elapsed = (Date.now() - startedAt) / 1000;
      setRemaining(Math.max(0, Math.ceil(timeLimitSeconds! - elapsed)));
    }
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [questionStartedAt, timeLimitSeconds]);
  return questionStartedAt && timeLimitSeconds ? remaining : null;
}

function useOverallCountdown(startedAt: string | null, quizTimeLimitMinutes: number | null) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!startedAt || !quizTimeLimitMinutes) return;
    const started = new Date(startedAt).getTime();
    const limitSeconds = quizTimeLimitMinutes * 60;
    function tick() {
      const elapsed = (Date.now() - started) / 1000;
      setRemaining(Math.max(0, Math.ceil(limitSeconds - elapsed)));
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt, quizTimeLimitMinutes]);
  return startedAt && quizTimeLimitMinutes ? remaining : null;
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function useCrossfade(key: string, durationMs = 220) {
  const [displayedKey, setDisplayedKey] = useState(key);
  const [visible, setVisible] = useState(true);
  const prevKey = useRef(key);
  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    setVisible(false);
    const id = setTimeout(() => {
      setDisplayedKey(key);
      setVisible(true);
    }, durationMs);
    return () => clearTimeout(id);
  }, [key, durationMs]);
  return { displayedKey, visible };
}

const BASS_PATTERN_HZ = [110, null, 110, 146.83, null, 110, 164.81, 130.81];
const HIHAT_STEPS = new Set([1, 3, 5, 7]);
const STEP_MS = 250;

function useQuizMusic() {
  const [musicOn, setMusicOn] = useState(true);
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

  const pauseLoop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    ctxRef.current?.suspend();
  }, []);

  const startLoop = useCallback(() => {
    if (intervalRef.current) return;
    if (!ctxRef.current) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterGainRef.current = master;
    } else {
      ctxRef.current.resume();
    }
    intervalRef.current = setInterval(() => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const step = stepRef.current % BASS_PATTERN_HZ.length;
      const freq = BASS_PATTERN_HZ[step];
      if (freq !== null) playBassNote(freq, ctx.currentTime);
      if (HIHAT_STEPS.has(step)) playHiHat(ctx.currentTime);
      stepRef.current++;
    }, STEP_MS);
  }, [playBassNote, playHiHat]);

  const primeAudio = useCallback(() => {
    if (musicOn) startLoop();
  }, [musicOn, startLoop]);

  const playEndCelebration = useCallback(() => {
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

  const playResultSound = useCallback((correct: boolean) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    if (ctx.state === "suspended") ctx.resume();
    const now = ctx.currentTime;

    if (correct) {
      [880, 1174.66].forEach((freq, i) => {
        const t = now + i * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.5, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.4);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn((wasOn) => {
      if (wasOn) pauseLoop();
      else startLoop();
      return !wasOn;
    });
  }, [startLoop, pauseLoop]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      ctxRef.current?.close();
    };
  }, []);

  return { musicOn, primeAudio, toggleMusic, stopMusic: pauseLoop, playEndCelebration, playResultSound };
}

export function LiveQuizPlay({ sessionId }: { sessionId: string }) {
  const state = useSessionState(sessionId);
  const remaining = useCountdown(state?.questionStartedAt ?? null, state?.question?.timeLimitSeconds);
  const overallRemaining = useOverallCountdown(state?.startedAt ?? null, state?.quizTimeLimitMinutes ?? null);
  const { displayedKey: displayedStatus, visible } = useCrossfade(state?.status ?? "loading");
  const { musicOn, primeAudio, toggleMusic, stopMusic, playEndCelebration, playResultSound } = useQuizMusic();
  useEffect(() => {
    if (state?.status === "ENDED") stopMusic();
  }, [state?.status, stopMusic]);
  const hasPlayedEndSoundRef = useRef(false);
  useEffect(() => {
    if (state?.status === "ENDED") {
      if (!hasPlayedEndSoundRef.current) {
        hasPlayedEndSoundRef.current = true;
        playEndCelebration();
      }
    } else {
      hasPlayedEndSoundRef.current = false;
    }
  }, [state?.status, playEndCelebration]);
  const lastResultSoundQuestionRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      state?.status !== "REVEAL" ||
      !state.self ||
      !state.self.hasAnsweredCurrent ||
      !state.question ||
      lastResultSoundQuestionRef.current === state.currentQuestionIndex
    ) {
      return;
    }
    lastResultSoundQuestionRef.current = state.currentQuestionIndex;
    const correct = state.question.multiSelect
      ? state.self.myAnswerCorrect === true
      : state.self.myAnswerIndex === state.question.correctIndex;
    playResultSound(correct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state?.status,
    state?.currentQuestionIndex,
    state?.self?.hasAnsweredCurrent,
    state?.self?.myAnswerIndex,
    state?.self?.myAnswerCorrect,
    state?.question?.correctIndex,
    state?.question?.multiSelect,
    playResultSound,
  ]);
  const toast = useToast();

  const [joinState, joinAction] = useActionState(joinLiveQuizSession, null);
  const hasTriedJoin = useRef(false);
  useEffect(() => {
    if (hasTriedJoin.current) return;
    if (!state || state.self === null) return;
    if (state.self.joined || state.status === "ENDED") return;
    hasTriedJoin.current = true;
    const fd = new FormData();
    fd.set("sessionId", sessionId);
    startTransition(() => {
      joinAction(fd);
    });
  }, [state, sessionId, joinAction]);
  useEffect(() => {
    if (joinState && !joinState.ok) toast(joinState.error, "error");
  }, [joinState, toast]);

  const [answerState, answerAction, answerPending] = useActionState(submitLiveQuizAnswer, null);
  const [locallyAnswered, setLocallyAnswered] = useState<number | null>(null);
  const [checkedIndexes, setCheckedIndexes] = useState<number[]>([]);
  const [locallySubmittedMulti, setLocallySubmittedMulti] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocallyAnswered(null);
    setCheckedIndexes([]);
    setLocallySubmittedMulti(false);
  }, [state?.currentQuestionIndex]);
  useEffect(() => {
    if (answerState && !answerState.ok) {
      toast(answerState.error, "error");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocallyAnswered(null);
      setLocallySubmittedMulti(false);
    }
  }, [answerState, toast]);

  function pickAnswer(index: number) {
    if (!state || state.status !== "QUESTION" || state.self?.hasAnsweredCurrent) return;
    setLocallyAnswered(index);
    const fd = new FormData();
    fd.set("sessionId", sessionId);
    fd.set("questionIndex", String(state.currentQuestionIndex));
    fd.set("selectedIndex", String(index));
    startTransition(() => {
      answerAction(fd);
    });
  }

  function toggleChecked(index: number) {
    setCheckedIndexes((current) =>
      current.includes(index) ? current.filter((i) => i !== index) : [...current, index],
    );
  }

  function submitCheckedAnswer() {
    if (!state || state.status !== "QUESTION" || state.self?.hasAnsweredCurrent) return;
    setLocallySubmittedMulti(true);
    const fd = new FormData();
    fd.set("sessionId", sessionId);
    fd.set("questionIndex", String(state.currentQuestionIndex));
    fd.set("selectedIndexes", JSON.stringify(checkedIndexes));
    startTransition(() => {
      answerAction(fd);
    });
  }

  if (!state) {
    return (
      <Card>
        <CardBody>
          <p className="text-sm text-secondary">Loading…</p>
        </CardBody>
      </Card>
    );
  }

  const hasAnswered =
    Boolean(state.self?.hasAnsweredCurrent) || locallyAnswered !== null || locallySubmittedMulti;
  const myRevealAnswerCorrect = state.question?.multiSelect
    ? state.self?.myAnswerCorrect === true
    : state.self?.myAnswerIndex === state.question?.correctIndex;

  return (
    <Card onClickCapture={primeAudio}>
      <CardHeader
        title={
          displayedStatus === "ENDED"
            ? "Final Standings"
            : displayedStatus === "TRANSITION"
              ? "Get ready…"
              : `Question ${Math.min(state.currentQuestionIndex + 1, state.totalQuestions)} of ${state.totalQuestions}`
        }
        action={
          (state.self || (overallRemaining !== null && state.status !== "ENDED") || state.status !== "ENDED") && (
            <div className="flex items-center gap-2">
              {overallRemaining !== null && state.status !== "ENDED" && (
                <Badge tone={overallRemaining <= 30 ? "error" : "neutral"}>
                  <Clock className="mr-1 inline h-3 w-3" aria-hidden />
                  {formatClock(overallRemaining)}
                </Badge>
              )}
              {state.self && (
                <Badge tone="neutral">
                  <Trophy className="mr-1 inline h-3 w-3" aria-hidden />
                  {state.self.totalScore} pts
                </Badge>
              )}
              {state.status !== "ENDED" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={toggleMusic}
                  aria-label={musicOn ? "Mute music" : "Play music"}
                  className="w-11 min-w-0 shrink-0 rounded-full p-0 text-secondary hover:text-primary md:w-9"
                >
                  {musicOn ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
                </Button>
              )}
            </div>
          )
        }
      />
      <CardBody
        className={cn("flex flex-col gap-4 transition-opacity duration-200", visible ? "opacity-100" : "opacity-0")}
      >
        {displayedStatus === "LOBBY" && (
          <EmptyState
            title="Waiting for the Host to Start"
            description={`${state.participantCount} player${state.participantCount === 1 ? "" : "s"} in the lobby.`}
          />
        )}

        {displayedStatus === "TRANSITION" && (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <p className="text-xs font-medium tracking-wide text-secondary uppercase">Up next</p>
            <p className="text-4xl font-bold text-primary">
              Question {Math.min(state.currentQuestionIndex + 1, state.totalQuestions)}
            </p>
          </div>
        )}

        {displayedStatus === "QUESTION" && state.question && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-medium text-primary">{state.question.prompt}</p>
              <span
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 text-lg font-bold tabular-nums",
                  remaining !== null && remaining <= 5 ? "border-error text-error" : "border-secondary text-primary",
                )}
              >
                {remaining ?? state.question.timeLimitSeconds}
              </span>
            </div>

            {hasAnswered ? (
              <EmptyState
                title="Answer Locked In"
                description="Waiting for everyone else, or for time to run out."
              />
            ) : state.question.multiSelect ? (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-secondary">Check every option that applies, then submit.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {state.question.options.map((option, index) => {
                    const checked = checkedIndexes.includes(index);
                    return (
                      <button
                        key={index}
                        type="button"
                        disabled={answerPending}
                        onClick={() => toggleChecked(index)}
                        aria-pressed={checked}
                        className={cn(
                          "flex h-auto min-h-14 items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-sm font-medium whitespace-normal transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                          checked
                            ? cn("border-transparent", OPTION_COLORS[index % OPTION_COLORS.length])
                            : "border-border bg-bg text-primary hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
                            checked ? "border-white bg-white/20" : "border-border",
                          )}
                          aria-hidden
                        >
                          {checked && <Check className="h-3.5 w-3.5" aria-hidden />}
                        </span>
                        {option}
                      </button>
                    );
                  })}
                </div>
                <Button
                  type="button"
                  variant="success"
                  loading={answerPending}
                  disabled={answerPending}
                  onClick={submitCheckedAnswer}
                  className="self-end"
                >
                  Submit Answer
                </Button>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {state.question.options.map((option, index) => (
                  <Button
                    key={index}
                    type="button"
                    variant="secondary"
                    loading={answerPending && locallyAnswered === index}
                    disabled={answerPending}
                    onClick={() => pickAnswer(index)}
                    className={cn(
                      "h-auto min-h-14 justify-start py-3 text-left whitespace-normal disabled:opacity-60",
                      OPTION_COLORS[index % OPTION_COLORS.length],
                    )}
                  >
                    {option}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {displayedStatus === "REVEAL" && state.question && (
          <div className="flex flex-col gap-3">
            <p className="text-lg font-medium text-primary">{state.question.prompt}</p>

            {state.self && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg border p-3 text-sm",
                  !state.self.hasAnsweredCurrent
                    ? "border-border bg-surface text-secondary"
                    : myRevealAnswerCorrect
                      ? "border-success bg-success-surface text-primary"
                      : "border-error bg-error-surface text-primary",
                )}
              >
                {!state.self.hasAnsweredCurrent ? (
                  <>
                    <X className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                    Time ran out — no points this round.
                  </>
                ) : myRevealAnswerCorrect ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                    Correct! +{state.self.myPointsAwarded ?? 0} points.
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4 shrink-0 text-error" aria-hidden />
                    {state.question.explanation ?? "Not quite — the right answer is highlighted below."}
                  </>
                )}
              </div>
            )}

            <ul className="flex flex-col gap-2">
              {state.question.options.map((option, index) => {
                const isCorrect = state.question!.multiSelect
                  ? (state.question!.correctIndexes ?? []).includes(index)
                  : index === state.question!.correctIndex;
                const isMine = state.question!.multiSelect
                  ? (state.self?.myAnswerIndexes ?? []).includes(index)
                  : state.self?.myAnswerIndex === index;
                return (
                  <li
                    key={index}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border p-3 text-sm text-primary",
                      isCorrect
                        ? "border-success bg-success-surface"
                        : isMine
                          ? "border-error bg-error-surface"
                          : "border-border",
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      {isCorrect && <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />}
                      {isMine && !isCorrect && <X className="h-4 w-4 shrink-0 text-error" aria-hidden />}
                      {option}
                    </span>
                    {isMine && <Badge tone="neutral">Your answer</Badge>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {(displayedStatus === "LEADERBOARD" || displayedStatus === "ENDED") && (
          <Leaderboard entries={state.leaderboard ?? []} ended={displayedStatus === "ENDED"} />
        )}

        {displayedStatus !== "QUESTION" && displayedStatus !== "ENDED" && displayedStatus !== "TRANSITION" && (
          <p className="flex items-center gap-1.5 text-xs text-secondary">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {state.participantCount} in this session
          </p>
        )}
      </CardBody>
    </Card>
  );
}

function Leaderboard({
  entries,
  ended,
}: {
  entries: { name: string; totalScore: number; isSelf: boolean }[];
  ended: boolean;
}) {
  if (entries.length === 0) {
    return <EmptyState title="Nobody Scored Yet" description="Standings appear here once questions are answered." />;
  }
  const sorted = [...entries].sort((a, b) => b.totalScore - a.totalScore);
  const podium = ended ? sorted.slice(0, 3) : [];
  const rest = ended ? sorted.slice(3) : sorted;
  return (
    <div className="flex flex-col gap-3">
      {!ended && <p className="text-sm font-medium text-primary">Leaderboard</p>}
      {podium.length > 0 && <Podium entries={podium} />}
      {rest.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {rest.map((entry, index) => {
            const rank = podium.length + index;
            return (
              <li
                key={entry.name}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm",
                  entry.isSelf ? "border-secondary bg-surface" : "border-border",
                  rank === 0 && "border-warning/40 bg-warning-surface",
                )}
              >
                <span className="flex items-center gap-2 text-primary">
                  {rank === 0 ? (
                    <Crown className="h-4 w-4 shrink-0 text-warning" aria-hidden />
                  ) : (
                    <span className="w-4 shrink-0 text-center text-secondary">{rank + 1}</span>
                  )}
                  {entry.name}
                  {entry.isSelf && <span className="text-xs text-secondary">(you)</span>}
                </span>
                <span className="font-medium tabular-nums text-primary">{entry.totalScore}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

const PODIUM_PLACES = [
  { rankLabel: "1st", order: "order-2", heightPx: 104, bar: "bg-yellow-400", ring: "border-yellow-500", icon: Crown, iconClass: "text-yellow-500" },
  { rankLabel: "2nd", order: "order-1", heightPx: 76, bar: "bg-zinc-400", ring: "border-zinc-400", icon: Medal, iconClass: "text-zinc-500" },
  { rankLabel: "3rd", order: "order-3", heightPx: 56, bar: "bg-amber-700", ring: "border-amber-700", icon: Medal, iconClass: "text-amber-700" },
];

function Podium({ entries }: { entries: { name: string; totalScore: number; isSelf: boolean }[] }) {
  return (
    <div className="flex items-end justify-center gap-3 px-2 pt-1">
      {entries.map((entry, rank) => {
        const place = PODIUM_PLACES[rank];
        const Icon = place.icon;
        return (
          <div key={entry.name} className={cn("flex w-28 flex-col items-center gap-1", place.order)}>
            <Icon className={cn("h-5 w-5 shrink-0", place.iconClass)} aria-hidden />
            <span
              className="line-clamp-2 max-w-full text-center text-sm leading-tight font-medium text-primary"
              title={entry.name}
            >
              {entry.name}
            </span>
            {entry.isSelf && <span className="text-xs text-secondary">(you)</span>}
            <span className="text-xs font-semibold tabular-nums text-secondary">{entry.totalScore}</span>
            <div
              className={cn("w-full rounded-t-lg border-t-2", place.bar, place.ring)}
              style={{ height: `${place.heightPx}px` }}
              aria-hidden
            />
            <span className="text-xs font-medium text-secondary">{place.rankLabel}</span>
          </div>
        );
      })}
    </div>
  );
}
