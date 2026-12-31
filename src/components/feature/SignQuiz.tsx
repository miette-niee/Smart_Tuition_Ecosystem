"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Check, Clock, PlayCircle, RotateCcw, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SegmentedToggle, type SegmentedOption } from "@/components/ui/SegmentedToggle";
import { ActionButton } from "@/components/feature/ActionForm";
import { markLessonComplete } from "@/services/actions/programmes";
import { cn } from "@/lib/cn";
import { SIGN_QUIZ_TRACK, useQuizMusic } from "@/lib/useQuizMusic";
import {
  buildQuestions,
  isSignQuizPassed,
  type QuizDifficulty,
  type QuizSign,
  type SignPick,
  type SignQuestion,
} from "@/lib/signQuizQuestions";

const SECONDS_PER_QUESTION = 15;
const COUNTDOWN_FROM = 3;
const FEEDBACK_MS = 3000;
const BETWEEN_QUESTIONS_MS = 1500;
const OPTION_LETTERS = ["A", "B", "C", "D"];

type Phase = "intro" | "countdown" | "between" | "question" | "result";

const DIFFICULTY_OPTIONS: SegmentedOption<QuizDifficulty>[] = [
  { value: "easy", label: "Easy", activeBgClassName: "bg-green-100", activeTextClassName: "text-green-800" },
  { value: "medium", label: "Medium", activeBgClassName: "bg-amber-100", activeTextClassName: "text-amber-800" },
  { value: "hard", label: "Hard", activeBgClassName: "bg-red-100", activeTextClassName: "text-red-800" },
];

export function SignQuiz({
  images,
  programmeId,
  lessonId,
  done,
  children,
  questionLimit,
}: {
  images: QuizSign[];
  programmeId: string;
  lessonId: string;
  done: boolean;
  children: React.ReactNode;
  questionLimit?: number;
}) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("medium");
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [questions, setQuestions] = useState<SignQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [picks, setPicks] = useState<SignPick[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION);
  const questionStartedAt = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);
  const { musicOn, primeAudio, toggleMusic, stopMusic, playEndCelebration, playCorrect, playWrong } =
    useQuizMusic({ startOn: false, track: SIGN_QUIZ_TRACK });

  const question = questions[current];
  const answered = picked !== null || timedOut;

  useEffect(() => {
    if (phase !== "countdown") return;
    const timeout = setTimeout(() => {
      if (countdown > 1) {
        setCountdown(countdown - 1);
        return;
      }
      questionStartedAt.current = Date.now();
      setSecondsLeft(SECONDS_PER_QUESTION);
      setPhase("question");
    }, 1000);
    return () => clearTimeout(timeout);
  }, [phase, countdown]);

  useEffect(() => {
    if (phase !== "question" || answered) return;
    const interval = setInterval(() => {
      const elapsed = (Date.now() - questionStartedAt.current) / 1000;
      setSecondsLeft(Math.max(0, Math.ceil(SECONDS_PER_QUESTION - elapsed)));
    }, 200);
    return () => clearInterval(interval);
  }, [phase, current, answered]);

  useEffect(() => {
    if (phase !== "question" || !answered) return;
    const timeout = setTimeout(() => {
      if (current + 1 >= questions.length) {
        stopMusic();
        playEndCelebration();
        setPhase("result");
        return;
      }
      setCurrent(current + 1);
      setPicked(null);
      setTimedOut(false);
      setPhase("between");
    }, FEEDBACK_MS);
    return () => clearTimeout(timeout);
  }, [phase, answered, current, questions.length, stopMusic, playEndCelebration]);

  useEffect(() => {
    if (phase !== "between") return;
    const timeout = setTimeout(() => {
      questionStartedAt.current = Date.now();
      setSecondsLeft(SECONDS_PER_QUESTION);
      setPhase("question");
    }, BETWEEN_QUESTIONS_MS);
    return () => clearTimeout(timeout);
  }, [phase]);

  function start() {
    primeAudio();
    setQuestions(buildQuestions(images, difficulty, questionLimit));
    setCurrent(0);
    setPicked(null);
    setTimedOut(false);
    setCorrectCount(0);
    setPicks([]);
    setCountdown(COUNTDOWN_FROM);
    setPhase("countdown");
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function choose(index: number) {
    if (answered || !question) return;
    setPicked(index);
    setPicks((made) => [...made, { src: question.image.src, answer: question.options[index] }]);
    if (index === question.correctIndex) {
      setCorrectCount((count) => count + 1);
      playCorrect();
    } else {
      playWrong();
    }
  }

  function skipWait() {
    questionStartedAt.current = Date.now();
    setSecondsLeft(SECONDS_PER_QUESTION);
    setPhase("question");
  }

  const skipButton = (
    <Button type="button" variant="secondary" size="sm" icon={SkipForward} onClick={skipWait}>
      Skip
    </Button>
  );

  const musicToggle = (
    <button
      type="button"
      onClick={toggleMusic}
      aria-label={musicOn ? "Mute music" : "Play music"}
      title={musicOn ? "Mute music" : "Play music"}
      className="flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary"
    >
      {musicOn ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
    </button>
  );

  if (phase === "intro") {
    return (
      <div ref={topRef} className="flex flex-col gap-4">
        {children}
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-4">
          {done && (
            <Badge tone="success">
              <Check className="mr-1 inline h-3 w-3" aria-hidden />
              Complete
            </Badge>
          )}
          <SegmentedToggle
            value={difficulty}
            options={DIFFICULTY_OPTIONS}
            onChange={setDifficulty}
            ariaLabel="Quiz difficulty"
          />
          <Button type="button" variant="success" icon={PlayCircle} onClick={start}>
            {done ? "Retake Quiz" : "Take Quiz"}
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "countdown") {
    return (
      <div ref={topRef} className="flex flex-col items-center gap-6 pt-28 pb-10 text-center">
        <p className="text-sm font-medium tracking-wide text-secondary uppercase">Get ready</p>
        <p key={countdown} className="sign-quiz-pop text-8xl font-bold text-primary tabular-nums">
          {countdown}
        </p>
        <p className="text-sm text-secondary">
          {questions.length} questions · {SECONDS_PER_QUESTION} seconds each ·{" "}
          {DIFFICULTY_OPTIONS.find((option) => option.value === difficulty)?.label}
        </p>
        {skipButton}
      </div>
    );
  }

  if (phase === "between") {
    return (
      <div ref={topRef} className="flex flex-col items-center gap-6 pt-28 pb-10 text-center">
        <p className="text-sm font-medium tracking-wide text-secondary uppercase">Next up</p>
        <p className="sign-quiz-pop text-5xl font-bold text-primary tabular-nums">
          Question {current + 1}
        </p>
        <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-surface">
          <div
            className="sign-quiz-timer h-full w-full origin-left rounded-full"
            style={{ animationDuration: `${BETWEEN_QUESTIONS_MS}ms` }}
          />
        </div>
        {skipButton}
      </div>
    );
  }

  if (phase === "result") {
    const total = questions.length;
    const percent = Math.round((correctCount / total) * 100);
    const passed = isSignQuizPassed(correctCount, total);
    return (
      <div ref={topRef} className="flex flex-col items-center gap-6 pt-28 pb-10 text-center">
        <p className="text-sm font-medium tracking-wide text-secondary uppercase">Quiz finished</p>
        <p className="sign-quiz-pop text-6xl font-bold text-primary tabular-nums">
          {correctCount}/{total}
        </p>
        <p className="text-sm text-secondary">{percent}% correct</p>
        {!passed && !done && (
          <p className="text-sm text-error">Score more than 50% to complete this lesson.</p>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
          <Button type="button" variant="secondary" icon={ArrowLeft} onClick={() => setPhase("intro")}>
            Back to Lesson
          </Button>
          <Button type="button" variant="secondary" icon={RotateCcw} onClick={start}>
            Retake Quiz
          </Button>
          {passed && !done && (
            <ActionButton
              action={markLessonComplete}
              fields={{ programmeId, lessonId, picks: JSON.stringify(picks) }}
              label="Mark Complete"
              icon="check"
              variant="success"
              size="md"
            />
          )}
        </div>
      </div>
    );
  }

  if (!question) return null;

  return (
    <div ref={topRef} className="flex w-full flex-col gap-5">
      <div className="flex items-center justify-between gap-3 text-sm text-secondary">
        <span>
          Question {current + 1} of {questions.length}
        </span>
        <span className="flex items-center gap-2">
          <span className="flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {answered ? "–" : `${secondsLeft}s`}
          </span>
          {musicToggle}
        </span>
      </div>

      <div
        className="mb-6 h-2.5 w-full overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-label="Time left"
        aria-valuemin={0}
        aria-valuemax={SECONDS_PER_QUESTION}
        aria-valuenow={secondsLeft}
      >
        <div
          key={current}
          className="sign-quiz-timer h-full w-full origin-left rounded-full"
          style={{
            animationDuration: `${SECONDS_PER_QUESTION}s`,
            animationPlayState: answered ? "paused" : "running",
          }}
          onAnimationEnd={() => {
            if (picked !== null) return;
            setTimedOut(true);
            setPicks((made) => [...made, { src: question.image.src, answer: null }]);
            playWrong();
          }}
        />
      </div>

      <div key={`sign-${current}`} className="sign-quiz-pop relative mx-auto aspect-square w-48 overflow-hidden rounded-md bg-white">
        <Image
          src={question.image.src}
          alt="Road sign"
          fill
          unoptimized={question.image.src.endsWith(".svg")}
          className="object-contain p-2"
        />
      </div>

      <p className="py-6 text-center text-lg font-medium text-primary">
        What does this sign do?
      </p>

      <div className="grid w-full gap-3 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const isCorrect = index === question.correctIndex;
          const isPicked = index === picked;
          return (
            <button
              key={option}
              type="button"
              onClick={() => choose(index)}
              disabled={answered}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg border p-4 text-left text-sm transition",
                !answered && "border-border text-primary hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
                answered && isCorrect && "border-success bg-success-surface text-primary",
                answered && isPicked && !isCorrect && "border-error bg-error-surface text-primary",
                answered && !isCorrect && !isPicked && "border-border text-secondary opacity-60",
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium">
                {OPTION_LETTERS[index]}
              </span>
              <span className="leading-snug">{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
