/** Reads text aloud with the browser's built-in voice, preferring an Australian one. */
export function speak(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const spoken = text
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/−/g, ' minus ')
    .replace(/(^|\s)\?(?=\s|$|\/)/g, '$1what')
    .replace(/(\d+|what)\/(\d+)/g, (_, n, d) => `${n} over ${d}`)
    .replace(/=/g, ' equals ')
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(spoken)
  const voices = window.speechSynthesis.getVoices()
  u.voice = voices.find((v) => v.lang === 'en-AU') ?? voices.find((v) => v.lang.startsWith('en')) ?? null
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}
