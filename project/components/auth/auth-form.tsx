'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import { Field, FormAlert, describedBy, inputClass } from '@/components/form-fields'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { signIn, signUp } from '@/lib/auth-client'
import { cn } from '@/lib/utils'

type Mode = 'login' | 'signup'
type Values = { name: string; email: string; password: string; confirm: string; terms: boolean }
type Errors = Partial<Record<keyof Values, string>>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DEMO_ACCOUNTS = [
  { label: 'Student Owner', email: 'student@reclaim.demo', role: 'User' },
  { label: 'Finder', email: 'finder@reclaim.demo', role: 'User' },
  { label: 'Staff Admin', email: 'admin@reclaim.demo', role: 'Admin' },
] as const

function validate(values: Values, mode: Mode): Errors {
  const errors: Errors = {}
  if (mode === 'signup' && values.name.trim().length < 2) errors.name = 'Enter your full name.'
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (mode === 'login') {
    if (!values.password) errors.password = 'Enter your password.'
  } else {
    if (values.password.length < 8) errors.password = 'Use at least 8 characters.'
    if (values.confirm !== values.password) errors.confirm = 'Passwords don’t match.'
    if (!values.terms) errors.terms = 'You need to accept the terms to continue.'
  }
  return errors
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next') || '/profile'

  const [values, setValues] = useState<Values>({ name: '', email: '', password: '', confirm: '', terms: false })
  const [errors, setErrors] = useState<Errors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<{ type: 'idle' | 'invalid' | 'error'; message?: string }>({ type: 'idle' })
  const isSignup = mode === 'signup'

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const fillDemoAccount = (email: string) => {
    setValues((current) => ({ ...current, email, password: 'ReclaimDemo2026!' }))
    setErrors({})
    setStatus({ type: 'idle' })
  }

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = validate(values, mode)
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      setStatus({ type: 'invalid' })
      document.getElementById(`auth-${first}`)?.focus()
      return
    }

    setSubmitting(true)
    setStatus({ type: 'idle' })

    try {
      if (isSignup) {
        const res = await signUp.email({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
        })
        if (res.error) {
          setStatus({ type: 'error', message: res.error.message || 'Could not create account.' })
          setSubmitting(false)
          return
        }
      } else {
        const res = await signIn.email({
          email: values.email.trim(),
          password: values.password,
        })
        if (res.error) {
          setStatus({ type: 'error', message: res.error.message || 'Invalid email or password.' })
          setSubmitting(false)
          return
        }
      }

      router.push(nextPath.startsWith('/') ? nextPath : '/profile')
      router.refresh()
    } catch {
      setStatus({
        type: 'error',
        message: 'Authentication service is unavailable. Check that DATABASE_URL is configured.',
      })
      setSubmitting(false)
    }
  }

  const passwordHint = isSignup ? 'At least 8 characters.' : undefined

  return (
    <div className="flex w-full max-w-md flex-col gap-8">
      <div className="flex flex-col items-center gap-6 text-center">
        <Logo />
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {isSignup ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-[15px] text-muted-foreground">
            {isSignup ? 'Track your reports and claim found items.' : 'Sign in to manage your reports and claims.'}
          </p>
        </div>
      </div>

      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-[0_20px_50px_-30px_rgba(16,24,40,0.25)] sm:p-8"
      >
        {status.type === 'invalid' && <FormAlert tone="error" title="Please check the highlighted fields" />}
        {status.type === 'error' && (
          <FormAlert tone="error" title={isSignup ? 'Sign up failed' : 'Sign in failed'}>
            {status.message}
          </FormAlert>
        )}

        {!isSignup && (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-brand/35 bg-accent/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-accent-foreground">
              <Sparkles className="size-3.5" aria-hidden />
              Demo Accounts (Seeded)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemoAccount(acc.email)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {isSignup && (
          <Field id="auth-name" label="Full name" error={errors.name}>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              disabled={submitting}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy('auth-name', errors.name)}
              className={inputClass}
            />
          </Field>
        )}

        <Field id="auth-email" label={isSignup ? 'University email' : 'Email'} error={errors.email}>
          <input
            id="auth-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@university.edu"
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
            disabled={submitting}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy('auth-email', errors.email)}
            className={inputClass}
          />
        </Field>

        <Field id="auth-password" label="Password" error={errors.password} hint={passwordHint}>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              disabled={submitting}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={describedBy('auth-password', errors.password, passwordHint)}
              className={cn(inputClass, 'pr-11')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              className="absolute right-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              <span className="sr-only">{showPassword ? 'Hide password' : 'Show password'}</span>
            </button>
          </div>
        </Field>

        {isSignup && (
          <>
            <Field id="auth-confirm" label="Confirm password" error={errors.confirm}>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={values.confirm}
                onChange={(e) => set('confirm', e.target.value)}
                disabled={submitting}
                aria-invalid={errors.confirm ? true : undefined}
                aria-describedby={describedBy('auth-confirm', errors.confirm)}
                className={inputClass}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                <input
                  id="auth-terms"
                  type="checkbox"
                  checked={values.terms}
                  onChange={(e) => set('terms', e.target.checked)}
                  disabled={submitting}
                  aria-invalid={errors.terms ? true : undefined}
                  aria-describedby={describedBy('auth-terms', errors.terms)}
                  className="mt-0.5 size-4 shrink-0 accent-brand"
                />
                I agree to the Terms of Use and Privacy Policy.
              </label>
              {errors.terms && (
                <p id="auth-terms-error" className="text-sm text-destructive">
                  {errors.terms}
                </p>
              )}
            </div>
          </>
        )}

        <Button type="submit" disabled={submitting} className="mt-1 h-12 text-[15px]">
          {submitting && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}
          {isSignup ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isSignup ? 'Already have an account? ' : 'New to RECLAIM AI? '}
        <Link href={isSignup ? '/login' : '/signup'} className="font-semibold text-brand hover:underline">
          {isSignup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  )
}
