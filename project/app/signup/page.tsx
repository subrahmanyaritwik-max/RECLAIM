import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm } from '@/components/auth/auth-form'

export const metadata: Metadata = { title: 'Sign Up' }

export default function SignupPage() {
  return (
    <div className="flex justify-center bg-muted px-4 py-16 sm:py-24">
      <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-3xl bg-card" />}>
        <AuthForm mode="signup" />
      </Suspense>
    </div>
  )
}
