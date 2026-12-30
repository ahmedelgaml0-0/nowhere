export const TONES = 4 // one CSS colour each: --land-0 to --land-3

// Neighbouring time zones always get different shades; the same shade comes back every four hours.
export function toneOf(zone: number): number {
  return ((Math.round(zone) % TONES) + TONES) % TONES
}
