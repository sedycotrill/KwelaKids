import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

export const MAP_DESIGN_WIDTH = 1366;
export const MAP_DESIGN_HEIGHT = 640;
export const MOBILE_MAX_WIDTH = 1023;

interface StageLayout {
  width: number;
  height: number;
}

const LANDSCAPE_LAYOUT: StageLayout = {
  width: MAP_DESIGN_WIDTH,
  height: MAP_DESIGN_HEIGHT,
};

const PORTRAIT_LAYOUT: StageLayout = { width: 400, height: 920 };

const DESKTOP_LAYOUTS: readonly StageLayout[] = [LANDSCAPE_LAYOUT];
const COMPACT_LAYOUTS: readonly StageLayout[] = [
  LANDSCAPE_LAYOUT,
  PORTRAIT_LAYOUT,
];

const PORTRAIT_SLOT_WIDTH = 180;
const PORTRAIT_ISLAND_BOX = 136;

export const PORTRAIT_SLOTS = [
  { x: 14, y: 630 },
  { x: 206, y: 335 },
  { x: 14, y: 30 },
].map((slot) => ({
  ...slot,
  center: {
    x: slot.x + PORTRAIT_SLOT_WIDTH / 2,
    y: slot.y + PORTRAIT_ISLAND_BOX / 2,
  },
}));

const ROPE_WIDTH = 478;
const ROPE_HEIGHT = 256;

export function getRopeStyle(
  from: { x: number; y: number },
  to: { x: number; y: number }
): CSSProperties {
  const flip = to.x < from.x;
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  const scale =
    Math.hypot(dx, dy) / Math.hypot(ROPE_WIDTH, ROPE_HEIGHT);
  const width = ROPE_WIDTH * scale;
  const height = ROPE_HEIGHT * scale;

  const naturalAngle = Math.atan2(
    -ROPE_HEIGHT,
    flip ? -ROPE_WIDTH : ROPE_WIDTH
  );
  const targetAngle = Math.atan2(dy, dx);
  const rotation = ((targetAngle - naturalAngle) * 180) / Math.PI;

  return {
    left: (from.x + to.x) / 2 - width / 2,
    top: (from.y + to.y) / 2 - height / 2,
    width,
    height,
    transform: `rotate(${rotation}deg)${flip ? " scaleX(-1)" : ""}`,
    transformOrigin: "center",
  };
}

function detectMobileView(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth <= MOBILE_MAX_WIDTH;
}

export function useIsMobileView(): boolean {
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

interface FitState {
  scale: number;
  offsetX: number;
  offsetY: number;
  layoutIndex: number;
}

function useFitStage(layouts: readonly StageLayout[]) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<FitState>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    layoutIndex: 0,
  });

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const update = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;

      let layoutIndex = 0;
      let scale = 0;

      layouts.forEach((layout, index) => {
        const candidate = Math.min(
          width / layout.width,
          height / layout.height
        );

        if (candidate > scale) {
          scale = candidate;
          layoutIndex = index;
        }
      });

      const layout = layouts[layoutIndex];

      setFit({
        scale,
        offsetX: (width - layout.width * scale) / 2,
        offsetY: (height - layout.height * scale) / 2,
        layoutIndex,
      });
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => observer.disconnect();
  }, [layouts]);

  return { containerRef, fit };
}

export function useAlphabetMapLayout(isMobileView: boolean) {
  const { containerRef, fit } = useFitStage(
    isMobileView ? COMPACT_LAYOUTS : DESKTOP_LAYOUTS
  );

  return {
    containerRef,
    fit,
    isPortraitStage: isMobileView && fit.layoutIndex === 1,
  };
}

export { LANDSCAPE_LAYOUT, PORTRAIT_LAYOUT };
