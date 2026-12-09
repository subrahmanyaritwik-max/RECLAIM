'use client'

import { useState } from 'react'
import Image, { type ImageProps } from 'next/image'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'

type SafeImageProps = Omit<ImageProps, 'src' | 'onError'> & {
  src?: string | null
  fallbackLabel?: string
}

export function SafeImage({ src, alt, fallbackLabel, className, ...props }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-accent text-accent-foreground"
      >
        <ImageOff className="size-6 opacity-70" aria-hidden />
        <span className="px-4 text-center text-sm font-medium">{fallbackLabel ?? 'Photo unavailable'}</span>
      </div>
    )
  }

  return <Image src={src} alt={alt} className={cn(className)} onError={() => setFailedSrc(src)} {...props} />
}
