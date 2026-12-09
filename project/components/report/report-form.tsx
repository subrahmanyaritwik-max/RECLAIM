'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, Lock, Sparkles, X } from 'lucide-react'
import { CATEGORIES, LOCATIONS, type Category, type CampusLocation, type ItemStatus } from '@/lib/items'
import { submitReport, type ReportSuccessData } from '@/lib/api'
import { useSession } from '@/lib/auth-client'
import { Field, FormAlert, describedBy, inputClass } from '@/components/form-fields'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic']
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Values = {
  title: string
  category: string
  description: string
  secretDetails: string
  location: string
  locationDetail: string
  date: string
  time: string
  contactEmail: string
  handover: string
}

type Errors = Partial<Record<keyof Values | 'image', string>>

type Status =
  | { type: 'idle' }
  | { type: 'submitting' }
  | { type: 'success'; data: ReportSuccessData }
  | { type: 'unauthorized'; message: string }
  | { type: 'not-configured'; message: string }
  | { type: 'error'; message: string }

const EMPTY: Values = {
  title: '',
  category: '',
  description: '',
  secretDetails: '',
  location: '',
  locationDetail: '',
  date: '',
  time: '',
  contactEmail: '',
  handover: '',
}

type ErrorKey = keyof Errors

const STEPS: { title: string; fields: ErrorKey[] }[] = [
  { title: 'Item details', fields: ['title', 'category', 'description', 'secretDetails', 'image'] },
  { title: 'Where & when', fields: ['location', 'locationDetail', 'date', 'time', 'handover'] },
  { title: 'Contact', fields: ['contactEmail'] },
]

function stepOf(key: ErrorKey) {
  return Math.max(0, STEPS.findIndex((s) => s.fields.includes(key)))
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Report progress">
      {STEPS.map((s, i) => {
        const state = i < step ? 'done' : i === step ? 'current' : 'todo'
        return (
          <li key={s.title} className="flex flex-1 items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                state === 'done' && 'bg-brand text-brand-foreground',
                state === 'current' && 'bg-primary text-primary-foreground ring-4 ring-brand/15',
                state === 'todo' && 'bg-muted text-muted-foreground',
              )}
            >
              {state === 'done' ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn('hidden text-sm font-medium sm:inline', state === 'todo' ? 'text-muted-foreground' : 'text-foreground')}>
              {s.title}
              <span className="sr-only">{state === 'done' ? ' (completed)' : state === 'current' ? ' (current step)' : ''}</span>
            </span>
            {i < STEPS.length - 1 && <span className={cn('h-px flex-1', i < step ? 'bg-brand' : 'bg-border')} aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

function validate(values: Values, image: File | null, kind: ItemStatus): Errors {
  const errors: Errors = {}
  const title = values.title.trim()
  if (!title) errors.title = 'Give the item a short name.'
  else if (title.length > 80) errors.title = 'Keep the name under 80 characters.'

  if (!CATEGORIES.includes(values.category as Category)) errors.category = 'Choose a category.'

  const description = values.description.trim()
  if (description.length < 20) errors.description = 'Add at least 20 characters — colour, brand, and markings help most.'
  else if (description.length > 1000) errors.description = 'Keep the description under 1000 characters.'

  if (values.secretDetails.length > 600) errors.secretDetails = 'Keep private clues under 600 characters.'

  if (!LOCATIONS.includes(values.location as CampusLocation)) errors.location = 'Choose where on campus.'
  if (values.locationDetail.length > 160) errors.locationDetail = 'Keep this under 160 characters.'

  if (!values.date) errors.date = 'Enter a date.'
  else {
    const picked = new Date(`${values.date}T${values.time || '00:00'}`)
    if (Number.isNaN(picked.getTime())) errors.date = 'Enter a valid date.'
    else if (picked.getTime() > Date.now() + 86400_000) errors.date = 'The date can’t be in the future.'
  }

  if (!EMAIL_PATTERN.test(values.contactEmail.trim())) errors.contactEmail = 'Enter a valid email address.'

  if (kind === 'found') {
    if (!image) errors.image = 'Add a photo so the owner can recognise it.'
    if (!values.handover) errors.handover = 'Tell us where the item is now.'
  }
  return errors
}

export function ReportForm({ kind }: { kind: ItemStatus }) {
  const { data: session } = useSession()
  const [values, setValues] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>({ type: 'idle' })
  const [step, setStep] = useState(0)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)

  const isLost = kind === 'lost'
  const submitting = status.type === 'submitting'

  useEffect(() => {
    if (session?.user?.email && !values.contactEmail) {
      setValues((current) => ({ ...current, contactEmail: session.user.email }))
    }
  }, [session?.user?.email, values.contactEmail])

  const update = (key: keyof Values) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = event.target.value
    setValues((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const clearImage = () => {
    if (preview) URL.revokeObjectURL(preview)
    setImage(null)
    setPreview(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  const goToStep = (next: number) => {
    setStep(next)
    requestAnimationFrame(() => stepHeading.current?.focus())
  }

  const onNext = () => {
    const all = validate(values, image, kind)
    const stepErrors: Errors = {}
    for (const key of STEPS[step].fields) if (all[key]) stepErrors[key] = all[key]
    setErrors((current) => ({ ...current, ...stepErrors }))
    const first = STEPS[step].fields.find((key) => stepErrors[key])
    if (first) {
      requestAnimationFrame(() => document.getElementById(`report-${first}`)?.focus())
      return
    }
    if (status.type === 'error') setStatus({ type: 'idle' })
    goToStep(step + 1)
  }

  const onDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const onImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) handleFile(file)
  }

  const handleFile = (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      clearImage()
      setErrors((current) => ({ ...current, image: 'Use a JPG, PNG, WEBP or HEIC image.' }))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      clearImage()
      setErrors((current) => ({ ...current, image: 'Images must be 10 MB or smaller.' }))
      return
    }
    if (preview) URL.revokeObjectURL(preview)
    setImage(file)
    setPreview(URL.createObjectURL(file))
    setErrors((current) => ({ ...current, image: undefined }))
  }

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step < STEPS.length - 1) {
      onNext()
      return
    }
    const nextErrors = validate(values, image, kind)
    setErrors(nextErrors)
    const firstError = (Object.keys(nextErrors) as ErrorKey[]).find((key) => nextErrors[key])
    if (firstError) {
      setStatus({ type: 'error', message: 'Please fix the highlighted fields and try again.' })
      setStep(stepOf(firstError))
      requestAnimationFrame(() => document.getElementById(`report-${firstError}`)?.focus())
      return
    }

    setStatus({ type: 'submitting' })
    const result = await submitReport({
      kind,
      title: values.title.trim(),
      category: values.category as Category,
      description: values.description.trim(),
      secretDetails: values.secretDetails.trim(),
      location: values.location as CampusLocation,
      locationDetail: values.locationDetail.trim(),
      date: values.date,
      time: values.time,
      contactEmail: values.contactEmail.trim(),
      handover: isLost ? undefined : values.handover,
      image,
    })

    if (result.ok) {
      setStatus({ type: 'success', data: result.data })
      setValues({ ...EMPTY, contactEmail: session?.user?.email ?? '' })
      clearImage()
      setStep(0)
    } else if (result.reason === 'unauthorized') {
      setStatus({ type: 'unauthorized', message: result.message })
    } else if (result.reason === 'not-configured') {
      setStatus({ type: 'not-configured', message: result.message })
    } else {
      setStatus({ type: 'error', message: result.message })
    }
    requestAnimationFrame(() => alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  const fieldProps = (key: keyof Values, hint?: string) => ({
    id: `report-${key}`,
    name: key,
    value: values[key],
    onChange: update(key),
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': describedBy(`report-${key}`, errors[key], hint),
    disabled: submitting,
  })

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-8">
      {!session?.user && (
        <FormAlert tone="info" title="Sign in required to save reports">
          You can fill out the form below, and{' '}
          <Link href={`/login?next=${isLost ? '/report-lost' : '/report-found'}`} className="font-semibold text-brand underline">
            sign in here
          </Link>{' '}
          when you&apos;re ready to submit and run AI matching.
        </FormAlert>
      )}

      <div className="flex flex-col gap-3">
        <Stepper step={step} />
        <h2 ref={stepHeading} tabIndex={-1} className="text-sm text-muted-foreground focus:outline-none">
          Step {step + 1} of {STEPS.length}: <span className="font-medium text-foreground">{STEPS[step].title}</span>
        </h2>
      </div>
      <div ref={alertRef} className="scroll-mt-24 empty:hidden">
        {status.type === 'success' && (
          <FormAlert tone="success" title="Report saved & AI analysis triggered">
            <div className="flex flex-col gap-2">
              <p>
                Reference <span className="font-mono font-semibold text-foreground">{status.data.id}</span>.{' '}
                {status.data.matchesCreated > 0
                  ? `RECLAIM AI found ${status.data.matchesCreated} candidate match(es) and launched multi-agent investigation.`
                  : 'Your report is now live and indexed for semantic & visual matching.'}
              </p>
              {status.data.aiAnalysis?.aiSummary && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Sparkles className="size-3.5 text-brand" aria-hidden />
                  {status.data.aiAnalysis.aiSummary}
                </p>
              )}
              <div className="mt-1 flex flex-wrap gap-2">
                <Link href={`/items/${status.data.id}`} className={buttonVariants({ size: 'sm', className: 'h-8 px-3 text-xs' })}>
                  View Listing
                </Link>
                {status.data.matchesCreated > 0 && (
                  <Link href="/matches" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'h-8 px-3 text-xs' })}>
                    Inspect AI Matches
                  </Link>
                )}
              </div>
            </div>
          </FormAlert>
        )}
        {status.type === 'unauthorized' && (
          <FormAlert tone="error" title="Sign in required">
            {status.message}{' '}
            <Link href={`/login?next=${isLost ? '/report-lost' : '/report-found'}`} className="font-semibold text-brand underline">
              Sign in now
            </Link>
          </FormAlert>
        )}
        {status.type === 'not-configured' && (
          <FormAlert tone="info" title="External service configuration required">
            {status.message}
          </FormAlert>
        )}
        {status.type === 'error' && (
          <FormAlert tone="error" title="We couldn't submit your report">
            {status.message}
          </FormAlert>
        )}
      </div>

      <fieldset className="flex flex-col gap-5 animate-in fade-in slide-in-from-right-2 duration-300" disabled={submitting} hidden={step !== 0}>
        <legend className="mb-1 text-lg font-semibold text-foreground">About the item</legend>
        <Field id="report-title" label="Item name" error={errors.title} hint="e.g. Black backpack, Student ID card">
          <input {...fieldProps('title', 'e.g. Black backpack, Student ID card')} type="text" maxLength={80} autoComplete="off" className={inputClass} />
        </Field>
        <Field id="report-category" label="Category" error={errors.category}>
          <select {...fieldProps('category')} className={inputClass}>
            <option value="" disabled>
              Select a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="report-description"
          label="Public description"
          error={errors.description}
          hint={isLost ? 'Colour, brand, size, stickers, damage — anything that makes it yours.' : 'Describe what you see publicly. Leave out private contents so the owner can prove ownership.'}
        >
          <textarea
            {...fieldProps(
              'description',
              isLost ? 'Colour, brand, size, stickers, damage — anything that makes it yours.' : 'Describe what you see publicly. Leave out private contents so the owner can prove ownership.',
            )}
            rows={4}
            maxLength={1000}
            className={cn(inputClass, 'h-auto resize-y py-3 leading-relaxed')}
          />
        </Field>

        <Field
          id="report-secretDetails"
          label="Private verification clue"
          optional
          error={errors.secretDetails}
          hint="NEVER shown publicly. Used only by our Ownership Verification Agent to verify legitimate ownership (e.g., contents inside pocket, engraving, lock screen photo)."
        >
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-brand" aria-hidden />
            <textarea
              {...fieldProps('secretDetails')}
              rows={2}
              maxLength={600}
              placeholder={
                isLost
                  ? 'e.g. Contains an Intro to Algorithms textbook and a red USB drive in the small pocket'
                  : 'e.g. Textbook inside has initials A.R. and a silver calculator in the front pocket'
              }
              className={cn(inputClass, 'h-auto resize-y py-2.5 pl-10 leading-relaxed')}
            />
          </div>
        </Field>

        <Field id="report-image" label="Photo" optional={isLost} error={errors.image} hint="JPG, PNG, WEBP or HEIC, up to 10 MB. Used for CLIP visual fingerprinting.">
          {preview ? (
            <div className="relative flex items-center gap-4 rounded-xl border border-border bg-muted p-3">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-background">
                <Image src={preview || '/placeholder.svg'} alt="Selected photo preview" fill className="object-cover" unoptimized />
              </div>
              <div className="flex min-w-0 flex-col">
                <p className="truncate text-sm font-medium text-foreground">{image?.name}</p>
                <p className="text-sm text-muted-foreground">{image ? `${(image.size / 1024 / 1024).toFixed(1)} MB` : ''}</p>
              </div>
              <button
                type="button"
                onClick={clearImage}
                className="ml-auto inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
                <span className="sr-only">Remove photo</span>
              </button>
            </div>
          ) : (
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted px-6 py-10 text-center transition-colors hover:border-brand/50 hover:bg-accent has-[:focus-visible]:border-brand has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand/20',
                dragging && 'border-brand bg-accent',
                errors.image && 'border-destructive',
              )}
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-background shadow-sm">
                <ImagePlus className="size-5 text-brand" aria-hidden />
              </span>
              <span className="text-sm font-medium text-foreground">
                {dragging ? 'Drop to upload' : 'Drag a photo here, or click to browse'}
              </span>
              <span className="text-sm text-muted-foreground">{isLost ? 'A photo of the item or a similar model helps visual matching.' : 'A clear photo of the item itself.'}</span>
              <input
                ref={fileInput}
                id="report-image"
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                onChange={onImageChange}
                aria-invalid={errors.image ? true : undefined}
                aria-describedby={describedBy('report-image', errors.image, 'hint')}
                className="sr-only"
              />
            </label>
          )}
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-5 animate-in fade-in slide-in-from-right-2 duration-300" disabled={submitting} hidden={step !== 1}>
        <legend className="mb-1 text-lg font-semibold text-foreground">{isLost ? 'Where and when you lost it' : 'Where and when you found it'}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="report-location" label="Campus location" error={errors.location}>
            <select {...fieldProps('location')} className={inputClass}>
              <option value="" disabled>
                Select a location
              </option>
              {LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="report-locationDetail" label="More detail" optional error={errors.locationDetail}>
            <input {...fieldProps('locationDetail')} type="text" maxLength={160} placeholder="Room, floor or landmark" className={inputClass} />
          </Field>
          <Field id="report-date" label={isLost ? 'Date lost' : 'Date found'} error={errors.date}>
            <input {...fieldProps('date')} type="date" className={inputClass} />
          </Field>
          <Field id="report-time" label="Approximate time" optional>
            <input {...fieldProps('time')} type="time" className={inputClass} />
          </Field>
        </div>
        {!isLost && (
          <Field id="report-handover" label="Where is the item now?" error={errors.handover}>
            <select {...fieldProps('handover')} className={inputClass}>
              <option value="" disabled>
                Select an option
              </option>
              <option value="security-desk">Handed to campus security</option>
              <option value="library-desk">Handed to the library front desk</option>
              <option value="with-finder">I still have it</option>
            </select>
          </Field>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-5 animate-in fade-in slide-in-from-right-2 duration-300" disabled={submitting} hidden={step !== 2}>
        <legend className="mb-1 text-lg font-semibold text-foreground">How we reach you</legend>
        <Field id="report-contactEmail" label="Email" error={errors.contactEmail} hint="Never shown publicly. Used only to notify you.">
          <input
            {...fieldProps('contactEmail', 'Never shown publicly. Used only to notify you.')}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@university.edu"
            className={inputClass}
          />
        </Field>
      </fieldset>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between">
        {step > 0 ? (
          <Button type="button" variant="ghost" onClick={() => goToStep(step - 1)} disabled={submitting} className="h-12 px-4 text-[15px]">
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">You can edit or withdraw this report at any time.</p>
        )}
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={onNext} className="h-12 px-6 text-[15px]">
            Continue
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button type="submit" disabled={submitting} className="h-12 px-6 text-[15px]">
            {submitting && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}
            {submitting ? 'Analysing & submitting…' : isLost ? 'Submit lost report' : 'Submit found report'}
          </Button>
        )}
      </div>
    </form>
  )
}
