import { registerSW } from 'virtual:pwa-register'

/*
 * Keep the installed app up to date: check for a new version when the app opens,
 * every 30 minutes, and whenever it comes back to the foreground. A new version
 * reloads the page straight away, so testers never sit on an old build.
 */
export function startUpdates(): void {
  const update = registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => reg.update().catch(() => undefined)
      setInterval(check, 30 * 60 * 1000)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })
  void update
}
