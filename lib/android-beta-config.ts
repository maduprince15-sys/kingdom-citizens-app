import type { CapacitorConfig } from '@capacitor/cli'

// Separate package identity; never reuse the installed production app.
export function createAndroidBetaConfig(previewUrl: string, approvedHostname: string): CapacitorConfig {
  const url = new URL(previewUrl)
  const host = approvedHostname.toLowerCase()
  if (
    !/^kingdom-citizens-app-[a-z0-9-]+\.vercel\.app$/.test(host) ||
    url.protocol !== 'https:' || url.hostname !== host ||
    url.username || url.password || url.port ||
    url.pathname !== '/' || url.search || url.hash
  ) {
    throw new Error('Android beta requires an explicitly approved HTTPS preview origin.')
  }
  return {
    appId: 'com.kingdomcitizens.app.beta',
    appName: 'Kingdom Citizens Beta',
    webDir: 'out',
    server: { url: url.origin, cleartext: false },
  }
}
