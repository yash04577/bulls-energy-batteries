import { useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import type { ProductImage } from '@store/shared'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { adminService } from '@/services'
import { errorMessage } from '@/lib/api-error'

/**
 * Multi-image upload with previews.
 *
 * Phase 1 uploads through the mocked `adminService.uploadImage`, which applies
 * the same rules the real route will (images only, 5MB cap) and returns a
 * `{ url, publicId }` pair. Phase 3 swaps the body for the Cloudinary call and
 * nothing here changes.
 */
export function ProductImageUploader({
  images,
  onChange,
  disabled,
}: {
  images: ProductImage[]
  onChange: (next: ProductImage[]) => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()
  const [uploading, setUploading] = useState(false)

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)

    const uploaded: ProductImage[] = []
    for (const file of Array.from(files)) {
      try {
        const result = await adminService.uploadImage(file)
        uploaded.push({ ...result, alt: file.name.replace(/\.[^.]+$/, '') })
      } catch (caught) {
        toast({
          title: `Could not upload ${file.name}`,
          description: errorMessage(caught),
          variant: 'error',
        })
      }
    }

    if (uploaded.length > 0) onChange([...images, ...uploaded])
    setUploading(false)
    // Let the same file be picked again after a removal.
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {images.map((image, index) => (
          <div key={image.publicId} className="group relative">
            <div className="bg-muted size-24 overflow-hidden rounded-lg border">
              <img src={image.url} alt={image.alt ?? ''} className="size-full object-cover" />
            </div>
            {index === 0 ? (
              <span className="bg-primary text-primary-foreground absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[10px] font-medium">
                Main
              </span>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              aria-label={`Remove image ${index + 1}`}
              disabled={disabled}
              className="absolute -top-2 -right-2 size-6 rounded-full shadow"
              onClick={() => onChange(images.filter((i) => i.publicId !== image.publicId))}
            >
              <X className="size-3" />
            </Button>
          </div>
        ))}

        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="text-muted-foreground hover:border-primary hover:text-primary focus-visible:ring-ring flex size-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <>
              <ImagePlus className="size-5" />
              Add image
            </>
          )}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(event) => void onFiles(event.target.files)}
      />

      <p className="text-muted-foreground text-xs">
        Images only, up to 5MB each. The first image is used on the product card.
        {import.meta.env?.DEV ? ' Phase 1 uploads are mocked and return a placeholder image.' : ''}
      </p>
    </div>
  )
}
