import { v2 as cloudinary } from 'cloudinary'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim(),
  )
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

export type UploadedImageMetadata = {
  url: string
  publicId: string
  width: number | null
  height: number | null
  format: string | null
  bytes: number
}

export type ImageUploadResult =
  | { ok: true; data: UploadedImageMetadata }
  | { ok: false; reason: 'not-configured' | 'invalid-file' | 'upload-failed'; message: string }

export async function uploadItemImage(file: File): Promise<ImageUploadResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      reason: 'invalid-file',
      message: 'Unsupported image format. Please upload JPG, PNG, WEBP, or HEIC.',
    }
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      reason: 'invalid-file',
      message: 'Image must be between 1 byte and 10 MB.',
    }
  }

  if (!isCloudinaryConfigured()) {
    return {
      ok: false,
      reason: 'not-configured',
      message:
        'Cloudinary is not configured yet (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET missing).',
    }
  }

  configureCloudinary()
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  try {
    const result = await new Promise<{
      secure_url: string
      public_id: string
      width?: number
      height?: number
      format?: string
      bytes?: number
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'reclaim-ai/items',
          resource_type: 'image',
          transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto' }],
        },
        (err, res) => {
          if (err || !res) return reject(err ?? new Error('Cloudinary upload failed'))
          resolve(res)
        },
      )
      stream.end(buffer)
    })

    return {
      ok: true,
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width ?? null,
        height: result.height ?? null,
        format: result.format ?? null,
        bytes: result.bytes ?? file.size,
      },
    }
  } catch (error) {
    return {
      ok: false,
      reason: 'upload-failed',
      message: error instanceof Error ? error.message : 'Cloudinary image upload failed.',
    }
  }
}
