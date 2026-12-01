import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCcw,
  Award,
  Languages,
  Volume2,
  VolumeX,
} from "lucide-react";

import { useLanguage } from "../../../context/LanguageContext";
import { useAudio } from "../../../context/AudioContext";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";
import { playAlphabetSound } from "../../../lib/alphabetSoundEffects";

const GREETINGS_PART_2 = [
  "Welcome",
  "What Is Your Name?",
  "My Name Is",
  "Nice to Meet You",
  "How Are You?",
  "I'm Fine",
  "Happy Birthday",
  "Happy Valentine",
  "Happy Anniversary",
  "Happy Mother's Day",
  "Happy Father's Day",
  "Merry Christmas",
  "Happy New Year",
];

const PART_KEY = "part_2";
const QUICK_TEST_LENGTH = 3;
const VIDEO_END_BUFFER = 0.05;

const GREETING_VIDEO_FILES: Record<string, string> = {
  "Welcome": "welcome.mp4",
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

// Clip boundaries in seconds for the individual videos in public/greetings/.
const GREETING_TIMESTAMPS: Record<string, { start: number; end: number }> = {
  "Welcome": { start: 0.8, end: 3 },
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

const PAGE_DESIGN_WIDTH = 1366;
const MOBILE_MAX_WIDTH = 1023;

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

// Indexes inside GREETINGS_PART_2: 0-5 = Welcome to How Are You?, 6-12 = I'm Fine to Happy New Year
const CHECKPOINTS = {
  1: { start: 0, end: 5, nextIndex: 6, label: "Welcome - How Are You?" },
  2: { start: 6, end: 12, nextIndex: 12, label: "I'm Fine - Happy New Year" },
} as const;

const DESCRIPTIONS_EN: Record<string, string> = {
  "Welcome": "Start with one open hand near your mouth. Move it outward, then extend your other hand forward with its palm facing upward.",
  "What Is Your Name?": "Raise one index finger upright in front of your chest. Form the demonstrated handshape with your other hand and bring your hands together.",
  "My Name Is": "Point toward yourself with one index finger near your chest. Then bring both hands together in front of your body and follow the demonstrated finger movement.",
  "Nice to Meet You": "Place one open hand horizontally over your other hand in front of your chest. Move your hands together following the instructor's demonstration.",
  "How Are You?": "Raise both hands in front of your chest with your thumbs pointing upward. Move your hands toward each other as demonstrated.",
  "I'm Fine": "Open your hand and spread your fingers apart. Keep your palm facing your chest, then touch your thumb against your chest twice to sign I'm Fine.",
  "Happy Birthday": "Bring both hands near your chest. Move your hands upward toward your mouth, then open your hands and move them outward as demonstrated.",
  "Happy Valentine": "Raise both hands in front of your chest and form the demonstrated two-finger handshapes. Follow the instructor's finger positioning and movement.",
  "Happy Anniversary": "Move one open hand across your chest, then bring your other hand toward the center of your body. Follow the demonstrated sequence.",
  "Happy Mother's Day": "Raise one open hand beside your face and move it outward. Then bring your hand toward your chin and chest before crossing your arms in front of your body.",
  "Happy Father's Day": "Move one open hand from near your mouth toward your chest. Then bring your hands across the front of your body as demonstrated.",
  "Merry Christmas": "Using both hands, keep all your fingers extended and close together. Start near your neck and move both hands horizontally in a circular, waving motion down toward your chest. Next, position your hands in front of the upper part of your nose and make a circular movement downward toward your chest, imitating the appearance of Christmas lights.",
  "Happy New Year": "Raise both open hands in front of your chest with palms facing upward. Move your hands forward and upward following the demonstrated motion.",
};

const DESCRIPTIONS_TL: Record<string, string> = {
  "Welcome": "Magsimula sa isang bukas na kamay malapit sa iyong bibig. Igalaw ito palabas, pagkatapos ay iunat ang kabilang kamay pasulong na nakaharap paitaas ang palad.",
  "What Is Your Name?": "Itaas ang isang hintuturo nang tuwid sa harap ng iyong dibdib. Bumuo ng tamang hugis ng kamay sa kabilang kamay at paglapitin ang mga ito.",
  "My Name Is": "Ituro ang iyong sarili gamit ang isang hintuturo malapit sa dibdib. Pagkatapos ay paglapitin ang dalawang kamay sa harap ng katawan.",
  "Nice to Meet You": "Ilagay ang isang bukas na kamay nang pahalang sa ibabaw ng kabilang kamay sa harap ng dibdib. Igalaw ang mga kamay nang sabay.",
  "How Are You?": "Itaas ang parehong kamay sa harap ng iyong dibdib na nakaturo paitaas ang mga hinlalaki. Igalaw ang mga kamay papalapit sa isa't isa.",
  "I'm Fine": "Buksan ang iyong kamay at paglayuin ang mga daliri. Panatilihing nakaharap ang palad sa iyong dibdib, pagkatapos ay idikit ang hinlalaki sa dibdib nang dalawang beses.",
  "Happy Birthday": "Dalhin ang parehong kamay malapit sa iyong dibdib. Igalaw ito paitaas patungo sa bibig, pagkatapos ay buksan ang mga kamay palabas.",
  "Happy Valentine": "Itaas ang parehong kamay sa harap ng dibdib at bumuo ng ipinakitang hugis ng daliri. Sundin ang posisyon ng guro.",
  "Happy Anniversary": "Igalaw ang isang bukas na kamay sa kabuuan ng iyong dibdib, pagkatapos ay dalhin ang kabilang kamay sa gitna ng katawan.",
  "Happy Mother's Day": "Itaas ang isang bukas na kamay sa tabi ng mukha at igalaw palabas. Dalhin ang kamay sa baba at dibdib bago i-krus ang mga braso.",
  "Happy Father's Day": "Igalaw ang isang bukas na kamay mula malapit sa bibig patungo sa dibdib. Dalhin ang mga kamay sa harap ng katawan.",
  "Merry Christmas": "Gamit ang parehong kamay, panatilihing nakaunat at magkakalapit ang mga daliri. Magsimula malapit sa leeg at igalaw nang pahalang at paikot pababa sa dibdib. Pagkatapos ay ilagay sa harap ng ilong at gumawa ng paikot na galaw pababa para gayahin ang Christmas lights.",
  "Happy New Year": "Itaas ang parehong bukas na kamay sa harap ng dibdib na nakaharap paitaas ang mga palad. Igalaw ang mga kamay pasulong at paitaas.",
};

type CheckpointNumber = 1 | 2;

type QuickTestQuestion = {
  questionEn: string;
  questionTl: string;
  greeting: string;
  answer: string;
  options: string[];
};

type ProgressErrorKey =
  | "save"
  | "load"
  | "signIn"
  | "startTest"
  | "saveAnswer"
  | "saveQuestion"
  | "completeTest";

const ERROR_MESSAGES: Record<ProgressErrorKey, { en: string; tl: string }> = {
  save: {
    en: "Your progress could not be saved. Please check your connection and try again.",
    tl: "Hindi na-save ang iyong progreso. Pakisuri ang iyong internet connection at subukan muli.",
  },
  load: {
    en: "Unable to load your saved progress. Please refresh the page and try again.",
    tl: "Hindi ma-load ang iyong na-save na progreso. Pakisubukang i-refresh ang page.",
  },
  signIn: {
    en: "You must be signed in to access your progress.",
    tl: "Kailangan mong mag-sign in upang ma-access ang iyong progreso.",
  },
  startTest: {
    en: "Unable to start the Quick Test. Please try again.",
    tl: "Hindi masimulan ang pagsusulit. Pakisubukang muli.",
  },
  saveAnswer: {
    en: "Your answer could not be saved. Please try again.",
    tl: "Hindi na-save ang iyong sagot. Pakisubukang muli.",
  },
  saveQuestion: {
    en: "Unable to save your current question. Please try again.",
    tl: "Hindi ma-save ang kasalukuyang tanong. Pakisubukang muli.",
  },
  completeTest: {
    en: "Unable to complete the Quick Test. Please try again.",
    tl: "Hindi makumpleto ang Quick Test. Pakisubukang muli.",
  },
};

const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const createQuickTestQuestions = (
  checkpointNumber: CheckpointNumber
): QuickTestQuestion[] => {
  const checkpoint = CHECKPOINTS[checkpointNumber];

  const questionPool = shuffle(
    GREETINGS_PART_2.slice(checkpoint.start, checkpoint.end + 1)
  ).slice(0, QUICK_TEST_LENGTH);

  return questionPool.map((item) => {
    const distractors = shuffle(
      GREETINGS_PART_2.filter((candidate) => candidate !== item)
    ).slice(0, 3);

    return {
      questionEn: "Which greeting matches this FSL sign?",
      questionTl: "Anong bati ang ipinapakita sa senyas na ito?",
      greeting: item,
      answer: item,
      options: shuffle([item, ...distractors]),
    };
  });
};

const getCheckpointNumber = (index: number): CheckpointNumber =>
  index <= CHECKPOINTS[1].end ? 1 : 2;

const emptyAnswers = (): (string | null)[] =>
  Array(QUICK_TEST_LENGTH).fill(null);

const playVideoWithAutoplayFallback = (video: HTMLVideoElement) => {
  // Try normal playback first. If audible autoplay is blocked, retry muted.
  video.muted = false;
  const playRequest = video.play();

  if (playRequest && typeof playRequest.catch === "function") {
    playRequest.catch(() => {
      video.muted = true;
      video.play().catch(() => {
        // Playback may still be blocked by the browser or unavailable media.
      });
    });
  }
};

const chunkyButton =
  "flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border-b-4 px-2.5 text-sm font-extrabold " +
  "whitespace-nowrap sm:h-12 sm:gap-2 sm:px-3 md:px-4 md:text-base " +
  "transition-all duration-150 select-none " +
  "hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 " +
  "motion-reduce:transition-none motion-reduce:hover:transform-none";

export default function GreetingsTutorialPart2() {
  const navigate = useNavigate();
  const { language, toggleLanguage } = useLanguage();
  const { isPlaying, volume, toggleMusic } = useAudio();
  const { user, loading: authLoading } = useAuth();

  const isTagalog = language === "tl";
  const isMobileView = useIsMobileView();

  const {
    outerRef: stageOuterRef,
    innerRef: stageInnerRef,
    fit: stageFit,
  } = useFitWidth(PAGE_DESIGN_WIDTH, !isMobileView);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isQuickTest, setIsQuickTest] = useState(false);
  const [testIndex, setTestIndex] = useState(0);
  const [questions, setQuestions] = useState<QuickTestQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptCheckpoint, setAttemptCheckpoint] =
    useState<CheckpointNumber | null>(null);

  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<(string | null)[]>(emptyAnswers());

  const [progressLoading, setProgressLoading] = useState(true);
  const [progressSaving, setProgressSaving] = useState(false);
  const [progressError, setProgressError] = useState<ProgressErrorKey | null>(
    null
  );

  const videoRef = useRef<HTMLVideoElement>(null);
  const testVideoRef = useRef<HTMLVideoElement>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingSaves = useRef(0);

  const completionRef = useRef<{
    score: number | null;
    completedAt: string | null;
  }>({ score: null, completedAt: null });

  const total = GREETINGS_PART_2.length;
  const currentGreeting = GREETINGS_PART_2[currentIndex];
  const timestamp = GREETING_TIMESTAMPS[currentGreeting] ?? { start: 0, end: 5 };
  const greetingVideoSrc = `/greetings/${GREETING_VIDEO_FILES[currentGreeting]}`;
  const description = isTagalog
    ? DESCRIPTIONS_TL[currentGreeting]
    : DESCRIPTIONS_EN[currentGreeting];
  const isMusicActive = isPlaying && volume > 0;

  const isCheckpointEnd =
    currentIndex === CHECKPOINTS[1].end || currentIndex === CHECKPOINTS[2].end;

  const currentTestQuestion = questions[testIndex];
  const testTimestamp = currentTestQuestion
    ? GREETING_TIMESTAMPS[currentTestQuestion.greeting] ?? { start: 0, end: 5 }
    : timestamp;
  const testVideoSrc = currentTestQuestion
    ? `/greetings/${GREETING_VIDEO_FILES[currentTestQuestion.greeting]}`
    : greetingVideoSrc;

  const errorText = progressError
    ? isTagalog
      ? ERROR_MESSAGES[progressError].tl
      : ERROR_MESSAGES[progressError].en
    : "";

  // --------------------------------------------------
  // SAVE PART 2 PROGRESS (queued, one at a time)
  // --------------------------------------------------

  const saveProgress = (
    greetingIndex: number,
    questionIndex: number,
    savedAnswers: (string | null)[],
    quickTestMode: boolean,
    completion?: { score: number; completedAt: string }
  ): Promise<void> => {
    if (!user) {
      return Promise.reject(new Error("No authenticated user."));
    }

    const result = completion ?? completionRef.current;

    const progressData = {
      user_id: user.id,
      part_key: PART_KEY,
      tutorial_current_index: greetingIndex,
      tutorial_is_quick_test: quickTestMode,
      tutorial_test_index: questionIndex,
      tutorial_answers: savedAnswers,
      tutorial_score: result.score,
      tutorial_total_questions: result.completedAt ? QUICK_TEST_LENGTH : null,
      tutorial_completed_at: result.completedAt,
      updated_at: new Date().toISOString(),
    };

    pendingSaves.current += 1;
    setProgressSaving(true);
    setProgressError(null);

    const request = saveQueue.current.then(async () => {
      const { error } = await supabase
        .from("greetings_progress")
        .upsert(progressData, { onConflict: "user_id,part_key" });

      if (error) throw error;
    });

    saveQueue.current = request.then(
      () => undefined,
      () => undefined
    );

    return request
      .then(() => {
        if (completion) completionRef.current = completion;
      })
      .catch((error) => {
        console.error("Unable to save Part 2 greetings progress:", error);
        setProgressError("save");
        throw error;
      })
      .finally(() => {
        pendingSaves.current -= 1;

        if (pendingSaves.current === 0) {
          setProgressSaving(false);
        }
      });
  };

  // --------------------------------------------------
  // QUICK TEST: START / RESUME
  // --------------------------------------------------

  const startQuickTest = async (checkpointNumber: CheckpointNumber) => {
    if (!user) throw new Error("No authenticated user.");

    const generatedQuestions = createQuickTestQuestions(checkpointNumber);
    const initialAnswers = emptyAnswers();

    const { data, error } = await supabase
      .from("greetings_assessment_attempts")
      .insert({
        user_id: user.id,
        assessment_type: "quick_test",
        part_key: PART_KEY,
        checkpoint_number: checkpointNumber,
        questions: generatedQuestions,
        answers: initialAnswers,
        score: 0,
        total_questions: QUICK_TEST_LENGTH,
        status: "in_progress",
        started_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error) throw error;

    await saveProgress(currentIndex, 0, initialAnswers, true);

    setQuestions(generatedQuestions);
    setAnswers(initialAnswers);
    setTestIndex(0);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setAttemptId(data.id);
    setAttemptCheckpoint(checkpointNumber);
    setIsQuickTest(true);
  };

  const openQuickTest = async (checkpointNumber: CheckpointNumber) => {
    if (
      attemptId &&
      attemptCheckpoint === checkpointNumber &&
      questions.length === QUICK_TEST_LENGTH
    ) {
      await saveProgress(currentIndex, testIndex, answers, true);

      const savedAnswer = answers[testIndex] ?? null;
      setSelectedAnswer(savedAnswer);
      setIsCorrect(
        savedAnswer === null
          ? null
          : savedAnswer === questions[testIndex].answer
      );
      setIsQuickTest(true);
      return;
    }

    await startQuickTest(checkpointNumber);
  };

  // --------------------------------------------------
  // LOAD SAVED PROGRESS AND ACTIVE ATTEMPT
  // --------------------------------------------------

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setProgressLoading(false);
      setProgressError("signIn");
      return;
    }

    let isMounted = true;

    const loadProgress = async () => {
      setProgressLoading(true);
      setProgressError(null);

      try {
        const { data, error } = await supabase
          .from("greetings_progress")
          .select(
            "tutorial_current_index, tutorial_is_quick_test, tutorial_test_index, tutorial_score, tutorial_completed_at"
          )
          .eq("user_id", user.id)
          .eq("part_key", PART_KEY)
          .maybeSingle();

        if (error) throw error;
        if (!isMounted) return;
        if (!data) return;

        const safeGreetingIndex = Math.min(
          Math.max(Number(data.tutorial_current_index ?? 0), 0),
          GREETINGS_PART_2.length - 1
        );

        setCurrentIndex(safeGreetingIndex);

        completionRef.current = {
          score:
            data.tutorial_score === null || data.tutorial_score === undefined
              ? null
              : Number(data.tutorial_score),
          completedAt: data.tutorial_completed_at ?? null,
        };

        if (data.tutorial_completed_at) {
          setIsQuickTest(false);
          return;
        }

        if (!data.tutorial_is_quick_test) return;

        const checkpointNumber = getCheckpointNumber(safeGreetingIndex);

        const { data: attempt, error: attemptError } = await supabase
          .from("greetings_assessment_attempts")
          .select("id, questions, answers, checkpoint_number")
          .eq("user_id", user.id)
          .eq("part_key", PART_KEY)
          .eq("assessment_type", "quick_test")
          .eq("checkpoint_number", checkpointNumber)
          .eq("status", "in_progress")
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (attemptError) throw attemptError;
        if (!isMounted) return;
        if (!attempt) return;

        const restoredQuestions = Array.isArray(attempt.questions)
          ? (attempt.questions as QuickTestQuestion[])
          : [];

        if (restoredQuestions.length !== QUICK_TEST_LENGTH) return;

        const attemptAnswers = Array.isArray(attempt.answers)
          ? attempt.answers
          : [];

        const restoredAnswers = Array.from(
          { length: QUICK_TEST_LENGTH },
          (_, index) =>
            typeof attemptAnswers[index] === "string"
              ? (attemptAnswers[index] as string)
              : null
        );

        const safeTestIndex = Math.min(
          Math.max(Number(data.tutorial_test_index ?? 0), 0),
          QUICK_TEST_LENGTH - 1
        );

        const restoredAnswer = restoredAnswers[safeTestIndex];

        setQuestions(restoredQuestions);
        setAnswers(restoredAnswers);
        setTestIndex(safeTestIndex);
        setAttemptId(attempt.id);
        setAttemptCheckpoint(checkpointNumber);
        setSelectedAnswer(restoredAnswer);
        setIsCorrect(
          restoredAnswer === null
            ? null
            : restoredAnswer === restoredQuestions[safeTestIndex].answer
        );
        setIsQuickTest(true);
      } catch (error) {
        console.error("Unable to load Part 2 greetings progress:", error);
        if (isMounted) setProgressError("load");
      } finally {
        if (isMounted) setProgressLoading(false);
      }
    };

    void loadProgress();

    return () => {
      isMounted = false;
    };
  }, [user, authLoading]);

  // --------------------------------------------------
  // VIDEO AUTOPLAY AND CLIP SEGMENT EFFECTS
  // --------------------------------------------------

  useEffect(() => {
    if (isQuickTest) return;

    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;

    const startLessonVideo = () => {
      if (cancelled) return;

      video.pause();
      video.currentTime = timestamp.start;
      playVideoWithAutoplayFallback(video);
    };

    if (video.readyState >= 1) {
      startLessonVideo();
    } else {
      video.addEventListener("loadedmetadata", startLessonVideo, {
        once: true,
      });
    }

    return () => {
      cancelled = true;
      video.pause();
      video.removeEventListener("loadedmetadata", startLessonVideo);
    };
  }, [greetingVideoSrc, timestamp.start, isQuickTest]);

  useEffect(() => {
    if (!isQuickTest || questions.length === 0) return;

    const video = testVideoRef.current;
    if (!video) return;

    let cancelled = false;

    const startTestVideo = () => {
      if (cancelled) return;

      video.pause();
      video.currentTime = testTimestamp.start;
      playVideoWithAutoplayFallback(video);
    };

    if (video.readyState >= 1) {
      startTestVideo();
    } else {
      video.addEventListener("loadedmetadata", startTestVideo, {
        once: true,
      });
    }

    return () => {
      cancelled = true;
      video.pause();
      video.removeEventListener("loadedmetadata", startTestVideo);
    };
  }, [isQuickTest, testIndex, testVideoSrc, testTimestamp.start, questions.length]);

  // --------------------------------------------------
  // GREETING PICKER AUTO-SCROLL
  // --------------------------------------------------

  useEffect(() => {
    if (isQuickTest) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    chipRefs.current[currentIndex]?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [currentIndex, isQuickTest]);

  // --------------------------------------------------
  // VIDEO CONTROLS
  // --------------------------------------------------

  const getTestTimestamp = () => {
    const question = questions[testIndex];
    return (
      (question && GREETING_TIMESTAMPS[question.greeting]) ?? {
        start: 0,
        end: 5,
      }
    );
  };

  const handleVideoTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;

    if (
      timestamp.end > timestamp.start &&
      video.currentTime >= timestamp.end - VIDEO_END_BUFFER
    ) {
      video.pause();
    }
  };

  const handleTestVideoTimeUpdate = () => {
    const video = testVideoRef.current;
    if (!video || questions.length === 0) return;

    const questionTimestamp = getTestTimestamp();

    if (
      questionTimestamp.end > questionTimestamp.start &&
      video.currentTime >= questionTimestamp.end - VIDEO_END_BUFFER
    ) {
      video.pause();
    }
  };

  const handleVideoPlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (
      video.currentTime >= timestamp.end - 0.1 ||
      video.currentTime < timestamp.start
    ) {
      video.currentTime = timestamp.start;
    }
  };

  const handleTestVideoPlay = () => {
    const video = testVideoRef.current;
    if (!video || questions.length === 0) return;

    const questionTimestamp = getTestTimestamp();

    if (
      video.currentTime >= questionTimestamp.end - 0.1 ||
      video.currentTime < questionTimestamp.start
    ) {
      video.currentTime = questionTimestamp.start;
    }
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = timestamp.start;
    video.play().catch(() => {});
  };

  const handleTestReplay = () => {
    const video = testVideoRef.current;
    if (!video || questions.length === 0) return;

    video.currentTime = getTestTimestamp().start;
    video.play().catch(() => {});
  };

  // --------------------------------------------------
  // TUTORIAL NAVIGATION
  // --------------------------------------------------

  const handleGreetingChange = async (index: number) => {
    if (index < 0 || index >= GREETINGS_PART_2.length) return;

    if (currentIndex <= CHECKPOINTS[1].end && index > CHECKPOINTS[1].end) {
      return;
    }

    try {
      await saveProgress(index, testIndex, answers, false);
      setCurrentIndex(index);
    } catch {}
  };

  const handleNext = async () => {
    if (progressSaving) return;

    if (isCheckpointEnd) {
      const checkpointNumber = getCheckpointNumber(currentIndex);

      try {
        await openQuickTest(checkpointNumber);
      } catch (error) {
        console.error(
          `Unable to start Checkpoint ${checkpointNumber}:`,
          error
        );
        setProgressError("startTest");
      }

      return;
    }

    const nextIndex = currentIndex + 1;

    try {
      await saveProgress(nextIndex, testIndex, answers, false);
      setCurrentIndex(nextIndex);
    } catch {}
  };

  // --------------------------------------------------
  // QUICK TEST ANSWERS
  // --------------------------------------------------

  const handleAnswerSelect = async (option: string) => {
    if (
      !user ||
      selectedAnswer !== null ||
      progressSaving ||
      !attemptId ||
      questions.length !== QUICK_TEST_LENGTH
    ) {
      return;
    }

    const currentQuestion = questions[testIndex];

    if (!currentQuestion.options.includes(option)) return;

    const answerIsCorrect = option === currentQuestion.answer;
    const updatedAnswers = [...answers];
    updatedAnswers[testIndex] = option;

    try {
      const { error } = await supabase
        .from("greetings_assessment_attempts")
        .update({ answers: updatedAnswers })
        .eq("id", attemptId)
        .eq("user_id", user.id)
        .eq("part_key", PART_KEY);

      if (error) throw error;

      await saveProgress(currentIndex, testIndex, updatedAnswers, true);

      setAnswers(updatedAnswers);
      setSelectedAnswer(option);
      setIsCorrect(answerIsCorrect);
      playAlphabetSound(answerIsCorrect ? "correct" : "incorrect");
    } catch (error) {
      console.error("Unable to save Quick Test answer:", error);
      setProgressError("saveAnswer");
    }
  };

  const resetQuickTestState = () => {
    setAnswers(emptyAnswers());
    setTestIndex(0);
    setQuestions([]);
    setAttemptId(null);
    setAttemptCheckpoint(null);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setIsQuickTest(false);
  };

  const handleNextTestQuestion = async () => {
    if (
      !user ||
      selectedAnswer === null ||
      progressSaving ||
      !attemptId ||
      questions.length !== QUICK_TEST_LENGTH
    ) {
      return;
    }

    if (testIndex < questions.length - 1) {
      const nextTestIndex = testIndex + 1;

      try {
        await saveProgress(currentIndex, nextTestIndex, answers, true);

        setTestIndex(nextTestIndex);

        const nextAnswer = answers[nextTestIndex] ?? null;
        setSelectedAnswer(nextAnswer);
        setIsCorrect(
          nextAnswer === null
            ? null
            : nextAnswer === questions[nextTestIndex].answer
        );
      } catch (error) {
        console.error("Unable to move to the next question:", error);
        setProgressError("saveQuestion");
      }

      return;
    }

    const score = answers.reduce<number>(
      (totalScore, answer, index) =>
        answer === questions[index].answer ? totalScore + 1 : totalScore,
      0
    );

    const completedAt = new Date().toISOString();
    const checkpointNumber =
      attemptCheckpoint ?? getCheckpointNumber(currentIndex);

    try {
      const { error: attemptError } = await supabase
        .from("greetings_assessment_attempts")
        .update({
          answers,
          score,
          total_questions: QUICK_TEST_LENGTH,
          status: "completed",
          completed_at: completedAt,
        })
        .eq("id", attemptId)
        .eq("user_id", user.id)
        .eq("part_key", PART_KEY);

      if (attemptError) throw attemptError;

      if (checkpointNumber === 1) {
        await saveProgress(
          CHECKPOINTS[1].nextIndex,
          0,
          emptyAnswers(),
          false
        );

        setCurrentIndex(CHECKPOINTS[1].nextIndex);
        resetQuickTestState();
      } else {
        await saveProgress(
          CHECKPOINTS[2].nextIndex,
          0,
          emptyAnswers(),
          false,
          { score, completedAt }
        );

        resetQuickTestState();
        navigate("/greetings");
      }
    } catch (error) {
      console.error("Unable to complete Quick Test:", error);
      setProgressError("completeTest");
    }
  };

  const handleQuickTestBack = async () => {
    if (progressSaving) return;

    try {
      await saveProgress(currentIndex, testIndex, answers, false);

      setIsQuickTest(false);
      setSelectedAnswer(null);
      setIsCorrect(null);
    } catch {}
  };

  // --------------------------------------------------
  // SHARED UI PIECES
  // --------------------------------------------------

  const errorBanner = errorText ? (
    <div
      role="alert"
      className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm font-semibold text-rose-700"
    >
      {errorText}
    </div>
  ) : null;

  const savingNote = progressSaving ? (
    <p className="mb-3 text-xs font-medium text-slate-500">
      {isTagalog ? "Sine-save ang progreso..." : "Saving progress..."}
    </p>
  ) : null;

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (authLoading || progressLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#E4F4FF] px-4">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[#B8DDF6] border-t-[#36A9F4]" />
          <p className="font-bold text-[#164B9B]">
            {isTagalog
              ? "Nilo-load ang iyong progreso..."
              : "Loading your progress..."}
          </p>
        </div>
      </main>
    );
  }

  // --------------------------------------------------
  // RENDER CONTENT FUNCTION (ZOOM-PROOF)
  // --------------------------------------------------

  const renderContent = (_isDesktop: boolean) => {
    if (isQuickTest && questions.length === QUICK_TEST_LENGTH) {
      const currentQuestion = questions[testIndex];
      const checkpointNumber =
        attemptCheckpoint ?? getCheckpointNumber(currentIndex);

      return (
        <div className="relative w-full min-h-175">
          <div className="relative z-25 mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pt-5 sm:px-6 sm:pt-6">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleQuickTestBack}
                disabled={progressSaving}
                aria-label={
                  isTagalog ? "Bumalik sa tutorial" : "Back to tutorial"
                }
                className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 border-[#B8DDF6] bg-white text-[#36A9F4] transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowLeft size={21} strokeWidth={2.5} />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-xl font-black leading-tight text-[#164B9B] sm:text-3xl">
                  {isTagalog ? "Mabilis na Pagsusulit" : "Quick Test"}
                </h1>
                <p className="truncate text-xs font-medium text-slate-600 sm:text-base">
                  {`Checkpoint ${checkpointNumber}: ${CHECKPOINTS[checkpointNumber].label}`}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 pt-5 sm:px-6 sm:pb-24 sm:pt-6">
            {errorBanner}
            {savingNote}

            <div className="mb-4">
              <p className="mb-2 text-xs sm:text-base font-extrabold text-[#164B9B]">
                {isTagalog
                  ? `Tanong ${testIndex + 1} ng ${QUICK_TEST_LENGTH}`
                  : `Question ${testIndex + 1} of ${QUICK_TEST_LENGTH}`}
              </p>

              <div
                className="h-3 w-full overflow-hidden rounded-full bg-white/80"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[#36A9F4] transition-all duration-300"
                  style={{
                    width: `${((testIndex + 1) / QUICK_TEST_LENGTH) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#B8DDF6] bg-white shadow-sm md:grid-cols-[57%_43%]">
              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black">
                <video
                  key={testVideoSrc}
                  ref={testVideoRef}
                  src={testVideoSrc}
                  controls
                  playsInline
                  preload="metadata"
                  onTimeUpdate={handleTestVideoTimeUpdate}
                  onPlay={handleTestVideoPlay}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="flex flex-col justify-center gap-4 px-4 py-5 sm:px-6 sm:py-6">
                <div className="flex items-center gap-2 text-[#36A9F4]">
                  <Award size={20} className="sm:h-5.5 sm:w-5.5" />
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[#164B9B]">
                    {isTagalog ? "Pagsusulit sa FSL" : "FSL Challenge"}
                  </span>
                </div>

                <h2 className="text-base font-black leading-relaxed text-[#454545] sm:text-xl">
                  {isTagalog
                    ? currentQuestion.questionTl
                    : currentQuestion.questionEn}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {currentQuestion.options.map((option) => {
                    let buttonStyle =
                      "border-[#B8DDF6] bg-white text-[#426A91] hover:bg-slate-50";

                    if (selectedAnswer === option) {
                      buttonStyle = isCorrect
                        ? "border-emerald-500 bg-emerald-100 text-emerald-700"
                        : "border-rose-500 bg-rose-100 text-rose-700";
                    } else if (
                      selectedAnswer &&
                      option === currentQuestion.answer
                    ) {
                      buttonStyle =
                        "border-emerald-500 bg-emerald-100 text-emerald-700";
                    }

                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={selectedAnswer !== null || progressSaving}
                        onClick={() => handleAnswerSelect(option)}
                        className={`flex min-h-14 items-center justify-center px-3 py-2 rounded-xl border-b-4 text-center text-xs sm:text-sm font-black leading-snug transition-all disabled:cursor-not-allowed ${buttonStyle}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleTestReplay}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-b-4 border-sky-700 bg-sky-500 text-sm sm:text-base font-extrabold text-white transition-all hover:-translate-y-0.5 hover:bg-sky-600 active:translate-y-0.5 active:border-b-2 sm:w-auto sm:self-start sm:px-6"
                >
                  <RotateCcw size={19} aria-hidden="true" />
                  {isTagalog ? "Panoorin ulit" : "Watch again"}
                </button>
              </div>
            </div>

            {selectedAnswer !== null && (
              <div className="mt-5 sm:mt-6 rounded-2xl border border-[#B8DDF6] bg-white p-4 sm:p-5 text-center shadow-sm">
                <p
                  className={`text-sm sm:text-base font-extrabold ${
                    isCorrect ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {isCorrect
                    ? isTagalog
                      ? "Magaling! Tama ang sagot mo! 🎉"
                      : "Great job! Correct answer! 🎉"
                    : isTagalog
                      ? `Mali! Ang tamang sagot ay ${currentQuestion.answer}.`
                      : `Incorrect! The correct answer is ${currentQuestion.answer}.`}
                </p>

                <button
                  type="button"
                  onClick={handleNextTestQuestion}
                  disabled={progressSaving}
                  className="mt-4 flex h-13 sm:h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 text-base sm:text-lg font-extrabold text-white transition hover:bg-sky-600 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {testIndex < questions.length - 1
                    ? isTagalog
                      ? "Susunod na Tanong"
                      : "Next Question"
                    : isTagalog
                      ? checkpointNumber === 1
                        ? "Magpatuloy sa Ikalawang Bahagi"
                        : "Tapusin"
                      : checkpointNumber === 1
                        ? "Continue"
                        : "Finish"}

                  <ArrowRight size={20} strokeWidth={3} />
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="relative w-full min-h-175">
        <div className="relative z-25 mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pt-5 sm:px-6 sm:pt-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => navigate("/greetings")}
              aria-label={
                isTagalog ? "Bumalik sa menu ng mga bati" : "Back to greetings menu"
              }
              className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 border-[#B8DDF6] bg-white text-[#36A9F4] transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 motion-reduce:transition-none"
            >
              <ArrowLeft size={21} strokeWidth={2.5} />
            </button>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-black leading-tight text-[#164B9B] sm:text-3xl">
                {isTagalog
                  ? "Tutorial sa mga Bati (Bahagi 2)"
                  : "Greetings Tutorial (Part 2)"}
              </h1>
              <p className="truncate text-xs font-medium text-slate-600 sm:text-base">
                {isTagalog
                  ? "Matutunan ang mga susunod na bati hakbang-hakbang."
                  : "Learn more greetings step by step."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => toggleLanguage()}
              className={`${chunkyButton} border-purple-300 bg-purple-100 text-purple-700 hover:bg-purple-200`}
            >
              <Languages size={20} className="sm:h-5.5 sm:w-5.5" />
              <span>{isTagalog ? "TL" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleMusic()}
              aria-pressed={isMusicActive}
              aria-label={
                isMusicActive
                  ? isTagalog ? "I-mute ang tugtog" : "Mute music"
                  : isTagalog ? "I-unmute ang tugtog" : "Unmute music"
              }
              className={`${chunkyButton} ${
                isMusicActive
                  ? "border-amber-300 bg-amber-100 text-amber-700 hover:bg-amber-200"
                  : "border-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
            >
              {isMusicActive ? (
                <Volume2 size={20} className="sm:h-5.5 sm:w-5.5 animate-pulse motion-reduce:animate-none" />
              ) : (
                <VolumeX size={20} className="sm:h-5.5 sm:w-5.5" />
              )}
              <span className="hidden md:inline">
                {isMusicActive
                  ? isTagalog ? "Tugtog" : "Music"
                  : isTagalog ? "Naka-mute" : "Muted"}
              </span>
            </button>
          </div>
        </div>

        <section className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 pt-5 sm:px-6 sm:pb-24 sm:pt-6">
          {errorBanner}
          {savingNote}

          <div className="mb-4">
            <p className="mb-2 text-xs sm:text-base font-extrabold text-[#164B9B]">
              {isTagalog
                ? `Bati ${currentIndex + 1} ng ${total}`
                : `Greeting ${currentIndex + 1} of ${total}`}
            </p>

            <div
              className="h-3 w-full overflow-hidden rounded-full bg-white/80"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-[#36A9F4] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
              />
            </div>
          </div>

          {/* GREETING CHIPS */}
          <div
            className="mb-4 sm:mb-5 flex w-full max-w-full gap-2 overflow-x-auto pb-2"
            role="group"
            aria-label={isTagalog ? "Piliin ang bati" : "Choose a greeting"}
          >
            {GREETINGS_PART_2.map((greeting, position) => {
              const isCurrent = position === currentIndex;
              const isLocked =
                currentIndex <= CHECKPOINTS[1].end &&
                position > CHECKPOINTS[1].end;

              return (
                <button
                  key={greeting}
                  ref={(element) => {
                    chipRefs.current[position] = element;
                  }}
                  type="button"
                  onClick={() => handleGreetingChange(position)}
                  disabled={progressSaving || isLocked}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={greeting}
                  className={`flex h-10 sm:h-11 shrink-0 items-center justify-center px-3.5 sm:px-4 rounded-xl border-b-4 text-xs sm:text-sm font-black transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap ${
                    isCurrent
                      ? "border-[#B98AFF] bg-[#E5D3FF] text-[#A45CE8]"
                      : "border-[#B8DDF6] bg-white text-[#426A91] hover:-translate-y-0.5 hover:bg-slate-50 motion-reduce:hover:translate-y-0"
                  }`}
                >
                  {greeting}
                </button>
              );
            })}
          </div>

          {/* TUTORIAL CARD */}
          <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#B8DDF6] bg-white shadow-sm md:grid-cols-[57%_43%]">
            <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black">
              <video
                key={greetingVideoSrc}
                ref={videoRef}
                src={greetingVideoSrc}
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={handleVideoTimeUpdate}
                onPlay={handleVideoPlay}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="flex flex-col justify-center gap-3.5 sm:gap-4 px-4 py-5 sm:px-6 sm:py-6">
              <div className="flex flex-col items-center justify-center">
                <span className="text-xl font-black text-[#426A91] sm:text-3xl text-center">
                  {currentGreeting}
                </span>
              </div>

              <div>
                <h2 className="mb-1 text-base sm:text-lg font-black text-[#454545]">
                  {isTagalog ? "Paglalarawan:" : "Description:"}
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#555555]">
                  {description}
                </p>
              </div>

              <button
                type="button"
                onClick={handleReplay}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-b-4 border-sky-700 bg-sky-500 text-sm sm:text-base font-extrabold text-white sm:w-auto sm:self-start sm:px-6"
              >
                <RotateCcw size={19} aria-hidden="true" />
                {isTagalog ? "Panoorin ulit" : "Watch again"}
              </button>
            </div>
          </div>

          {/* NAVIGATION BUTTONS */}
          <div className="mt-5 sm:mt-6 flex items-center justify-between gap-3">
            {currentIndex > 0 ? (
              <button
                type="button"
                onClick={() => handleGreetingChange(currentIndex - 1)}
                disabled={progressSaving}
                className="flex h-12 sm:h-14 items-center gap-1.5 sm:gap-2 rounded-2xl border-b-4 border-[#79C5FA] bg-[#91D1FF] px-4 sm:px-5 text-sm sm:text-base font-extrabold text-white transition-all hover:-translate-y-0.5 hover:bg-[#70BFFF] active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowLeft size={20} strokeWidth={3} aria-hidden="true" />
                {isTagalog ? "Nakaraan" : "Previous"}
              </button>
            ) : (
              <span aria-hidden="true" />
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={progressSaving}
              className="flex h-12 sm:h-14 items-center gap-1.5 sm:gap-2 rounded-2xl border-b-4 border-[#B98AFF] bg-[#E5D3FF] px-4 sm:px-5 text-sm sm:text-base font-extrabold text-[#A45CE8] transition-all hover:-translate-y-0.5 hover:bg-[#D8BCFF] active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCheckpointEnd ? "Quick Test" : isTagalog ? "Susunod" : "Next"}
              {isCheckpointEnd ? (
                <Check size={20} strokeWidth={3} aria-hidden="true" />
              ) : (
                <ArrowRight size={20} strokeWidth={3} aria-hidden="true" />
              )}
            </button>
          </div>
        </section>
      </div>
    );
  };

  return (
    <main className="relative min-h-screen w-full overflow-x-clip bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF]">
      <div className="pointer-events-none absolute -left-10 top-[40%] h-20 w-40 rounded-full bg-white/50 blur-xl" />
      <div className="pointer-events-none absolute -right-10 top-[26%] h-24 w-44 rounded-full bg-white/60 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 left-[-5%] h-36 w-72 rounded-full bg-white/60 blur-xl" />
      <div className="pointer-events-none absolute -bottom-16 right-[-5%] h-40 w-80 rounded-full bg-white/60 blur-xl" />

      {isMobileView ? (
        <div className="relative z-10 w-full">{renderContent(false)}</div>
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
