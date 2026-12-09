import { Hero } from '@/components/home/hero'
import { HowItWorks } from '@/components/home/how-it-works'
import { RecentItems } from '@/components/home/recent-items'
import { AiMatching } from '@/components/home/ai-matching'
import { TrustSafety } from '@/components/home/trust-safety'
import { Cta } from '@/components/home/cta'

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <RecentItems />
      <AiMatching />
      <TrustSafety />
      <Cta />
    </>
  )
}
