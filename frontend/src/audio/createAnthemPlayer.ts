import { ANTHEMS } from './anthems'
import { FADE_OUT, fadeLevels, planPlayback } from './timing'

const VOLUME = 0.7
const SOFT = 0.07 // where the swell begins: quiet, but already music
const SWAP_FADE = 0.25 // long enough to avoid a click in the speakers when one anthem replaces another

interface Events {
  onChange: (playingId: string | null) => void
  onMissing: (id: string) => void
}

const seconds = (s: number) => new Promise((resolve) => setTimeout(resolve, s * 1000))

const metadataOf = (audio: HTMLAudioElement) =>
  new Promise<void>((resolve, reject) => {
    audio.onloadedmetadata = () => resolve()
    audio.onerror = () => reject(new Error('Anthem unavailable'))
  })

// A plain object like the camera: volume moves constantly and React has nothing to re-render for it.
export function createAnthemPlayer({ onChange, onMissing }: Events, startMuted: boolean) {
  let muted = startMuted
  let request = 0 // every play or stop outdates whatever was still loading or waiting
  let playingId: string | null = null
  let output: { context: AudioContext; audio: HTMLAudioElement; gain: GainNode } | null = null

  // One audio element for the whole site, so two anthems can never overlap.
  const connect = () => {
    if (output) return output
    const context = new AudioContext()
    const audio = new Audio()
    // A gain node, not audio.volume: iPhones ignore volume set from code.
    const gain = context.createGain()
    gain.gain.value = 0
    context.createMediaElementSource(audio).connect(gain).connect(context.destination)
    output = { context, audio, gain }
    return output
  }

  const fadeTo = (level: number, duration: number, start = output?.gain.gain.value ?? 0) => {
    if (!output) return
    const { context, gain } = output
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(start, now)
    fadeLevels(start, level).forEach((value, i, all) =>
      gain.gain.linearRampToValueAtTime(value, now + (duration * (i + 1)) / all.length),
    )
  }

  const report = (id: string | null) => {
    if (id === playingId) return
    playingId = id
    onChange(id)
  }

  const stop = async (fade = 0.6) => {
    const mine = ++request
    if (!output || !playingId) return
    report(null)
    fadeTo(0, fade)
    await seconds(fade)
    if (mine === request) output.audio.pause()
  }

  // flight: seconds until the camera lands, 0 when it isn't moving.
  const play = async (id: string, flight = 0) => {
    if (muted || !ANTHEMS[id]) return stop(SWAP_FADE)
    // Browsers refuse sound until the visitor has clicked something; asking anyway only logs an error.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return

    const landing = performance.now() + flight * 1000
    const untilLanding = () => (landing - performance.now()) / 1000
    const mine = ++request
    const { context, audio } = connect()
    void context.resume() // inside the click, or Safari keeps the sound locked
    report(id)

    try {
      // Also true while an earlier anthem is fading away.
      if (!audio.paused) {
        fadeTo(0, SWAP_FADE)
        await seconds(SWAP_FADE)
        if (mine !== request) return
      }
      audio.pause()
      const loaded = metadataOf(audio)
      audio.src = `/anthems/${id}.mp3`
      await loaded
      if (mine !== request) return

      await audio.play()
      if (mine !== request) return
      // Planned after loading, so a slow connection shortens the swell instead of finishing it late.
      const plan = planPlayback(audio.duration, untilLanding())
      fadeTo(VOLUME, plan.fadeIn, SOFT)

      await seconds(plan.fadeOutAt)
      if (mine === request) await stop(FADE_OUT)
    } catch (error) {
      if (mine !== request) return // interrupted on purpose, nothing went wrong
      report(null)
      // Blocked by the browser isn't the same as missing: that one can still be played with a click.
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) onMissing(id)
    }
  }

  return {
    play,
    stop,
    setMuted: (next: boolean) => {
      muted = next
      if (muted) void stop(0.3)
    },
  }
}

export type AnthemPlayer = ReturnType<typeof createAnthemPlayer>
