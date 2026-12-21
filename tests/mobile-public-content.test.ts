import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({ sdk: vi.fn(), from: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: m.sdk }))
import { createPublicContentClient } from '../lib/supabase/public-content'
import { gatheringDate, gatheringTime, getMobileHomeContent } from '../lib/public/mobile-home'
import { getOfficialMediaLinks, isOfficialMediaLink } from '../lib/public/official-links'
function query(result: unknown, reject=false) {
  const promise=reject?Promise.reject(new Error('synthetic network failure')):Promise.resolve(result)
  const q={select:vi.fn(),order:vi.fn(),limit:vi.fn(),gte:vi.fn(),or:vi.fn(),eq:vi.fn(),then:promise.then.bind(promise)}
  for(const key of ['select','order','limit','gte','or','eq'] as const)q[key].mockReturnValue(q)
  return q
}
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://synthetic-preview.invalid');vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','sb_publishable_synthetic');vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY','');m.sdk.mockReturnValue({from:m.from})})
afterEach(vi.unstubAllEnvs)
it('does not create a client or fall back to another backend when configuration is absent',async()=>{
 vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','');expect(createPublicContentClient()).toBeNull()
 expect((await getMobileHomeContent()).announcementsAvailable).toBe(false);expect(m.sdk).not.toHaveBeenCalled()
})
it('never forwards an authenticated Citizen session or service key to public queries',()=>{
 createPublicContentClient()
 expect(m.sdk).toHaveBeenCalledWith('https://synthetic-preview.invalid','sb_publishable_synthetic',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
})
it('bounds public feeds and filters upcoming gatherings without fabricated fallbacks',async()=>{
 const notices=query({data:[],error:null}),meetings=query({data:[],error:null});m.from.mockReturnValueOnce(notices).mockReturnValueOnce(meetings)
 const content=await getMobileHomeContent();expect(content.announcementsAvailable).toBe(true);expect(content.gatherings).toEqual([])
 expect(notices.limit).toHaveBeenCalledWith(2);expect(meetings.limit).toHaveBeenCalledWith(2);expect(meetings.or).toHaveBeenCalledWith(expect.stringMatching(/^meeting_date.gte.\d{4}-\d{2}-\d{2},meeting_date.is.null$/))
})
it('keeps a working gathering feed when the announcement query fails',async()=>{
 m.from.mockReturnValueOnce(query(null,true)).mockReturnValueOnce(query({data:[{title:'Synthetic gathering'}],error:null}))
 const content=await getMobileHomeContent();expect(content.announcementsAvailable).toBe(false);expect(content.gatheringsAvailable).toBe(true);expect(content.gatherings).toHaveLength(1)
})
it('does not expose database internals in failed feed results',async()=>{
 m.from.mockReturnValue(query({data:null,error:{message:'private-schema-detail'}}));expect(JSON.stringify(await getMobileHomeContent())).not.toContain('private-schema-detail')
})
it.each(['javascript:alert(1)','http://youtube.com/channel/test','https://youtube.com.evil.invalid/test','https://youtube.com@evil.invalid/test'])('rejects unsafe or misleading YouTube URL %s',url=>{expect(isOfficialMediaLink({id:'synthetic',name:'Synthetic',url,category:null},'channels')).toBe(false)})
it('only exposes published active channel links from the anonymous data source',async()=>{
 const q=query({data:[{id:'one',name:'Synthetic channel',url:'https://www.youtube.com/@synthetic',category:'Teaching'},{id:'two',name:'Other',url:'https://example.invalid',category:'Other'}],error:null});m.from.mockReturnValue(q)
 const result=await getOfficialMediaLinks('channels');expect(result.links).toHaveLength(1);expect(q.eq).toHaveBeenCalledWith('is_active',true)
})
it('classifies existing published music without inventing a music channel',()=>{
 expect(isOfficialMediaLink({id:'one',name:'Synthetic',url:'https://music.youtube.com/channel/synthetic',category:null},'music')).toBe(true)
 expect(isOfficialMediaLink({id:'two',name:'Synthetic',url:'https://example.invalid',category:'Teaching'},'music')).toBe(false)
})
it('handles unknown or malformed schedule dates safely',()=>{expect(gatheringDate(null)).toBe('Date to be announced');expect(gatheringDate('not-a-date')).toBe('Date to be announced')})

it.each([['18:30:00','18:30'],['6:30 PM','6:30 PM'],['18:30 UTC','18:30 UTC']])('preserves actual gathering time information %s', (value,expected)=>{expect(gatheringTime(value)).toBe(expected)})

it('keeps the public home usable when client configuration is malformed',async()=>{
 m.sdk.mockImplementation(()=>{throw new Error('private configuration detail')})
 const result=await getMobileHomeContent();expect(result.announcementsAvailable).toBe(false);expect(JSON.stringify(result)).not.toContain('private configuration detail')
})
