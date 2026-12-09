'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { LogOut, Menu, Shield, UserCheck, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, buttonVariants } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { signOut, useSession } from '@/lib/auth-client'

export const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/browse', label: 'Browse Items' },
  { href: '/matches', label: 'AI Matches' },
  { href: '/report-lost', label: 'Report Lost' },
  { href: '/report-found', label: 'Report Found' },
  { href: '/how-it-works', label: 'How It Works' },
]

export function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const { data: session, isPending } = useSession()

  const user = session?.user as { name?: string; email?: string; role?: string } | undefined
  const isAdmin = user?.role === 'admin' || user?.role === 'staff'
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  const handleSignOut = async () => {
    await signOut()
    setOpen(false)
    router.push('/')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <Logo onClick={() => setOpen(false)} />

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                    isActive(link.href) && 'text-foreground',
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {!isPending && user ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  className={buttonVariants({ variant: 'ghost', className: 'h-9 gap-1.5 px-3 text-sm' })}
                >
                  <Shield className="size-3.5 text-brand" aria-hidden />
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                className={buttonVariants({ variant: 'outline', className: 'h-9 gap-2 px-3.5 text-sm' })}
              >
                <UserCheck className="size-3.5 text-brand" aria-hidden />
                <span className="max-w-32 truncate">{user.name || 'Dashboard'}</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                onClick={handleSignOut}
                className="h-9 px-2.5 text-sm text-muted-foreground hover:text-foreground"
                aria-label="Sign out"
              >
                <LogOut className="size-4" aria-hidden />
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: 'ghost', className: 'h-9 px-3.5 text-sm' })}>
                Login
              </Link>
              <Link href="/signup" className={buttonVariants({ className: 'h-9 px-4 text-sm' })}>
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-muted lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-border bg-background lg:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
                  isActive(link.href) && 'bg-muted text-foreground',
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-4">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className={buttonVariants({ variant: 'outline', className: 'h-11 text-sm' })}
                  >
                    Dashboard
                  </Link>
                  <Button type="button" variant="ghost" onClick={handleSignOut} className="h-11 text-sm">
                    Sign Out
                  </Button>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className={buttonVariants({ variant: 'secondary', className: 'col-span-2 h-10 text-sm' })}
                    >
                      Admin Console
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className={buttonVariants({ variant: 'outline', className: 'h-11 text-sm' })}
                  >
                    Login
                  </Link>
                  <Link href="/signup" onClick={() => setOpen(false)} className={buttonVariants({ className: 'h-11 text-sm' })}>
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
