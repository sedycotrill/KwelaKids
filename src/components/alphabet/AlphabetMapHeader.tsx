import { ArrowLeft, Languages, Volume2, VolumeX } from "lucide-react";

interface AlphabetMapHeaderProps {
  isTagalog: boolean;
  isDesktop: boolean;
  isMusicActive: boolean;
  progressError: string;
  onBack: () => void;
  onToggleLanguage: () => void;
  onToggleMusic: () => void;
  onRetry: () => void;
}

const chunkyButtonBase =
  "flex shrink-0 items-center rounded-2xl border-b-4 font-extrabold " +
  "whitespace-nowrap " +
  "transition-all duration-150 select-none " +
  "hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 " +
  "motion-reduce:transition-none motion-reduce:hover:translate-y-0";

const getChunkyButton = (isDesktop: boolean) =>
  chunkyButtonBase +
  (isDesktop
    ? " h-12 gap-2 px-4 text-base"
    : " h-11 gap-1.5 px-3 sm:h-12 sm:gap-2 sm:px-4 sm:text-base");

export default function AlphabetMapHeader({
  isTagalog,
  isDesktop,
  isMusicActive,
  progressError,
  onBack,
  onToggleLanguage,
  onToggleMusic,
  onRetry,
}: AlphabetMapHeaderProps) {
  return (
    <>
      <div
        className={`relative z-20 mx-auto flex max-w-7xl items-center justify-between gap-2 pt-3.5 sm:pt-6 ${
          isDesktop ? "px-6" : "px-4 sm:px-6"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={
              isTagalog ? "Bumalik sa mga kategorya" : "Back to categories"
            }
            className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 border-[#B8DDF6] bg-white text-[#36A9F4] transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 motion-reduce:transition-none"
          >
            <ArrowLeft size={21} strokeWidth={2.5} />
          </button>

          <div className="min-w-0">
            <h1
              className={`truncate font-black leading-tight text-[#164B9B] ${
                isDesktop ? "text-3xl" : "text-xl sm:text-3xl"
              }`}
            >
              {isTagalog ? "Alpabeto" : "Alphabet"}
            </h1>
            <p
              className={`line-clamp-1 font-medium text-slate-600 ${
                isDesktop ? "text-base" : "text-xs sm:text-base"
              }`}
            >
              {isTagalog
                ? "Matutunan ang mga titik ng alpabetong Filipino."
                : "Learn the letters of the Filipino alphabet."}
            </p>
          </div>
        </div>

        <div
          className={`flex shrink-0 items-center ${
            isDesktop ? "gap-3" : "gap-1.5 sm:gap-3"
          }`}
        >
          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={isTagalog ? "Palitan sa English" : "Switch to Tagalog"}
            className={`${getChunkyButton(isDesktop)} border-purple-300 bg-purple-100 text-purple-700 hover:bg-purple-200`}
          >
            <Languages size={19} />
            <span>{isTagalog ? "TL" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={isMusicActive}
            aria-label={
              isMusicActive
                ? isTagalog
                  ? "I-mute ang tugtog"
                  : "Mute music"
                : isTagalog
                  ? "I-unmute ang tugtog"
                  : "Unmute music"
            }
            className={`${getChunkyButton(isDesktop)} ${
              isMusicActive
                ? "border-amber-300 bg-amber-100 text-amber-700 hover:bg-amber-200"
                : "border-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            {isMusicActive ? (
              <Volume2
                size={19}
                className="animate-pulse motion-reduce:animate-none"
              />
            ) : (
              <VolumeX size={19} />
            )}
            <span className={isDesktop ? "inline" : "hidden"}>
              {isMusicActive
                ? isTagalog
                  ? "Tugtog"
                  : "Music"
                : isTagalog
                  ? "Naka-mute"
                  : "Muted"}
            </span>
          </button>
        </div>
      </div>

      {progressError && (
        <div
          role="alert"
          className={`relative z-20 mx-auto mt-3 flex max-w-2xl items-center gap-3 rounded-2xl border border-rose-200 bg-white/95 p-3.5 shadow-sm ${
            isDesktop
              ? "flex-row justify-between text-left"
              : "mx-4 flex-col text-center sm:mx-auto sm:flex-row sm:justify-between sm:text-left"
          }`}
        >
          <p className="text-xs sm:text-sm font-semibold text-rose-600">
            {progressError}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-full bg-rose-500 px-5 py-2 text-xs sm:text-sm font-bold text-white transition hover:bg-rose-600"
          >
            {isTagalog ? "Subukan muli" : "Retry"}
          </button>
        </div>
      )}
    </>
  );
}
