import { v2 as cloudinary } from 'cloudinary'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

export interface UploadResult {
  url: string
  publicId: string
  format: string
  bytes: number
}

/**
 * Upload a file buffer to Cloudinary.
 * @param buffer - File buffer
 * @param folder - Cloudinary folder (e.g. 'sapawarga/ktp')
 * @param publicId - Optional public ID (used for overwrite)
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  folder: string,
  options?: { publicId?: string; resourceType?: 'image' | 'raw' | 'auto' }
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const uploadOptions: Record<string, unknown> = {
      folder,
      resource_type: options?.resourceType ?? 'auto',
    }
    if (options?.publicId) {
      uploadOptions.public_id = options.publicId
    }

    cloudinary.uploader
      .upload_stream(uploadOptions, (error, result) => {
        if (error) return reject(error)
        if (!result) return reject(new Error('Upload failed'))
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
        })
      })
      .end(buffer)
  })
}

export async function deleteFromCloudinary(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId)
}

export { cloudinary }
