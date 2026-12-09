import { useState, useCallback } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { UploadCloud, Loader2 } from 'lucide-react'
import api from '../lib/axios'
import { getApiErrorMessage } from '../lib/errors'

export interface UploadedImageResult {
  url: string
  title: string
}

interface ImageUploaderProps {
  // Whitelisted upload target on the API → CDN folder, e.g. 'article_main'
  type: string
  multiple?: boolean
  onUploaded: (images: UploadedImageResult[]) => void
  hint?: string
}

const MAX_SIZE = 5 * 1024 * 1024 // 5 MB (ต้องตรงกับฝั่ง backend)

export default function ImageUploader({
  type,
  multiple = false,
  onUploaded,
  hint
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback(
    async (accepted: File[], rejections: FileRejection[]) => {
      setError(null)
      if (rejections.length > 0) {
        setError('รองรับเฉพาะ .png .jpg .jpeg .webp ขนาดไม่เกิน 5MB')
      }
      if (accepted.length === 0) return

      setUploading(true)
      try {
        const form = new FormData()
        accepted.forEach((f) => form.append('images', f))
        form.append('type', type)

        const { data: res } = await api.post('/upload/images', form)
        const list: Array<{ url?: string; originalName?: string }> =
          Array.isArray(res?.data) ? res.data : []

        onUploaded(
          list
            .filter((d) => d?.url)
            .map((d) => ({
              url: String(d.url),
              title: String(d.originalName || '')
            }))
        )
      } catch (err) {
        console.error('Upload failed:', err)
        setError(getApiErrorMessage(err, 'อัปโหลดไม่สำเร็จ'))
      } finally {
        setUploading(false)
      }
    },
    [type, onUploaded]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/webp': ['.webp']
    },
    maxSize: MAX_SIZE,
    multiple,
    disabled: uploading
  })

  return (
    <div>
      <div
        {...getRootProps()}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all cursor-pointer ${
          isDragActive
            ? 'border-blue-500 bg-blue-50/60'
            : 'border-slate-300 bg-slate-50/40 hover:border-blue-400 hover:bg-blue-50/30'
        } ${uploading ? 'opacity-70 cursor-wait' : ''}`}
      >
        <input {...getInputProps()} />
        {uploading ? (
          <>
            <Loader2 className='w-6 h-6 text-blue-600 animate-spin' />
            <p className='text-sm text-slate-500'>กำลังอัปโหลด...</p>
          </>
        ) : (
          <>
            <UploadCloud className='w-6 h-6 text-slate-400' />
            <p className='text-sm text-slate-600 font-medium'>
              {isDragActive
                ? 'วางไฟล์ที่นี่'
                : `ลากไฟล์มาวาง หรือคลิกเพื่อเลือก${multiple ? 'ไฟล์ (หลายไฟล์ได้)' : 'ไฟล์'}`}
            </p>
            <p className='text-xs text-slate-400'>
              {hint || 'รองรับ .png .jpg .jpeg .webp (ไม่เกิน 5MB)'}
            </p>
          </>
        )}
      </div>
      {error && <p className='mt-2 text-xs text-red-600'>{error}</p>}
    </div>
  )
}
