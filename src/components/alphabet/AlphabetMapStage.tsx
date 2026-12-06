import { Fragment } from "react";
import AlphabetIsland from "./AlphabetIsland";
import ropeImage from "../../assets/rope.svg";
import type { AlphabetIslandProps } from "./AlphabetIsland";
import {
  getRopeStyle,
  LANDSCAPE_LAYOUT,
  PORTRAIT_LAYOUT,
  PORTRAIT_SLOTS,
} from "./alphabetMapLayout";

export interface AlphabetIslandItem {
  id: number;
  image: string;
  name: string;
  position: string;
  locked: boolean;
  completed: boolean;
  actionLabel: string;
  onOpen: () => void;
}

interface AlphabetMapFit {
  scale: number;
  offsetX: number;
  offsetY: number;
}

interface AlphabetMapStageProps {
  fit: AlphabetMapFit;
  isPortraitStage: boolean;
  islands: AlphabetIslandItem[];
  isTagalog: boolean;
  progressLoading: boolean;
  completedLabel: string;
}

export default function AlphabetMapStage({
  fit,
  isPortraitStage,
  islands,
  isTagalog,
  progressLoading,
  completedLabel,
}: AlphabetMapStageProps) {
  const layout = isPortraitStage ? PORTRAIT_LAYOUT : LANDSCAPE_LAYOUT;

  const renderIsland = (
    island: AlphabetIslandItem,
    className: string,
    isDesktop: boolean
  ) => {
    const islandProps: AlphabetIslandProps = {
      image: island.image,
      name: island.name,
      locked: island.locked,
      loading: progressLoading,
      completed: island.completed,
      completedLabel,
      actionLabel: island.actionLabel,
      ariaLabel: island.locked
        ? `${island.name}: ${island.actionLabel}`
        : isTagalog
          ? `Buksan ang ${island.name}`
          : `Open ${island.name}`,
      onOpen: island.onOpen,
      className,
      isDesktop,
    };

    return <AlphabetIsland {...islandProps} />;
  };

  return (
    <div
      className="absolute"
      style={{
        width: layout.width,
        height: layout.height,
        left: fit.offsetX,
        top: fit.offsetY,
        transform: `scale(${fit.scale})`,
        transformOrigin: "top left",
      }}
    >
      {isPortraitStage ? (
        <>
          {/* Rope 1: Part 1 to Part 2 */}
          <img
            src={ropeImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute z-0 object-fill"
            style={getRopeStyle(
              PORTRAIT_SLOTS[0].center,
              PORTRAIT_SLOTS[1].center
            )}
          />

          {/* Rope 2: Part 2 to Championship */}
          <img
            src={ropeImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute z-0 object-fill"
            style={getRopeStyle(
              PORTRAIT_SLOTS[1].center,
              PORTRAIT_SLOTS[2].center
            )}
          />

          {islands.map((island, index) => (
            <div
              key={island.id}
              className="absolute flex justify-center"
              style={{
                left: PORTRAIT_SLOTS[index].x,
                top: PORTRAIT_SLOTS[index].y,
                width: 180,
              }}
            >
              {renderIsland(island, "", false)}
            </div>
          ))}
        </>
      ) : (
        <>
          {/* Rope 1: Part 1 to Part 2 */}
          <img
            src={ropeImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[15%] top-[39%] z-0 h-[40%] w-[35%] object-fill"
          />

          {/* Rope 2: Part 2 to Championship */}
          <img
            src={ropeImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[52%] top-[27%] z-0 h-[40%] w-[29%] object-fill"
          />

          {islands.map((island) => (
            <Fragment key={island.id}>
              {renderIsland(
                island,
                `absolute ${island.position}`,
                true
              )}
            </Fragment>
          ))}
        </>
      )}
    </div>
  );
}
