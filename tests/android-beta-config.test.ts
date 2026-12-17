import { describe, expect, it } from 'vitest'
import { createAndroidBetaConfig } from '../lib/android-beta-config'

const host = 'kingdom-citizens-app-example-preview.vercel.app'
describe('Android beta configuration', () => {
  it('uses a separate package and exact approved HTTPS origin', () => {
    expect(createAndroidBetaConfig('https://' + host, host)).toMatchObject({
      appId: 'com.kingdomcitizens.app.beta',
      server: { url: 'https://' + host, cleartext: false },
    })
  })
  it.each([
    'https://kingdom-citizens-app.vercel.app',
    'http://' + host,
    'https://' + host + '.evil.example',
    'https://user@' + host,
    'https://' + host + '/login',
    'https://' + host + '?token=x',
    'https://' + host + ':8443',
  ])('rejects unsafe origin %s', (url) => {
    expect(() => createAndroidBetaConfig(url, host)).toThrow()
  })
  it('rejects production even when explicitly supplied', () => {
    expect(() => createAndroidBetaConfig('https://kingdom-citizens-app.vercel.app', 'kingdom-citizens-app.vercel.app')).toThrow()
  })
})
