import { createPublicContentClient } from '../supabase/public-content'
export type MinistryLink = { id: string; name: string; url: string; category: string | null }
export function isOfficialMediaLink(link: MinistryLink, kind: 'channels' | 'music') {
  try {
    const url = new URL(link.url)
    if (url.protocol !== 'https:' || url.username || url.password) return false
    const host = url.hostname.toLowerCase()
    if (kind === 'channels') return ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'music.youtube.com'].includes(host)
    return /music|worship|praise/i.test(link.category || '') || ['music.youtube.com', 'open.spotify.com', 'music.apple.com', 'soundcloud.com'].includes(host)
  } catch { return false }
}
export async function getOfficialMediaLinks(kind: 'channels' | 'music') {
  const client = createPublicContentClient()
  if (!client) return { links: [] as MinistryLink[], available: false }
  try {
    const { data, error } = await client.from('social_links').select('id,name,url,category')
      .eq('is_active', true).order('sort_order', { ascending: true })
    return { links: error ? [] : (data || []).filter(link => isOfficialMediaLink(link, kind)), available: !error }
  } catch { return { links: [] as MinistryLink[], available: false } }
}
