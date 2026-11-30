import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useLanguage } from "../../../context/LanguageContext";
import { useAudio } from "../../../context/AudioContext";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

import theoreticalImage from "../../../assets/theoretical.svg";
import championshipImage from "../../../assets/championship.svg";

import AlphabetMapHeader from "../../../components/alphabet/AlphabetMapHeader";
import AlphabetMapStage from "../../../components/alphabet/AlphabetMapStage";
import type { AlphabetIslandItem } from "../../../components/alphabet/AlphabetMapStage";
import {
  MAP_DESIGN_WIDTH,
  useAlphabetMapLayout,
  useIsMobileView,
} from "../../../components/alphabet/alphabetMapLayout";

// Update this if your Championship component uses a different route.
const CHAMPIONSHIP_ROUTE = "/championship";

interface TutorialProgress {
  part_key: "part_1" | "part_2";
  tutorial_completed_at: string | null;
}

export default function AlphabetPage() {
  const navigate = useNavigate();

  const { language, toggleLanguage } = useLanguage();
  const { isPlaying, volume, toggleMusic } = useAudio();
  const { user, loading: authLoading } = useAuth();

  const isTagalog = language === "tl";
  const isMusicActive = isPlaying && volume > 0;
  const isMobileView = useIsMobileView();

  const {
    containerRef: mapContainerRef,
    fit: mapFit,
    isPortraitStage,
  } = useAlphabetMapLayout(isMobileView);

  // Independent progress for each tutorial part.
  const [part1Progress, setPart1Progress] =
    useState<TutorialProgress | null>(null);
  const [part2Progress, setPart2Progress] =
    useState<TutorialProgress | null>(null);

  // Database loading and error handling.
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  // Completion states.
  const isPart1Completed = Boolean(part1Progress?.tutorial_completed_at);
  const isPart2Completed = Boolean(part2Progress?.tutorial_completed_at);

  // Part 2 unlocks after Part 1 is completed.
  const isPart2Unlocked = isPart1Completed;

  // Championship unlocks only after both tutorials are completed.
  const isChampionshipUnlocked = isPart1Completed && isPart2Completed;

  // Fetch both tutorial progress records.
  useEffect(() => {
    let isMounted = true;

    const fetchAlphabetProgress = async () => {
      if (authLoading) return;

      if (!user?.id) {
        if (isMounted) {
          setPart1Progress(null);
          setPart2Progress(null);
          setProgressError("");
          setProgressLoading(false);
        }
        return;
      }

      if (isMounted) {
        setProgressLoading(true);
        setProgressError("");
      }

      try {
        const { data, error } = await supabase
          .from("alphabet_progress")
          .select("part_key, tutorial_completed_at")
          .eq("user_id", user.id)
          .in("part_key", ["part_1", "part_2"]);

        if (error) throw error;
        if (!isMounted) return;

        const progressRows = (data ?? []) as TutorialProgress[];
        const part1 = progressRows.find((row) => row.part_key === "part_1");
        const part2 = progressRows.find((row) => row.part_key === "part_2");

        setPart1Progress(part1 ?? null);
        setPart2Progress(part2 ?? null);
      } catch (error) {
        console.error("Failed to fetch alphabet progress:", error);

        if (isMounted) {
          setProgressError(
            isTagalog
              ? "Hindi makuha ang iyong progreso. Subukan muli."
              : "Unable to load your progress. Please try again."
          );
          setPart1Progress(null);
          setPart2Progress(null);
        }
      } finally {
        if (isMounted) setProgressLoading(false);
      }
    };

    void fetchAlphabetProgress();

    return () => {
      isMounted = false;
    };
  }, [user?.id, authLoading, reloadVersion, isTagalog]);

  // Tutorial action labels.
  const getTutorialActionLabel = (progress: TutorialProgress | null) => {
    if (progress?.tutorial_completed_at) {
      return isTagalog ? "Rebyuhin" : "Review";
    }

    if (progress) {
      return isTagalog ? "Magpatuloy" : "Continue";
    }

    return isTagalog ? "Simulan" : "Start";
  };

  const loadingLabel = isTagalog ? "Naglo-load..." : "Loading...";
  const lockedLabel = isTagalog ? "Naka-lock" : "Locked";
  const part1Name = isTagalog ? "Tutorial Bahagi 1" : "Part 1 Tutorial";
  const part2Name = isTagalog ? "Tutorial Bahagi 2" : "Part 2 Tutorial";
  const championshipName = isTagalog ? "Kampeonato" : "Championship";
  const completedLabel = isTagalog ? "Tapos na" : "Completed";

  const championshipActionLabel = isChampionshipUnlocked
    ? isTagalog
      ? "Maglaro"
      : "Play"
    : lockedLabel;

  // Island navigation and display data.
  const islands: AlphabetIslandItem[] = [
    {
      id: 1,
      image: theoreticalImage,
      name: part1Name,
      position: "left-[13%] top-[52%]",
      locked: false,
      completed: isPart1Completed,
      actionLabel: progressLoading
        ? loadingLabel
        : getTutorialActionLabel(part1Progress),
      onOpen: () => navigate("/alphabettutorial"),
    },
    {
      id: 2,
      image: theoreticalImage,
      name: part2Name,
      position: "left-[44%] top-[39%]",
      locked: !isPart2Unlocked,
      completed: isPart2Completed,
      actionLabel: progressLoading
        ? loadingLabel
        : !isPart2Unlocked
          ? lockedLabel
          : getTutorialActionLabel(part2Progress),
      onOpen: () => {
        if (isPart2Unlocked) navigate("/alphabettutorial2");
      },
    },
    {
      id: 3,
      image: championshipImage,
      name: championshipName,
      position: "right-[11%] top-[21%]",
      locked: !isChampionshipUnlocked,
      completed: false,
      actionLabel: progressLoading
        ? loadingLabel
        : championshipActionLabel,
      onOpen: () => {
        if (isChampionshipUnlocked) navigate(CHAMPIONSHIP_ROUTE);
      },
    },
  ];

  const renderTopBar = (isDesktop: boolean) => (
    <AlphabetMapHeader
      isTagalog={isTagalog}
      isDesktop={isDesktop}
      isMusicActive={isMusicActive}
      progressError={progressError}
      onBack={() => navigate("/categories")}
      onToggleLanguage={toggleLanguage}
      onToggleMusic={toggleMusic}
      onRetry={() => setReloadVersion((previous) => previous + 1)}
    />
  );

  return (
    <main
      className={`relative w-full bg-linear-to-b from-[#C9E9FC] via-[#E4F4FF] to-[#F5FAFF] ${
        isMobileView
          ? "h-dvh overflow-clip"
          : "min-h-screen overflow-x-clip overflow-y-hidden"
      }`}
    >
      {/* Clouds */}
      <div className="pointer-events-none absolute -left-10 top-[40%] h-20 w-40 rounded-full bg-white/50 blur-xl" />
      <div className="pointer-events-none absolute -right-10 top-[26%] h-24 w-44 rounded-full bg-white/60 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 left-[-5%] h-36 w-72 rounded-full bg-white/60 blur-xl" />
      <div className="pointer-events-none absolute -bottom-16 right-[-5%] h-40 w-80 rounded-full bg-white/60 blur-xl" />

      {/* Decorative Bottom Clouds */}
      <div className="pointer-events-none absolute -bottom-24 left-[15%] h-40 w-72 rounded-full bg-[#D8EEFC]/80" />
      <div className="pointer-events-none absolute -bottom-24 right-[10%] h-44 w-80 rounded-full bg-[#D8EEFC]/80" />

      {isMobileView ? (
        /* PHONES AND TABLETS: header stays full-size above the map. */
        <div className="relative z-10 flex h-full flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
          <div className="relative z-20 shrink-0 pb-2">
            {renderTopBar(false)}
          </div>

          <div
            ref={mapContainerRef}
            className="relative min-h-0 flex-1 overflow-hidden"
          >
            <AlphabetMapStage
              fit={mapFit}
              isPortraitStage={isPortraitStage}
              islands={islands}
              isTagalog={isTagalog}
              progressLoading={progressLoading}
              completedLabel={completedLabel}
            />
          </div>
        </div>
      ) : (
        <>
          {/* DESKTOP: map with ropes, scaled as one piece. */}
          <div
            ref={mapContainerRef}
            className="absolute inset-0 overflow-hidden"
          >
            <AlphabetMapStage
              fit={mapFit}
              isPortraitStage={false}
              islands={islands}
              isTagalog={isTagalog}
              progressLoading={progressLoading}
              completedLabel={completedLabel}
            />
          </div>

          {/* Header and error message scale together with the desktop map. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
            <div
              style={{
                width: MAP_DESIGN_WIDTH,
                marginLeft: mapFit.offsetX,
                transform: `scale(${mapFit.scale})`,
                transformOrigin: "top left",
              }}
            >
              <div className="pointer-events-auto">{renderTopBar(true)}</div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
