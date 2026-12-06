export type AlphabetSoundEffect = "correct" | "incorrect" | "complete";

const SOUND_SOURCES: Record<AlphabetSoundEffect, string> = {
  correct: "/sfx/Correct.mp3",
  incorrect: "/sfx/Incorrect.mp3",
  complete: "/sfx/Complete.mp3",
};

// Keep one sound-effect channel so rapidly repeated feedback cannot overlap.
let activeSound: HTMLAudioElement | null = null;

/**
 * Plays one Alphabet sound effect independently of the background-music
 * AudioContext. Calling this again stops and restarts the previous effect.
 * Playback failures (for example, browser autoplay restrictions or a missing
 * file) are non-fatal and never interrupt quiz progress.
 */
export function playAlphabetSound(effect: AlphabetSoundEffect): void {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return;
  }

  try {
    if (activeSound) {
      activeSound.pause();
      activeSound.currentTime = 0;
    }

    const audio = new Audio(SOUND_SOURCES[effect]);
    audio.preload = "auto";
    audio.volume = 1;
    activeSound = audio;

    audio.addEventListener(
      "ended",
      () => {
        if (activeSound === audio) {
          activeSound = null;
        }
      },
      { once: true }
    );

    void audio.play().catch((error: unknown) => {
      if (activeSound === audio) {
        activeSound = null;
      }

      // An interrupted effect is expected when another effect starts.
      if (
        error instanceof DOMException &&
        error.name === "AbortError"
      ) {
        return;
      }

      console.warn(`Unable to play Alphabet ${effect} sound:`, error);
    });
  } catch (error) {
    console.warn(`Unable to initialize Alphabet ${effect} sound:`, error);
  }
}
