const signals = {
  grip: [[310, .075, 0], [220, .06, .046]],
  strike: [[106, .08, 0], [260, .055, .024]],
  contact: [[150, .09, 0], [355, .11, .055]],
  precise: [[310, .14, 0], [458, .16, .064], [624, .18, .12]],
  missed: [[182, .075, 0], [112, .11, .07]],
}

export function createCraneSound() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext
  let audio = null
  let enabled = false

  return {
    available: Boolean(AudioContext),
    toggle() {
      if (!AudioContext) return false
      enabled = !enabled
      if (enabled) {
        audio ??= new AudioContext()
        if (audio.state === 'suspended') audio.resume().catch(() => {})
      }
      return enabled
    },
    play(signal) {
      if (!enabled || audio?.state !== 'running') return
      for (const [frequency, duration, delay] of signals[signal]) {
        const now = audio.currentTime + delay
        const oscillator = audio.createOscillator()
        const volume = audio.createGain()
        oscillator.type = 'triangle'
        oscillator.frequency.setValueAtTime(frequency, now)
        oscillator.frequency.exponentialRampToValueAtTime(frequency * .86, now + duration)
        volume.gain.setValueAtTime(.001, now)
        volume.gain.exponentialRampToValueAtTime(.065, now + .01)
        volume.gain.exponentialRampToValueAtTime(.001, now + duration)
        oscillator.connect(volume)
        volume.connect(audio.destination)
        oscillator.start(now)
        oscillator.stop(now + duration)
      }
    },
    close() {
      if (audio && audio.state !== 'closed') audio.close().catch(() => {})
      audio = null
      enabled = false
    },
  }
}
