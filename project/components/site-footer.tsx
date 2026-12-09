import Link from 'next/link'
import { Logo } from '@/components/logo'

const FOOTER_GROUPS = [
  {
    title: 'Platform',
    links: [
      { href: '/browse', label: 'Browse Items' },
      { href: '/report-lost', label: 'Report Lost' },
      { href: '/report-found', label: 'Report Found' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { href: '/how-it-works', label: 'How It Works' },
      { href: '/matches', label: 'AI Matches (Preview)' },
      { href: '/how-it-works#faq', label: 'FAQ' },
      { href: '/#trust', label: 'Trust & Safety' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/login', label: 'Login' },
      { href: '/signup', label: 'Sign Up' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_2fr] lg:px-8">
        <div className="flex max-w-sm flex-col gap-4">
          <Logo />
          <p className="text-sm leading-relaxed text-muted-foreground">
            An intelligent Lost &amp; Found platform, starting with university campuses. Report what you lost, return
            what you found.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-foreground">{group.title}</h2>
              <ul className="flex flex-col gap-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>{'© 2026 RECLAIM AI. All rights reserved.'}</p>
          <p>Powered by Neon PostgreSQL, Better Auth, Cloudinary, CLIP, Sentence Transformers &amp; LangGraph.</p>
        </div>
      </div>
    </footer>
  )
}
