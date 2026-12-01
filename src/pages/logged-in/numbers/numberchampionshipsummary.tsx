import { useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  Loader2,
  AlertCircle,
  RotateCcw,
  BookOpen,
  LogOut,
} from "lucide-react";

import { useLanguage } from "../../../context/LanguageContext";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

type ChampionshipQuestion = {
  id: string;
  letter: string;
  answer: string;
  options: string[];
  question_en: string;
  question_tl: string;
};

type ChampionshipAnswer = {
  question_id: string;
  question_index: number;
  selected_answer: string;
  correct_answer: string;
  is_correct: boolean;
  answered_at: string;
};

type IncorrectAnswer = {
  question: ChampionshipQuestion;
  answer: ChampionshipAnswer;
  questionNumber: number;
};

type ChampionshipAttempt = {
  id: string;
  questions: ChampionshipQuestion[];
  answers: ChampionshipAnswer[];
  score: number;
  total_questions: number;
  status: string;
};

const TOTAL_QUESTIONS = 20;
const PASSING_PERCENTAGE = 75;

const PAGE_DESIGN_WIDTH = 1366;
const MOBILE_MAX_WIDTH = 1023;
const VIDEO_END_BUFFER = 0.05;

// Numbers 1-10 use still images. Numbers 11-20 use individual video clips.
// Timestamps are relative to the beginning of each individual MP4 file.
const NUMBER_TIMESTAMPS: Record<string, { start: number; end: number }> = {
  "11": { start: 2, end: 4 },
  "12": { start: 2, end: 4 },
  "13": { start: 2, end: 4 },
  "14": { start: 4, end: 5 },
  "15": { start: 2, end: 4 },
  "16": { start: 2, end: 4 },
  "17": { start: 2, end: 4 },
  "18": { start: 2, end: 4 },
  "19": { start: 2.5, end: 5 },
  "20": { start: 2.5, end: 4 },
};

const isImageNumber = (number: string) => {
  const value = Number(number);
  return Number.isInteger(value) && value >= 1 && value <= 10;
};

// Keep only one review clip playing at a time when several incorrect answers
// contain videos and more than one panel is visible in the viewport.
let activeNumberReviewVideo: HTMLVideoElement | null = null;

function NumberReviewVideo({ number }: { number: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasAutoplayAttemptedRef = useRef(false);
  const isVisibleRef = useRef(false);
  const timestamp = NUMBER_TIMESTAMPS[number];

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !timestamp) return;

    let cancelled = false;

    const attemptAutoplay = async () => {
      if (
        cancelled ||
        !isVisibleRef.current ||
        hasAutoplayAttemptedRef.current ||
        video.readyState < 1
      ) {
        return;
      }

      hasAutoplayAttemptedRef.current = true;

      if (activeNumberReviewVideo && activeNumberReviewVideo !== video) {
        activeNumberReviewVideo.pause();
      }
      activeNumberReviewVideo = video;

      try {
        video.muted = false;
        video.currentTime = timestamp.start;
        await video.play();
      } catch (autoplayError) {
        // Browsers commonly block autoplay with sound. Retry muted so the
        // clip can still start automatically; the native controls remain
        // available for pausing, replaying, and unmuting it.
        if (cancelled) return;

        try {
          video.muted = true;
          video.currentTime = timestamp.start;
          await video.play();
        } catch (mutedAutoplayError) {
          if (activeNumberReviewVideo === video) {
            activeNumberReviewVideo = null;
          }
          console.warn(
            `Unable to autoplay number ${number} review video:`,
            mutedAutoplayError || autoplayError
          );
        }
      }
    };

    const seekToSegmentStart = () => {
      if (cancelled) return;

      try {
        if (
          video.currentTime < timestamp.start ||
          video.currentTime >= timestamp.end - VIDEO_END_BUFFER
        ) {
          video.currentTime = timestamp.start;
        }
      } catch (seekError) {
        console.warn(`Unable to seek number ${number} review video:`, seekError);
      }

      void attemptAutoplay();
    };

    if (video.readyState >= 1) {
      seekToSegmentStart();
    } else {
      video.addEventListener("loadedmetadata", seekToSegmentStart, {
        once: true,
      });
    }

    // Start playback only when this review panel is actually on screen.
    // This avoids starting every incorrect-answer video at page load.
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              const isVisible =
                Boolean(entry?.isIntersecting) &&
                (entry?.intersectionRatio ?? 0) >= 0.55;

              isVisibleRef.current = isVisible;

              if (isVisible) {
                void attemptAutoplay();
              } else {
                video.pause();
              }
            },
            { threshold: [0, 0.55] }
          )
        : null;

    observer?.observe(video);

    return () => {
      cancelled = true;
      observer?.disconnect();
      video.removeEventListener("loadedmetadata", seekToSegmentStart);
      video.pause();

      if (activeNumberReviewVideo === video) {
        activeNumberReviewVideo = null;
      }
    };
  }, [number, timestamp]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !timestamp) return;

    const segmentEnd = timestamp.end - VIDEO_END_BUFFER;
    if (video.currentTime >= segmentEnd) {
      video.pause();
      video.currentTime = Math.max(timestamp.start, segmentEnd);
    }
  };

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video || !timestamp) return;

    if (activeNumberReviewVideo && activeNumberReviewVideo !== video) {
      activeNumberReviewVideo.pause();
    }
    activeNumberReviewVideo = video;

    if (
      video.currentTime >= timestamp.end - VIDEO_END_BUFFER ||
      video.currentTime < timestamp.start
    ) {
      video.currentTime = timestamp.start;
    }
  };

  const handlePause = () => {
    const video = videoRef.current;
    if (video && activeNumberReviewVideo === video) {
      activeNumberReviewVideo = null;
    }
  };

  return (
    <div className="mx-auto mb-4 sm:mb-5 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-sm">
      <div className="aspect-video w-full">
        <video
          ref={videoRef}
          src={`/numbers/${number}.mp4`}
          controls
          playsInline
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay}
          onPause={handlePause}
          aria-label={`FSL number ${number} sign language video`}
          className="h-full w-full object-contain"
        />
      </div>
    </div>
  );
}

function detectMobileView() {
  if (typeof window === "undefined") return false;

  return window.innerWidth <= MOBILE_MAX_WIDTH;
}

function useIsMobileView() {
  const [isMobile, setIsMobile] = useState(detectMobileView);

  useEffect(() => {
    const update = () => setIsMobile(detectMobileView());

    update();

    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return isMobile;
}

function useFitWidth(designWidth: number, enabled: boolean) {
  const [outer, setOuter] = useState<HTMLDivElement | null>(null);
  const [inner, setInner] = useState<HTMLDivElement | null>(null);

  const [fit, setFit] = useState({ scale: 1, height: 0 });

  useLayoutEffect(() => {
    if (!enabled || !outer || !inner) return;

    const update = () => {
      const width = outer.clientWidth;

      if (!width) return;

      const scale = width / designWidth;
      const height = inner.offsetHeight * scale;

      setFit((previous) =>
        previous.scale === scale && previous.height === height
          ? previous
          : { scale, height }
      );
    };

    update();

    const observer = new ResizeObserver(update);

    observer.observe(outer);
    observer.observe(inner);

    return () => observer.disconnect();
  }, [outer, inner, enabled, designWidth]);

  return { outerRef: setOuter, innerRef: setInner, fit };
}

export default function NumbersChampionshipSummary() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { language } = useLanguage();
  const { user, loading: authLoading } = useAuth();

  const isTagalog = language === "tl";
  const attemptId = searchParams.get("attempt");

  const isMobileView = useIsMobileView();

  const {
    outerRef: stageOuterRef,
    innerRef: stageInnerRef,
    fit: stageFit,
  } = useFitWidth(PAGE_DESIGN_WIDTH, !isMobileView);

  const [attempt, setAttempt] = useState<ChampionshipAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    const loadAttempt = async () => {
      setLoading(true);
      setError(null);
      setAttempt(null);

      if (!user?.id) {
        setError(
          isTagalog
            ? "Kailangan mong mag-sign in upang makita ang buod."
            : "You must sign in to view this summary."
        );

        setLoading(false);
        return;
      }

      if (!attemptId) {
        setError(
          isTagalog
            ? "Walang nahanap na Numbers Championship attempt."
            : "No Numbers Championship attempt was specified."
        );

        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
          .from("numbers_assessment_attempts")
          .select(`
            id,
            questions,
            answers,
            score,
            total_questions,
            status
          `)
          .eq("id", attemptId)
          .eq("user_id", user.id)
          .eq("assessment_type", "championship")
          .eq("part_key", "3")
          .eq("status", "completed")
          .maybeSingle();

        if (fetchError) {
          throw fetchError;
        }

        if (!data) {
          throw new Error(
            isTagalog
              ? "Hindi makita ang resulta. Maaaring wala ito o wala kang pahintulot na tingnan ito."
              : "The result could not be found. It may not exist or you may not have permission to view it."
          );
        }

        const questions = data.questions as ChampionshipQuestion[];
        const answers = data.answers as ChampionshipAnswer[];

        if (
          !Array.isArray(questions) ||
          !Array.isArray(answers) ||
          questions.length !== TOTAL_QUESTIONS ||
          answers.length !== TOTAL_QUESTIONS
        ) {
          throw new Error(
            isTagalog
              ? "Hindi kumpleto o hindi wasto ang naka-save na Championship answers."
              : "The saved Championship answers are incomplete or invalid."
          );
        }

        const validQuestions = questions.every(
          (question) =>
            question &&
            typeof question.id === "string" &&
            typeof question.letter === "string" &&
            typeof question.answer === "string" &&
            typeof question.question_en === "string" &&
            typeof question.question_tl === "string"
        );

        if (!validQuestions) {
          throw new Error(
            isTagalog
              ? "May hindi wastong datos sa naka-save na mga tanong."
              : "The saved questions contain invalid data."
          );
        }

        const validAnswers = answers.every(
          (answer) =>
            answer &&
            typeof answer.question_id === "string" &&
            typeof answer.selected_answer === "string" &&
            typeof answer.correct_answer === "string" &&
            typeof answer.question_index === "number" &&
            typeof answer.is_correct === "boolean"
        );

        if (!validAnswers) {
          throw new Error(
            isTagalog
              ? "May hindi wastong datos sa naka-save na mga sagot."
              : "The saved answers contain invalid data."
          );
        }

        const questionIds = new Set(questions.map((question) => question.id));

        if (questionIds.size !== TOTAL_QUESTIONS) {
          throw new Error(
            isTagalog
              ? "May magkakaparehong question ID sa naka-save na resulta."
              : "Duplicate question IDs were found in the saved result."
          );
        }

        const answerIds = new Set(answers.map((answer) => answer.question_id));

        if (answerIds.size !== TOTAL_QUESTIONS) {
          throw new Error(
            isTagalog
              ? "May nawawala o dobleng sagot sa naka-save na resulta."
              : "Missing or duplicate answers were found in the saved result."
          );
        }

        const allAnswersMatch = answers.every((answer) =>
          questionIds.has(answer.question_id)
        );

        if (!allAnswersMatch) {
          throw new Error(
            isTagalog
              ? "Hindi magkatugma ang mga tanong at sagot sa resultang ito."
              : "The questions and answers in this result do not match."
          );
        }

        const savedScore = Number(data.score);
        const savedTotal = Number(data.total_questions);

        if (
          !Number.isInteger(savedScore) ||
          !Number.isInteger(savedTotal) ||
          savedScore < 0 ||
          savedScore > TOTAL_QUESTIONS ||
          savedTotal !== TOTAL_QUESTIONS
        ) {
          throw new Error(
            isTagalog
              ? "Hindi wasto ang naka-save na marka."
              : "The saved Championship score is invalid."
          );
        }

        if (cancelled) return;

        setAttempt({
          id: data.id,
          questions,
          answers,
          score: savedScore,
          total_questions: savedTotal,
          status: data.status,
        });
      } catch (err) {
        console.error("Error loading Numbers Championship summary:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isTagalog
                ? "May nangyaring hindi inaasahang error."
                : "An unexpected error occurred."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadAttempt();

    return () => {
      cancelled = true;
    };
  }, [attemptId, user?.id, authLoading, isTagalog]);

  const incorrectAnswers = useMemo<IncorrectAnswer[]>(() => {
    if (!attempt) return [];

    const questionMap = new Map(
      attempt.questions.map((question, index) => [
        question.id,
        {
          question,
          index,
        },
      ])
    );

    return attempt.answers
      .map((answer) => {
        const matched = questionMap.get(answer.question_id);

        if (!matched) return null;

        const selectedAnswer = answer.selected_answer.trim().toUpperCase();

        const correctAnswer = (
          answer.correct_answer || matched.question.answer
        )
          .trim()
          .toUpperCase();

        const isCorrect = selectedAnswer === correctAnswer;

        if (isCorrect) return null;

        return {
          question: matched.question,
          answer,
          questionNumber: matched.index + 1,
        };
      })
      .filter((item): item is IncorrectAnswer => item !== null)
      .sort((a, b) => a.questionNumber - b.questionNumber);
  }, [attempt]);

  const correctCount = attempt
    ? attempt.total_questions - incorrectAnswers.length
    : 0;

  const percentage = attempt
    ? Math.round((attempt.score / attempt.total_questions) * 100)
    : 0;

  const passed = percentage >= PASSING_PERCENTAGE;

  const handleBack = () => {
    if (!attemptId) {
      navigate("/numbers");
      return;
    }

    navigate(`/numbercomplete?attempt=${encodeURIComponent(attemptId)}`);
  };

  const handleTryAgain = () => {
    navigate("/numberchampionship?newAttempt=true");
  };

  const handleExit = () => {
    navigate("/numbers");
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] px-6">
        <Loader2 className="w-12 h-12 text-[#36A9F4] animate-spin mb-4" />

        <p className="text-[#164B9B] font-black text-center">
          {isTagalog
            ? "Inihahanda ang iyong resulta..."
            : "Loading your numbers championship summary..."}
        </p>
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] p-5 sm:p-6">
        <div className="w-full max-w-lg rounded-3xl bg-white shadow-xl border border-[#B8DDF6] p-6 sm:p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100">
            <AlertCircle className="h-8 w-8 text-rose-600" />
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-[#164B9B] mb-3">
            {isTagalog ? "Hindi Makita ang Resulta" : "Result Unavailable"}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed mb-7">
            {error ||
              (isTagalog
                ? "Hindi makita ang iyong resulta."
                : "Your result could not be found.")}
          </p>

          <button
            type="button"
            onClick={handleExit}
            className="w-full rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-3.5 font-extrabold text-white transition hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
          >
            {isTagalog ? "Bumalik sa mga Numero" : "Back to Numbers"}
          </button>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // RENDER CONTENT FUNCTION (ZOOM-PROOF)
  // --------------------------------------------------

  const renderContent = (_isDesktop: boolean) => (
    <div className="relative z-10 mx-auto max-w-4xl">
      {/* Back to result */}
      <button
        type="button"
        onClick={handleBack}
        className="mb-5 sm:mb-6 inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#B8DDF6] bg-white px-4 py-2.5 sm:py-3 text-sm sm:text-base font-extrabold text-[#36A9F4] shadow-sm transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-2"
      >
        <ArrowLeft size={19} strokeWidth={2.5} />

        <span>{isTagalog ? "Bumalik sa Resulta" : "Back to Results"}</span>
      </button>

      {/* Summary header and score */}
      <div className="mb-7 sm:mb-8 overflow-hidden rounded-3xl bg-white shadow-sm border border-[#B8DDF6]">
        <div className="bg-linear-to-r from-[#36A9F4] to-[#164B9B] px-5 py-7 sm:px-10 sm:py-8 text-center text-white">
          <div className="mx-auto mb-4 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-white/20">
            <BookOpen size={30} className="sm:h-8.5 sm:w-8.5" />
          </div>

          <h1 className="text-2xl font-black sm:text-4xl">
            {isTagalog
              ? "Buod ng Numbers Championship"
              : "Numbers Championship Summary"}
          </h1>

          <p className="mt-2 text-xs sm:text-base text-sky-100 font-medium max-w-xl mx-auto">
            {isTagalog
              ? "Suriin ang mga sagot na kailangan mo pang pag-aralan."
              : "Review the answers you need to study further."}
          </p>
        </div>

        {/* Score cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 p-4 sm:grid-cols-3 sm:p-8">
          <div className="rounded-2xl bg-sky-50 border border-sky-100 p-4 sm:p-5 text-center">
            <p className="text-xs font-black text-[#164B9B] uppercase tracking-wide">
              {isTagalog ? "Kabuuang Tanong" : "Total Questions"}
            </p>

            <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-[#164B9B]">
              {attempt.total_questions}
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 sm:p-5 text-center">
            <p className="text-xs font-black text-emerald-700 uppercase tracking-wide">
              {isTagalog ? "Tamang Sagot" : "Correct Answers"}
            </p>

            <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-emerald-700">
              {correctCount}
            </p>
          </div>

          <div className="rounded-2xl bg-rose-50 border border-rose-100 p-4 sm:p-5 text-center">
            <p className="text-xs font-black text-rose-700 uppercase tracking-wide">
              {isTagalog ? "Maling Sagot" : "Incorrect Answers"}
            </p>

            <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-rose-700">
              {incorrectAnswers.length}
            </p>
          </div>
        </div>

        {/* Percentage and progress */}
        <div className="px-4 pb-6 sm:px-8 sm:pb-7">
          <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-slate-500">
            <span>{isTagalog ? "Iyong Iskor" : "Your Score"}</span>

            <span>
              {attempt.score}/{attempt.total_questions} ({percentage}%)
            </span>
          </div>

          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                passed ? "bg-emerald-500" : "bg-rose-500"
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, percentage))}%`,
              }}
            />
          </div>

          <div className="mt-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black ${
                passed
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              {passed ? <Trophy size={15} /> : <RotateCcw size={15} />}

              {passed
                ? isTagalog
                  ? "NAIPASA"
                  : "PASSED"
                : isTagalog
                  ? "HINDI NAIPASA"
                  : "NOT PASSED"}
            </span>

            <span className="text-xs font-medium text-slate-500">
              {isTagalog
                ? "Pamantayan sa pagpasa: 75%"
                : "Passing requirement: 75%"}
            </span>
          </div>
        </div>
      </div>

      {/* Incorrect answers */}
      {incorrectAnswers.length === 0 ? (
        <div className="rounded-3xl border border-[#B8DDF6] bg-white p-6 text-center shadow-sm sm:p-12">
          <div className="mx-auto mb-5 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-3xl bg-emerald-100">
            <Trophy className="h-8 w-8 sm:h-10 sm:w-10 text-emerald-600" />
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-[#164B9B]">
            {isTagalog ? "Perpektong Iskor!" : "Perfect Score!"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-xs sm:text-base text-slate-600 font-medium">
            {isTagalog
              ? "Tama ang lahat ng iyong sagot. Mahusay ang iyong ginawa sa Numbers Championship!"
              : "You answered every question correctly. Excellent work in the Numbers Championship!"}
          </p>
        </div>
      ) : (
        <section>
          <div className="mb-4 sm:mb-5 flex items-center gap-3">
            <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <XCircle className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-[#164B9B]">
                {isTagalog ? "Mga Sagot na Mali" : "Incorrect Answers"}
              </h2>

              <p className="text-xs sm:text-sm font-medium text-slate-600">
                {isTagalog
                  ? "Ito ang mga numero na kailangan mong balikan."
                  : "These are the numbers you should review."}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {incorrectAnswers.map((item) => {
              const number = item.question.letter.trim();
              const showImage = isImageNumber(number);

              return (
                <article
                  key={item.question.id}
                  className="overflow-hidden rounded-3xl border border-[#B8DDF6] bg-white shadow-sm"
                >
                  {/* Question number */}
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3.5 sm:px-5 sm:py-4">
                    <span className="font-extrabold text-slate-700 text-xs sm:text-sm">
                      {isTagalog ? "Tanong" : "Question"} {item.questionNumber}
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700">
                      <XCircle size={13} />
                      {isTagalog ? "Mali" : "Incorrect"}
                    </span>
                  </div>

                  <div className="p-4 sm:p-6">
                    {/* Question text */}
                    <p className="mb-4 sm:mb-5 text-sm sm:text-base font-bold leading-relaxed text-[#454545]">
                      {isTagalog
                        ? item.question.question_tl
                        : item.question.question_en}
                    </p>

                    {/* Number media: images for 1-10, individual videos for 11-20 */}
                    {showImage ? (
                      <div className="mx-auto mb-4 sm:mb-5 flex aspect-video w-full max-w-2xl items-center justify-center overflow-hidden rounded-2xl border border-sky-100 bg-sky-50 p-3 shadow-sm">
                        <img
                          src={`/numbers/${number}.jpg`}
                          alt={`FSL number ${number} sign language`} 
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : NUMBER_TIMESTAMPS[number] ? (
                      <NumberReviewVideo number={number} />
                    ) : (
                      <div className="mx-auto mb-4 sm:mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-sky-50 border border-sky-100 text-3xl font-black text-[#164B9B]">
                        {number}
                      </div>
                    )}

                    {/* Answer comparison */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* User's answer */}
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 sm:p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-black text-rose-700 uppercase tracking-wide">
                          <XCircle size={15} />
                          {isTagalog ? "Iyong Sagot" : "Your Answer"}
                        </div>

                        <p className="text-xl sm:text-2xl font-black text-rose-700 wrap-break-word">
                          {item.answer.selected_answer}
                        </p>
                      </div>

                      {/* Correct answer */}
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 sm:p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-black text-emerald-700 uppercase tracking-wide">
                          <CheckCircle2 size={15} />
                          {isTagalog ? "Tamang Sagot" : "Correct Answer"}
                        </div>

                        <p className="text-xl sm:text-2xl font-black text-emerald-700 wrap-break-word">
                          {item.answer.correct_answer || item.question.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom navigation */}
      <div className="mt-7 sm:mt-8 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={handleBack}
          className="flex h-13 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-[#B8DDF6] bg-white px-6 text-sm sm:text-base font-black text-[#36A9F4] shadow-sm transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-2"
        >
          <ArrowLeft size={19} strokeWidth={2.5} />
          {isTagalog ? "Bumalik sa Resulta" : "Back to Results"}
        </button>

        <button
          type="button"
          onClick={handleTryAgain}
          className="flex h-13 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 text-sm sm:text-base font-black text-white shadow-sm transition hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
        >
          <RotateCcw size={19} strokeWidth={2.5} />
          {isTagalog ? "Subukan Muli" : "Try Again"}
        </button>

        <button
          type="button"
          onClick={handleExit}
          className="flex h-13 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-slate-300 bg-slate-100 px-6 text-sm sm:text-base font-black text-slate-700 transition hover:bg-slate-200 active:translate-y-0.5 active:border-b-2"
        >
          <LogOut size={19} strokeWidth={2.5} />
          {isTagalog ? "Lumabas" : "Exit"}
        </button>
      </div>
    </div>
  );

  return (
    <main className="relative min-h-screen w-full overflow-x-clip bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] px-4 py-6 sm:px-6 sm:py-8">
      {/* Background decorative elements */}
      <div className="pointer-events-none absolute -left-10 top-[40%] h-20 w-40 rounded-full bg-white/50 blur-xl" />
      <div className="pointer-events-none absolute -right-10 top-[26%] h-24 w-44 rounded-full bg-white/60 blur-xl" />

      {isMobileView ? (
        <div className="relative z-10 w-full pb-12 sm:pb-0">
          {renderContent(false)}
        </div>
      ) : (
        <div
          ref={stageOuterRef}
          className="relative z-10 w-full"
          style={{ height: stageFit.height || undefined }}
        >
          <div
            ref={stageInnerRef}
            style={{
              width: PAGE_DESIGN_WIDTH,
              transform: `scale(${stageFit.scale})`,
              transformOrigin: "top left",
            }}
          >
            {renderContent(true)}
          </div>
        </div>
      )}
    </main>
  );
}
