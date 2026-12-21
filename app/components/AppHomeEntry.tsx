'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Capacitor } from '@capacitor/core'
export default function AppHomeEntry() {
  const router = useRouter()
  useEffect(() => {
    // Never consume callback, recovery, error or other incoming URL parameters.
    // ?view=website also gives installed/native users an explicit website view.
    if (window.location.search || window.location.hash) return
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone
    if (Capacitor.isNativePlatform() || standalone) router.replace('/app')
  }, [router])
  return null
}
