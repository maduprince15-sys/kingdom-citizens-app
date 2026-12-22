'use client'

import Image from 'next/image'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import { createClient, supabaseConfigured } from '../../lib/supabase/client'
import GoogleLoginButton from '../components/GoogleLoginButton'

export default function LoginPage() {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingUser, setCheckingUser] = useState(supabaseConfigured)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabaseConfigured) return
    async function checkUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        router.replace('/dashboard')
        return
      }

      setCheckingUser(false)
    }

    checkUser()
  }, [router, supabase])

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        setMessage(error.message)
        setLoading(false)
        return
      }

      router.push('/dashboard')
      router.refresh()
    } catch {
      setMessage('Unable to reach sign-in services. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (checkingUser) {
    return (
      <main className='flex min-h-screen items-center justify-center bg-[#050303] p-6 text-white'>
        <div className='rounded-2xl border border-yellow-900/40 bg-[#120707] p-6 text-center'>
          <p className='text-yellow-300'>Checking account...</p>
        </div>
      </main>
    )
  }

  return (
    <main className='kc-site min-h-screen bg-[#050303] text-white'>
      <section className='flex min-h-screen items-center justify-center px-4 py-10'>
        <div className='w-full max-w-md overflow-hidden rounded-[2rem] kc-glass shadow-2xl shadow-black/50'>
          <div className='p-6 pb-3 text-center'>
            <Image width={1536} height={1024} sizes='192px'
              src='/kingdom-citizens-logo.png'
              alt='The Kingdom Citizens'
              className='mx-auto h-auto w-full max-w-[12rem] object-contain'
            />


            <h1 className='mt-2 text-3xl font-black'>
              Already a Citizen? Sign In
            </h1>

            <p className='mt-3 text-sm leading-6 text-gray-300'>
              Access your Kingdom Citizens community.
            </p>
          </div>

          <div className='p-6'>
            {!supabaseConfigured && (
              <p role="status" className="mb-4 rounded-xl border border-amber-400/30 bg-amber-100/[.07] p-4 text-sm leading-6 text-[#f3d99f]">
                This Preview is for design review. Member sign-in needs a separate test database connection.
              </p>
            )}
            <form onSubmit={handleLogin} className='space-y-4'>
              <div>
                <label className='mb-2 block text-sm text-gray-300'>
                  Email
                </label>
                <input
                  type='email'
                  placeholder='Enter your email'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className='kc-auth-input'
                  required
                />
              </div>

              <div>
                <label className='mb-2 block text-sm text-gray-300'>
                  Password
                </label>
                <input
                  type='password'
                  placeholder='Enter your password'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className='kc-auth-input'
                  required
                />
              </div>

              <button
                type='submit'
                disabled={loading || !supabaseConfigured}
                className='w-full rounded-xl bg-[#c7a366] p-3 font-bold text-[#1b0d0e] hover:bg-[#e6c78f] disabled:opacity-50'
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className='my-5 flex items-center gap-3'>
              <div className='h-px flex-1 bg-yellow-900/50' />
              <span className='text-sm text-gray-400'>or</span>
              <div className='h-px flex-1 bg-yellow-900/50' />
            </div>

            <GoogleLoginButton />

            {message && (
              <p className='mt-4 rounded-xl border border-red-800 bg-red-950/40 p-3 text-sm text-red-300'>
                {message}
              </p>
            )}

            <div className='mt-6 space-y-3 text-center text-sm'>
              <p className='text-gray-300'>
                Don&apos;t have an account?{' '}
                <Link href='/register' className='font-bold text-yellow-300 underline'>
                  Become a Citizen
                </Link>
              </p>

              <p>
                <Link href='/forgot-password' className='text-gray-400 underline'>
                  Forgot password?
                </Link>
              </p>

              <p>
                <Link href='/' className='text-gray-500 underline'>
                  Back to public site
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
