export const FADE_OUT = 1.5
const MIN_SWELL = 2.5 // a click on the map flies in 0.75 s, far too short for a gentle start

// The music takes off with the camera and reaches full volume as it lands.
export function planPlayback(clipLength: number, untilLanding: number) {
  return {
    fadeIn: Math.max(untilLanding, MIN_SWELL),
    fadeOutAt: clipLength - FADE_OUT, // counted from the start of playback
  }
}

// Ears don't hear volume evenly: half the volume sounds like about two thirds as loud.
// Stepping through loudness instead makes a fade feel steady from start to end.
const loudness = (volume: number) => volume ** 0.6
const volume = (loud: number) => loud ** (1 / 0.6)

export function fadeLevels(start: number, end: number, steps = 16): number[] {
  const [a, b] = [loudness(start), loudness(end)]
  return Array.from({ length: steps }, (_, i) => volume(a + ((b - a) * (i + 1)) / steps))
}
