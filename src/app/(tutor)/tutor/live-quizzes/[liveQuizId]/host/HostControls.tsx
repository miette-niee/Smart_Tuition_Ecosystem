"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Crown, Medal, MessageCircle, Radio, Trophy, Users, Volume2, VolumeX } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { advanceLiveQuizSession, endLiveQuizSession, startLiveQuizSession } from "@/services/actions/liveQuiz";
import { cn } from "@/lib/cn";
import { useQuizMusic } from "@/lib/useQuizMusic";
import type { LiveQuizSessionState } from "@/services/queries/liveQuiz";

const POLL_MS = 1200;

function useSessionState(sessionId: string | null) {
  const [state, setState] = useState<LiveQuizSessionState | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!sessionId) return;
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
    timer.current = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      if (timer.current) clearInterval(timer.current);
    };
  }, [sessionId]);

  return sessionId ? state : null;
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

export function HostControls({
  liveQuizId,
  sessionId,
  title,
}: {
  liveQuizId: string;
  sessionId: string | null;
  title: string;
}) {
  const router = useRouter();
  const state = useSessionState(sessionId);
  const remaining = useCountdown(state?.questionStartedAt ?? null, state?.question?.timeLimitSeconds);
  const overallRemaining = useOverallCountdown(state?.startedAt ?? null, state?.quizTimeLimitMinutes ?? null);
  const { displayedKey: displayedStatus, visible } = useCrossfade(state?.status ?? "loading");
  const { musicOn, primeAudio, toggleMusic, stopMusic, playEndCelebration } = useQuizMusic();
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

  if (!sessionId) {
    return (
      <Card onClickCapture={primeAudio}>
        <CardBody className="flex flex-col items-center gap-4 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warning-surface text-warning">
            <Radio className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-primary">Nothing hosted yet</p>
            <p className="mt-1 text-sm text-secondary">
              Open a lobby and students will be able to join from their own Classwork tab.
            </p>
          </div>
          <ActionButton
            action={startLiveQuizSession}
            fields={{ liveQuizId }}
            label="Open Lobby"
            icon="start"
            variant="success"
            onSuccess={() => router.refresh()}
          />
        </CardBody>
      </Card>
    );
  }

  if (!state) {
    return (
      <Card>
        <CardBody>
          <p className="text-sm text-secondary">Loading session…</p>
        </CardBody>
      </Card>
    );
  }

  const advanceLabel =
    displayedStatus === "LOBBY"
      ? "Start"
      : displayedStatus === "QUESTION"
        ? "Reveal Answer"
        : displayedStatus === "REVEAL"
          ? "Show Leaderboard"
          : state.currentQuestionIndex + 1 < state.totalQuestions
            ? "Next Question"
            : "Finish";
  const showManualAdvanceButton = displayedStatus === "LOBBY" || !state.autoAdvance;

  return (
    <div className="flex flex-col gap-4" onClickCapture={primeAudio}>
      <Card>
        <CardHeader
          title={title}
          description={
            displayedStatus === "ENDED"
              ? "Session ended."
              : displayedStatus === "TRANSITION"
                ? "Get ready…"
                : `Question ${Math.min(state.currentQuestionIndex + 1, state.totalQuestions)} of ${state.totalQuestions}`
          }
          action={
            <div className="flex items-center gap-2">
              {overallRemaining !== null && state.status !== "ENDED" && (
                <Badge tone={overallRemaining <= 30 ? "error" : "neutral"}>
                  <Clock className="mr-1 inline h-3 w-3" aria-hidden />
                  {formatClock(overallRemaining)}
                </Badge>
              )}
              <Badge tone="neutral">
                <Users className="mr-1 inline h-3 w-3" aria-hidden />
                {state.participantCount}
              </Badge>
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
              {state.status !== "ENDED" && (
                <ActionButton
                  action={endLiveQuizSession}
                  fields={{ sessionId }}
                  label="End Session"
                  icon="stop"
                  variant="ghostDanger"
                  size="sm"
                  confirm="End this session now? Everyone's final scores are kept, but nobody can answer any more questions."
                />
              )}
            </div>
          }
        />
        <CardBody
          className={cn("flex flex-col gap-4 transition-opacity duration-200", visible ? "opacity-100" : "opacity-0")}
        >
          {displayedStatus === "LOBBY" && (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-secondary">
                Students join from their own Classwork tab. Start once everyone you&apos;re waiting for has joined.
              </p>
              {state.participantCount === 0 ? (
                <EmptyState title="Nobody Has Joined Yet" description="This updates live as students join." />
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {(state.leaderboard ?? []).map((p) => (
                    <li key={p.name} className="rounded-full border border-border px-3 py-1 text-sm text-primary">
                      {p.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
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
                <p className="text-lg font-medium text-primary">
                  {state.question.contentHidden
                    ? `Question ${state.currentQuestionIndex + 1} of ${state.totalQuestions}`
                    : state.question.prompt}
                </p>
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 text-lg font-bold tabular-nums",
                    remaining !== null && remaining <= 5
                      ? "border-error text-error"
                      : "border-secondary text-primary",
                  )}
                >
                  {remaining ?? state.question.timeLimitSeconds}
                </span>
              </div>
              {state.question.contentHidden ? (
                <p className="text-sm text-secondary">
                  Each student is answering their own shuffled question this round.
                </p>
              ) : (
                <>
                  {state.question.multiSelect && (
                    <p className="text-xs text-secondary">Students may check more than one option.</p>
                  )}
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {state.question.options.map((option, index) => (
                      <li
                        key={index}
                        className="rounded-lg border border-border p-3 text-sm text-primary"
                      >
                        {option}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="text-sm text-secondary">
                {state.answeredCount} of {state.participantCount} answered
              </p>
            </div>
          )}

          {displayedStatus === "REVEAL" && state.question && state.question.contentHidden && (
            <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
              <p className="text-xs font-medium tracking-wide text-secondary uppercase">
                Question {state.currentQuestionIndex + 1} of {state.totalQuestions} — Revealed
              </p>
              <p className="text-3xl font-bold text-success">{state.question.correctCount ?? 0} correct</p>
              <p className="text-sm text-secondary">
                {state.question.notCorrectCount ?? 0} not correct (wrong answer or ran out of time)
              </p>
            </div>
          )}

          {displayedStatus === "REVEAL" && state.question && !state.question.contentHidden && (
            <div className="flex flex-col gap-3">
              <p className="text-lg font-medium text-primary">{state.question.prompt}</p>
              <ul className="flex flex-col gap-2">
                {state.question.options.map((option, index) => {
                  const isCorrect = state.question!.multiSelect
                    ? (state.question!.correctIndexes ?? []).includes(index)
                    : index === state.question!.correctIndex;
                  const count = state.answerDistribution?.[index] ?? 0;
                  const total = state.answerDistribution?.reduce((sum, n) => sum + n, 0) || 1;
                  const pct = Math.round((count / total) * 100);
                  return (
                    <li
                      key={index}
                      className={cn(
                        "relative overflow-hidden rounded-lg border p-3 text-sm",
                        isCorrect ? "border-success bg-success-surface" : "border-border",
                      )}
                    >
                      <span
                        className="absolute inset-y-0 left-0 bg-success/10"
                        style={{ width: `${pct}%` }}
                        aria-hidden
                      />
                      <span className="relative flex items-center justify-between gap-2 text-primary">
                        <span className="flex items-center gap-1.5">
                          {isCorrect && <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />}
                          {option}
                        </span>
                        <span className="text-secondary">{count}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {state.question.explanation && (
                <p className="rounded-lg border border-border bg-surface p-3 text-sm text-primary">
                  {state.question.explanation}
                </p>
              )}
            </div>
          )}

          {(displayedStatus === "LEADERBOARD" || displayedStatus === "ENDED") && (
            <Leaderboard entries={state.leaderboard ?? []} ended={displayedStatus === "ENDED"} />
          )}

          {displayedStatus === "ENDED" ? (
            <div className="mt-8 flex flex-wrap justify-end gap-2">
              {state.questionStats && state.questionStats.length > 0 && (
                <Link href={`/tutor/live-quizzes/${liveQuizId}/discuss?sessionId=${sessionId}`}>
                  <Button type="button" variant="secondary" size="md" icon={MessageCircle}>
                    Discuss Quiz
                  </Button>
                </Link>
              )}
              <ActionButton
                action={startLiveQuizSession}
                fields={{ liveQuizId }}
                label="Host a New Round"
                icon="start"
                variant="success"
                size="md"
                className="min-w-48"
                onSuccess={() => router.refresh()}
              />
            </div>
          ) : showManualAdvanceButton ? (
            <div className="flex justify-end">
              <ActionButton
                action={advanceLiveQuizSession}
                fields={{ sessionId }}
                label={advanceLabel}
                icon={displayedStatus === "LOBBY" ? "start" : "next"}
                variant="success"
                size="md"
                className="min-w-48"
              />
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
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
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
        {ended ? <Trophy className="h-4 w-4 shrink-0 text-warning" aria-hidden /> : null}
        {ended ? "Final Standings" : "Leaderboard"}
      </p>
      {podium.length > 0 && <Podium entries={podium} />}
      {sorted.length > 0 && (
        <ol className={cn("flex flex-col gap-1.5", podium.length > 0 && "mt-6")}>
          {sorted.map((entry, index) => {
            const rank = index;
            return (
              <li
                key={entry.name}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm",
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
