// Candidate navigation must never send a Firebase session into Supabase auth.
export const firebaseHomeLinks: Readonly<Record<string, string>> = {
  '/register': '/firebase-dev?mode=register',
  '/login': '/firebase-dev',
  '/public/books': '/firebase-dev/resources/book',
  '/app/channels': '/firebase-dev/resources/channel',
  '/public/announcements': '/firebase-dev/resources/announcement',
  '/study': '/firebase-dev/resources/study',
  '/public/posts': '/firebase-dev/resources/teaching',
  '/app/music': '/firebase-dev/resources/music',
  '/public/giving': '/firebase-dev/resources/giving',
  '/public/meetings': '/firebase-dev/resources/gathering',
}
