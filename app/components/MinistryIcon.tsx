const paths = {
  home: 'm3 10 9-7 9 7v11h-7v-7h-4v7H3z',
  book: 'M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1m0-15c3-2 7-2 10-1v15c-3-1-7-1-10 1V5Z',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Zm2-3v6m10-6v6M3 11h18',
  account: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
  play: 'm9 7 8 5-8 5V7ZM3 5h18v14H3V5Z',
  study: 'M4 3h16v18H4zM8 7h8m-8 4h8m-8 4h4',
  teaching: 'M4 4h16v12H4zM8 21l4-5 4 5m-8-12h8',
  music: 'M10 18V5l10-2v13M10 8l10-2M10 18a3 3 0 1 1-3-3c2 0 3 1 3 3Zm10-2a3 3 0 1 1-3-3c2 0 3 1 3 3Z',
  heart: 'M20 5c-3-3-7-1-8 1-1-2-5-4-8-1-5 5 3 11 8 15 5-4 13-10 8-15Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
} as const
export type MinistryIconName = keyof typeof paths
export default function MinistryIcon({ name, className }: { name: MinistryIconName; className?: string }) {
  return <svg className={className} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>
}
