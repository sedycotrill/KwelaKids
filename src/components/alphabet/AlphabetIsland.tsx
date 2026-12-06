import { Lock, Play } from "lucide-react";

export interface AlphabetIslandProps {
  image: string;
  name: string;
  actionLabel: string;
  locked: boolean;
  loading: boolean;
  completed?: boolean;
  completedLabel?: string;
  ariaLabel: string;
  onOpen: () => void;
  className?: string;
  isDesktop?: boolean;
}

export default function AlphabetIsland({
  image,
  name,
  actionLabel,
  locked,
  loading,
  completed = false,
  completedLabel = "Completed",
  ariaLabel,
  onOpen,
  className = "",
  isDesktop = false,
}: AlphabetIslandProps) {
  const isDisabled = locked || loading;

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={isDisabled}
      aria-label={ariaLabel}
      className={`
        group z-10 flex flex-col items-center rounded-3xl
        focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-purple-400
        ${
          isDisabled
            ? "cursor-not-allowed pointer-events-none opacity-60"
            : "cursor-pointer pointer-events-auto"
        }
        ${className}
      `}
    >
      <span
        className={`relative flex items-center justify-center overflow-visible ${
          isDesktop ? "h-56 w-56" : "h-34 w-34"
        }`}
      >
        <img
          src={image}
          alt=""
          aria-hidden="true"
          className={`
            pointer-events-none h-full w-full object-contain
            transition-all duration-300 ease-in-out motion-reduce:transition-none
            ${isDesktop ? "scale-400" : "scale-275"}
            ${
              isDisabled
                ? "grayscale"
                : isDesktop
                  ? `group-hover:-translate-y-2 group-hover:brightness-110
                     group-hover:drop-shadow-[0_0_18px_rgba(255,210,50,0.8)]
                     group-active:scale-380`
                  : `group-hover:-translate-y-1.5 group-hover:brightness-110
                     group-hover:drop-shadow-[0_0_16px_rgba(255,210,50,0.8)]`
            }
          `}
        />
      </span>

      <span
        className={`mt-1.5 rounded-full bg-white/95 px-3.5 py-1 font-black text-[#164B9B] shadow-xs ${
          isDesktop ? "text-lg" : "text-sm sm:text-base"
        }`}
      >
        {name}
      </span>

      {completed && (
        <span
          className={`mt-1 rounded-full bg-green-100 px-3 py-0.5 font-extrabold text-green-700 shadow-sm ${
            isDesktop ? "text-xs" : "text-xs"
          }`}
        >
          {completedLabel}
        </span>
      )}

      <span
        className={`
          mt-2 flex items-center gap-1.5 whitespace-nowrap rounded-full border-b-4 px-4 py-1.5
          ${
            isDesktop ? "px-5 py-2 text-base" : "text-xs sm:text-sm"
          } font-extrabold transition-all duration-150 motion-reduce:transition-none
          ${
            isDisabled
              ? "border-slate-300 bg-slate-100 text-slate-500"
              : "border-[#B98AFF] bg-[#E5D3FF] text-[#A45CE8] group-hover:-translate-y-0.5 group-hover:bg-[#D8BCFF] group-active:translate-y-0.5 group-active:border-b-2"
          }
        `}
      >
        {isDisabled ? (
          <Lock size={15} aria-hidden="true" />
        ) : (
          <Play size={15} aria-hidden="true" className="fill-current" />
        )}
        {actionLabel}
      </span>
    </button>
  );
}
