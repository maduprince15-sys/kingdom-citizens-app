// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
const m = vi.hoisted(() => ({ replace: vi.fn(), native: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: m.replace }) }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: m.native } }))
import AppHomeEntry from '../app/components/AppHomeEntry'
beforeEach(() => { m.replace.mockClear(); m.native.mockReturnValue(false); window.history.replaceState({}, '', '/'); vi.stubGlobal('matchMedia', () => ({ matches: false })) })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
it('keeps ordinary public website visits on their existing homepage', () => { render(<AppHomeEntry />); expect(m.replace).not.toHaveBeenCalled() })
it('opens the compact home in an existing native application', () => { m.native.mockReturnValue(true); render(<AppHomeEntry />); expect(m.replace).toHaveBeenCalledWith('/app') })
it('opens the compact home for older standalone home-screen launches', () => { vi.stubGlobal('matchMedia', () => ({ matches: true })); render(<AppHomeEntry />); expect(m.replace).toHaveBeenCalledWith('/app') })
it.each(['/?code=synthetic-code','/?token_hash=synthetic&type=recovery','/#access_token=synthetic','/?error=access_denied','/?view=website'])('preserves incoming callback/recovery and explicit website URLs %s', path => {
  m.native.mockReturnValue(true); window.history.replaceState({}, '', path); render(<AppHomeEntry />); expect(m.replace).not.toHaveBeenCalled()
})
