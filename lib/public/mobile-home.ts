import { createPublicContentClient } from '../supabase/public-content'
export type HomeAnnouncement = { id: string; title: string; content: string; created_at: string }
export type HomeGathering = { title: string; meeting_date: string | null; meeting_time: string | null; platform: string | null }
export type MobileHomeContent = { announcements: HomeAnnouncement[]; gatherings: HomeGathering[]; announcementsAvailable: boolean; gatheringsAvailable: boolean }
export async function getMobileHomeContent(): Promise<MobileHomeContent> {
  const empty = { announcements: [], gatherings: [], announcementsAvailable: false, gatheringsAvailable: false }
  const client = createPublicContentClient()
  if (!client) return empty
  // Partial failures stay independent. No sample ministry notices or dates.
  const [announcements, gatherings] = await Promise.allSettled([
    client.from('app_announcements').select('id,title,content,created_at')
      .order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(2),
    client.from('meetings').select('title,meeting_date,meeting_time,platform')
      .or(`meeting_date.gte.${new Date().toISOString().slice(0, 10)},meeting_date.is.null`).order('meeting_date', { ascending: true, nullsFirst: false }).limit(2),
  ])
  return {
    announcements: announcements.status === 'fulfilled' && !announcements.value.error ? announcements.value.data || [] : [],
    gatherings: gatherings.status === 'fulfilled' && !gatherings.value.error ? gatherings.value.data || [] : [],
    announcementsAvailable: announcements.status === 'fulfilled' && !announcements.value.error,
    gatheringsAvailable: gatherings.status === 'fulfilled' && !gatherings.value.error,
  }
}
export function gatheringDate(date: string | null) {
  if (!date) return 'Date to be announced'
  const parsed = new Date(`${date}T12:00:00Z`)
  return Number.isNaN(parsed.getTime()) ? 'Date to be announced' : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed)
}

export function gatheringTime(time: string | null) {
  // Preserve published AM/PM and timezone text; only omit plain time seconds.
  return time?.replace(/^(\d{2}:\d{2}):\d{2}$/, '$1') || ''
}
