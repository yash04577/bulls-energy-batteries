import { useState } from 'react'
import type { ProductImage } from '@store/shared'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Main image with thumbnails. Thumbnails are real buttons so the gallery is
 * keyboard-navigable, and the main image keeps a fixed aspect ratio so
 * swapping pictures never shifts the layout.
 */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [active, setActive] = useState(0)
  const current = images[active] ?? images[0]

  if (!current) {
    return (
      <div className="bg-muted text-muted-foreground flex aspect-square items-center justify-center rounded-2xl">
        <ImageOff className="size-10" />
        <span className="sr-only">No image available</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-muted aspect-square overflow-hidden rounded-2xl">
        <img
          key={current.url}
          src={current.url}
          alt={current.alt ?? name}
          width={800}
          height={800}
          loading="eager"
          className="size-full object-cover"
        />
      </div>

      {images.length > 1 ? (
        <ul className="flex gap-3" aria-label={`${name} images`}>
          {images.map((image, index) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-current={index === active}
                aria-label={`Show image ${index + 1} of ${images.length}`}
                className={cn(
                  'focus-visible:ring-ring block size-18 overflow-hidden rounded-lg border-2 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
                  index === active ? 'border-primary' : 'border-transparent hover:border-border',
                )}
              >
                <img
                  src={image.url}
                  alt=""
                  width={160}
                  height={160}
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
