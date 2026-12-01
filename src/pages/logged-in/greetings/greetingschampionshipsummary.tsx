import { useEffect, useMemo, useRef, useState } from "react";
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

const TOTAL_QUESTIONS = 27;
const PASSING_PERCENTAGE = 75;
const VIDEO_END_BUFFER = 0.05;

// Individual FSL greeting videos stored in public/greetings/.
const GREETING_VIDEO_FILES: Record<string, string> = {
  // Greetings Part 1
  Greeting: "greeting.mp4",
  Hi: "hi.mp4",
  Hello: "hello.mp4",
  "Good Morning": "goodmorning.mp4",
  "Good Noon": "goodnoon.mp4",
  "Good Afternoon": "goodafternoons.mp4",
  "Good Evening": "goodevening.mp4",
  "Good Night": "goodnight.mp4",
  "See You Soon": "seeyousoon.mp4",
  "See You Later": "seeyoulater.mp4",
  "See You Tomorrow": "seeyoutommorrows.mp4",
  "See You Next Week": "seeyounextweek.mp4",
  Please: "please.mp4",
  "Thank You": "thankyou.mp4",

  // Greetings Part 2
  Welcome: "welcome.mp4",
  "What Is Your Name?": "whatisyourname.mp4",
  "My Name Is": "mynameis.mp4",
  "Nice to Meet You": "nicetomeetyou.mp4",
  "How Are You?": "howareyou.mp4",
  "I'm Fine": "imfine.mp4",
  "Happy Birthday": "happybirthday.mp4",
  "Happy Valentine": "valentine.mp4",
  "Happy Anniversary": "happyanniversary.mp4",
  "Happy Mother's Day": "happymotherday.mp4",
  "Happy Father's Day": "happyfatherday.mp4",
  "Merry Christmas": "merrychristmas.mp4",
  "Happy New Year": "happynewyear.mp4",
};

// Clip boundaries in seconds for each individual video in public/greetings/.
const GREETING_TIMESTAMPS: Record<string, { start: number; end: number }> = {
  // Greetings Part 1
  Greeting: { start: 0, end: 2 },
  Hi: { start: 1, end: 3 },
  Hello: { start: 0.5, end: 3 },
  "Good Morning": { start: 0.531, end: 4 },
  "Good Noon": { start: 0.8, end: 5 },
  "Good Afternoon": { start: 0.891, end: 5 },
  "Good Evening": { start: 0.78, end: 4 },
  "Good Night": { start: 0.4, end: 4 },
  "See You Soon": { start: 0.69, end: 4 },
  "See You Later": { start: 0.9, end: 5 },
  "See You Tomorrow": { start: 1, end: 4 },
  "See You Next Week": { start: 0.7, end: 5.999 },
  Please: { start: 0.7, end: 3 },
  "Thank You": { start: 1, end: 3 },

  // Greetings Part 2
  Welcome: { start: 0.8, end: 3 },
  "What Is Your Name?": { start: 0.8, end: 5 },
  "My Name Is": { start: 0.7, end: 4 },
  "Nice to Meet You": { start: 1, end: 5 },
  "How Are You?": { start: 0.45, end: 4 },
  "I'm Fine": { start: 0.7, end: 3.6 },
  "Happy Birthday": { start: 0.5, end: 5 },
  "Happy Valentine": { start: 0.4, end: 4.435 },
  "Happy Anniversary": { start: 0.7, end: 6 },
  "Happy Mother's Day": { start: 0.75, end: 6.304 },
  "Happy Father's Day": { start: 0.815, end: 6.807 },
  "Merry Christmas": { start: 0.75, end: 5.558 },
  "Happy New Year": { start: 0.35, end: 5.554 },
};

type GreetingReviewVideoProps = {
  greeting: string;
  isTagalog: boolean;
};

// Keep only one review clip playing at a time, even when two cards are visible.
let activeGreetingReviewVideo: HTMLVideoElement | null = null;

function claimGreetingReviewVideo(video: HTMLVideoElement) {
  if (activeGreetingReviewVideo && activeGreetingReviewVideo !== video) {
    activeGreetingReviewVideo.pause();
  }
  activeGreetingReviewVideo = video;
}

function releaseGreetingReviewVideo(video: HTMLVideoElement) {
  if (activeGreetingReviewVideo === video) {
    activeGreetingReviewVideo = null;
  }
}

/**
 * Automatically plays a review clip when its card is prominently visible.
 * Only one review clip can play at a time. Native controls remain available,
 * and browsers that block audible autoplay get a muted playback fallback.
 */
function GreetingReviewVideo({
  greeting,
  isTagalog,
}: GreetingReviewVideoProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoError, setVideoError] = useState(false);
  const videoFile = GREETING_VIDEO_FILES[greeting];
  const timestamp = GREETING_TIMESTAMPS[greeting];
  const source = videoFile ? `/greetings/${videoFile}` : "";
  const start = timestamp?.start ?? 0;
  const end = timestamp?.end ?? 5;

  useEffect(() => {
    const panel = panelRef.current;
    const video = videoRef.current;
    if (!panel || !video || !source) return;

    let cancelled = false;
    let isPanelVisible = false;
    let metadataReady = video.readyState >= 1;

    setVideoError(false);

    const seekToClipStart = () => {
      if (cancelled) return;
      metadataReady = true;
      video.pause();
      try {
        video.currentTime = start;
      } catch (error) {
        console.error(`Unable to seek ${greeting} review video:`, error);
      }

      if (isPanelVisible) {
        void startVisiblePlayback();
      }
    };

    const startVisiblePlayback = async () => {
      if (cancelled || !isPanelVisible || !metadataReady) return;

      claimGreetingReviewVideo(video);

      try {
        await video.play();
      } catch (playError) {
        if (cancelled || !isPanelVisible) return;

        if (
          playError instanceof DOMException &&
          playError.name === "AbortError"
        ) {
          return;
        }

        // Audible autoplay may be blocked. Retry muted while retaining the
        // native controls so the learner can unmute manually.
        try {
          video.muted = true;
          await video.play();
        } catch (mutedPlayError) {
          if (!cancelled && isPanelVisible) {
            console.warn(
              `Autoplay was unavailable for ${greeting}; native controls remain enabled.`,
              mutedPlayError ?? playError
            );
          }
        }
      }
    };

    const pauseWhenHidden = () => {
      video.pause();
      releaseGreetingReviewVideo(video);
    };

    if (metadataReady) {
      seekToClipStart();
    } else {
      video.addEventListener("loadedmetadata", seekToClipStart, { once: true });
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const shouldPlay =
            entry.isIntersecting && entry.intersectionRatio >= 0.55;

          if (shouldPlay && !isPanelVisible) {
            isPanelVisible = true;
            void startVisiblePlayback();
          } else if (!shouldPlay && isPanelVisible) {
            isPanelVisible = false;
            pauseWhenHidden();
          }
        }
      },
      { threshold: [0, 0.55, 1] }
    );

    observer.observe(panel);

    return () => {
      cancelled = true;
      isPanelVisible = false;
      observer.disconnect();
      video.removeEventListener("loadedmetadata", seekToClipStart);
      video.pause();
      releaseGreetingReviewVideo(video);
    };
  }, [greeting, source, start]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;

    const clipEnd = Number.isFinite(video.duration)
      ? Math.min(end, video.duration)
      : end;
    const playbackEnd = Math.max(start, clipEnd - VIDEO_END_BUFFER);

    if (video.currentTime >= playbackEnd) {
      // Pause at the clip boundary without seeking/reloading the media.
      video.pause();
      releaseGreetingReviewVideo(video);
    }
  };

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    claimGreetingReviewVideo(video);

    const clipEnd = Number.isFinite(video.duration)
      ? Math.min(end, video.duration)
      : end;

    if (
      video.currentTime >= clipEnd - VIDEO_END_BUFFER ||
      video.currentTime < start
    ) {
      video.currentTime = start;
    }
  };

  const handlePause = () => {
    const video = videoRef.current;
    if (video && video.ended) {
      releaseGreetingReviewVideo(video);
    }
  };

  if (!source) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 px-4 text-center text-sm font-semibold text-amber-800">
        {isTagalog
          ? `Walang nakatalagang video para sa ${greeting}.`
          : `No review video is configured for ${greeting}.`}
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950"
    >
      {videoError ? (
        <div className="flex aspect-video items-center justify-center bg-slate-900 px-4 text-center text-sm font-semibold text-white">
          {isTagalog
            ? "Hindi ma-load ang video. Pakisuri ang video file."
            : "The video could not be loaded. Please check the video file."}
        </div>
      ) : (
        <video
          ref={videoRef}
          src={source}
          controls
          playsInline
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay}
          onPause={handlePause}
          onError={() => setVideoError(true)}
          aria-label={`${greeting} FSL sign video`}
          className="aspect-video h-full max-h-[520px] w-full bg-black object-contain"
        />
      )}
    </div>
  );
}

export default function GreetingsChampionshipSummary() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { language } = useLanguage();
  const { user, loading: authLoading } = useAuth();

  const isTagalog = language === "tl";
  const attemptId = searchParams.get("attempt");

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
            ? "Walang nahanap na Greetings Championship attempt."
            : "No Greetings Championship attempt was specified."
        );
        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
          .from("greetings_assessment_attempts")
          .select(
            "id, questions, answers, score, total_questions, status"
          )
          .eq("id", attemptId)
          .eq("user_id", user.id)
          .eq("assessment_type", "championship")
          .eq("status", "completed")
          .maybeSingle();

        if (fetchError) throw fetchError;

        if (!data) {
          throw new Error(
            isTagalog
              ? "Hindi makita ang resulta. Maaaring wala ito o wala kang pahintulot na tingnan ito."
              : "The result could not be found. It may not exist or you may not have permission to view it."
          );
        }

        const questions = data.questions as ChampionshipQuestion[];
        const answers = data.answers as ChampionshipAnswer[];
        const savedTotal = Number(data.total_questions ?? TOTAL_QUESTIONS);

        // Validate against the attempt's saved total so older completed
        // attempts remain accessible after the Championship expanded to 27.
        if (
          !Array.isArray(questions) ||
          !Array.isArray(answers) ||
          !Number.isInteger(savedTotal) ||
          savedTotal <= 0 ||
          questions.length !== savedTotal ||
          answers.length !== savedTotal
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
            Array.isArray(question.options) &&
            question.options.length === 4 &&
            question.options.every((option) => typeof option === "string") &&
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
            Number.isInteger(answer.question_index) &&
            typeof answer.is_correct === "boolean" &&
            typeof answer.answered_at === "string"
        );

        if (!validAnswers) {
          throw new Error(
            isTagalog
              ? "May hindi wastong datos sa naka-save na mga sagot."
              : "The saved answers contain invalid data."
          );
        }

        const questionIds = new Set(questions.map((question) => question.id));
        if (questionIds.size !== savedTotal) {
          throw new Error(
            isTagalog
              ? "May magkakaparehong question ID sa naka-save na resulta."
              : "Duplicate question IDs were found in the saved result."
          );
        }

        const answerIds = new Set(answers.map((answer) => answer.question_id));
        if (answerIds.size !== savedTotal) {
          throw new Error(
            isTagalog
              ? "May nawawala o dobleng sagot sa naka-save na resulta."
              : "Missing or duplicate answers were found in the saved result."
          );
        }

        const questionIndexById = new Map(
          questions.map((question, index) => [question.id, index])
        );
        const allAnswersMatch = answers.every(
          (answer) =>
            questionIds.has(answer.question_id) &&
            answer.question_index >= 0 &&
            answer.question_index < savedTotal &&
            questionIndexById.get(answer.question_id) === answer.question_index
        );

        if (!allAnswersMatch) {
          throw new Error(
            isTagalog
              ? "Hindi magkatugma ang mga tanong at sagot sa resultang ito."
              : "The questions and answers in this result do not match."
          );
        }

        const savedScore = Number(data.score);
        if (
          !Number.isInteger(savedScore) ||
          savedScore < 0 ||
          savedScore > savedTotal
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
        console.error("Error loading Greetings Championship summary:", err);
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
        if (!cancelled) setLoading(false);
      }
    };

    void loadAttempt();

    return () => {
      cancelled = true;
    };
  }, [attemptId, user?.id, authLoading, isTagalog]);

  // Match each answer with its original question and retain question order.
  const incorrectAnswers = useMemo<IncorrectAnswer[]>(() => {
    if (!attempt) return [];

    const questionMap = new Map(
      attempt.questions.map((question, index) => [
        question.id,
        { question, index },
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

        if (selectedAnswer === correctAnswer) return null;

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
      navigate("/greetings");
      return;
    }
    navigate(`/greetingscomplete?attempt=${encodeURIComponent(attemptId)}`);
  };

  const handleTryAgain = () => {
    navigate("/greetingschampionship?newAttempt=true");
  };

  const handleExit = () => {
    navigate("/greetings");
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] px-6">
        <Loader2 className="w-12 h-12 text-[#36A9F4] animate-spin mb-4" />
        <p className="text-center text-[#164B9B] font-black">
          {isTagalog
            ? "Inihahanda ang iyong resulta..."
            : "Loading your greetings championship summary..."}
        </p>
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] p-4 sm:p-6">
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
            {isTagalog ? "Bumalik" : "Back"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="relative min-h-screen w-full overflow-x-clip bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] px-4 py-6 sm:px-6 sm:py-8">
      {/* Background decorative elements */}
      <div className="pointer-events-none absolute -left-10 top-[40%] h-20 w-40 rounded-full bg-white/50 blur-xl" />
      <div className="pointer-events-none absolute -right-10 top-[26%] h-24 w-44 rounded-full bg-white/60 blur-xl" />

      <div className="relative z-10 mx-auto max-w-4xl">
        {/* Back to result */}
        <button
          type="button"
          onClick={handleBack}
          className="mb-5 sm:mb-6 inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#B8DDF6] bg-white px-4 py-2.5 sm:py-3 text-sm sm:text-base font-extrabold text-[#36A9F4] shadow-sm transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-2"
        >
          <ArrowLeft size={19} strokeWidth={2.5} />
          <span>{isTagalog ? "Bumalik" : "Back"}</span>
        </button>

        {/* Summary header and score */}
        <div className="mb-6 sm:mb-8 overflow-hidden rounded-3xl bg-white shadow-sm border border-[#B8DDF6]">
          <div className="bg-linear-to-r from-[#36A9F4] to-[#164B9B] px-5 py-7 text-center text-white sm:px-10 sm:py-8">
            <div className="mx-auto mb-3.5 sm:mb-4 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-white/20">
              <BookOpen size={30} className="sm:h-8.5 sm:w-8.5" />
            </div>
            <h1 className="text-2xl font-black sm:text-4xl">
              {isTagalog
                ? "Buod ng Greetings Championship"
                : "Greetings Championship Summary"}
            </h1>
            <p className="mt-2 text-xs sm:text-base text-sky-100 font-medium">
              {isTagalog
                ? "Suriin ang mga sagot na kailangan mo pang pag-aralan."
                : "Review the answers you need to study further."}
            </p>
          </div>

          {/* Score cards */}
          <div className="grid grid-cols-1 gap-3 sm:gap-4 p-4 sm:grid-cols-3 sm:p-8">
            <div className="rounded-2xl bg-sky-50 border border-sky-100 p-4 sm:p-5 text-center">
              <p className="text-[11px] sm:text-xs font-black text-[#164B9B] uppercase tracking-wide">
                {isTagalog ? "Kabuuang Tanong" : "Total Questions"}
              </p>
              <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-[#164B9B]">
                {attempt.total_questions}
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 sm:p-5 text-center">
              <p className="text-[11px] sm:text-xs font-black text-emerald-700 uppercase tracking-wide">
                {isTagalog ? "Tamang Sagot" : "Correct Answers"}
              </p>
              <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-emerald-700">
                {correctCount}
              </p>
            </div>

            <div className="rounded-2xl bg-rose-50 border border-rose-100 p-4 sm:p-5 text-center">
              <p className="text-[11px] sm:text-xs font-black text-rose-700 uppercase tracking-wide">
                {isTagalog ? "Maling Sagot" : "Incorrect Answers"}
              </p>
              <p className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-black text-rose-700">
                {incorrectAnswers.length}
              </p>
            </div>
          </div>

          {/* Percentage and progress */}
          <div className="px-4 pb-6 sm:px-8 sm:pb-7">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-extrabold text-slate-500">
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
            <div className="mx-auto mb-5 flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-3xl bg-emerald-100">
              <Trophy className="h-9 w-9 sm:h-10 sm:w-10 text-emerald-600" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#164B9B]">
              {isTagalog ? "Perpektong Iskor!" : "Perfect Score!"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs sm:text-base text-slate-600 font-medium">
              {isTagalog
                ? "Tama ang lahat ng iyong sagot. Mahusay ang iyong ginawa sa Greetings Championship!"
                : "You answered every question correctly. Excellent work in the Greetings Championship!"}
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
                    ? "Ito ang mga bati na kailangan mong balikan. Panoorin muli ang bawat FSL sign."
                    : "These are the greetings you should review. Watch each FSL sign again."}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {incorrectAnswers.map((item) => (
                <article
                  key={item.question.id}
                  className="overflow-hidden rounded-3xl border border-[#B8DDF6] bg-white shadow-sm"
                >
                  {/* Question number */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3.5 sm:px-5 sm:py-4">
                    <span className="font-extrabold text-slate-700 text-xs sm:text-sm">
                      {isTagalog ? "Tanong" : "Question"} {item.questionNumber}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700">
                      <XCircle size={14} />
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

                    {/* Matching individual FSL video */}
                    <div className="mb-4 sm:mb-5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#164B9B]">
                          {isTagalog ? "Video ng Senyas" : "FSL Sign Video"}
                        </h3>
                        <span className="text-xs font-bold text-slate-500">
                          {item.question.letter}
                        </span>
                      </div>
                      <GreetingReviewVideo
                        greeting={item.question.letter}
                        isTagalog={isTagalog}
                      />
                    </div>

                    {/* Answer comparison */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 sm:p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-rose-700 uppercase tracking-wide">
                          <XCircle size={15} className="shrink-0" />
                          {isTagalog ? "Iyong Sagot" : "Your Answer"}
                        </div>
                        <p className="text-base sm:text-xl font-black text-rose-700 wrap-break-word">
                          {item.answer.selected_answer}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 sm:p-4">
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-emerald-700 uppercase tracking-wide">
                          <CheckCircle2 size={15} className="shrink-0" />
                          {isTagalog ? "Tamang Sagot" : "Correct Answer"}
                        </div>
                        <p className="text-base sm:text-xl font-black text-emerald-700 wrap-break-word">
                          {item.answer.correct_answer || item.question.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Bottom navigation */}
        <div className="mt-6 sm:mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleBack}
            className="flex min-h-12 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-[#B8DDF6] bg-white px-5 sm:px-6 py-3.5 text-sm sm:text-base font-black text-[#36A9F4] shadow-sm transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-2"
          >
            <ArrowLeft size={19} strokeWidth={2.5} />
            {isTagalog ? "Bumalik" : "Back"}
          </button>

          <button
            type="button"
            onClick={handleTryAgain}
            className="flex min-h-12 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 sm:px-6 py-3.5 text-sm sm:text-base font-black text-white shadow-sm transition hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
          >
            <RotateCcw size={19} strokeWidth={2.5} />
            {isTagalog ? "Subukan Muli" : "Try Again"}
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="flex min-h-12 sm:h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 border-slate-300 bg-slate-100 px-5 sm:px-6 py-3.5 text-sm sm:text-base font-black text-slate-700 transition hover:bg-slate-200 active:translate-y-0.5 active:border-b-2"
          >
            <LogOut size={19} strokeWidth={2.5} />
            {isTagalog ? "Lumabas" : "Exit"}
          </button>
        </div>
      </div>
    </main>
  );
}
