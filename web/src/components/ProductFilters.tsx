import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface FilterValues {
  category?: string | undefined
  /** Both bounds are in rupees, matching the API query and the rest of the app. */
  minPrice?: number | undefined
  maxPrice?: number | undefined
}

interface ProductFiltersProps {
  categories: string[]
  categoriesLoading: boolean
  value: FilterValues
  onChange: (next: FilterValues) => void
  /** Called after any change, so the mobile sheet can close itself. */
  onApplied?: () => void
}

/**
 * Inputs and state are both in rupees now, so these only move between a text
 * field and a number — no unit conversion left to get wrong.
 */
function toRupeeInput(amount: number | undefined): string {
  return amount === undefined ? '' : String(amount)
}

function toRupees(input: string): number | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) return undefined
  // Prices are whole rupees, so a typed "499.75" rounds rather than being
  // stored as a float.
  return Math.round(value)
}

export function ProductFilters({
  categories,
  categoriesLoading,
  value,
  onChange,
  onApplied,
}: ProductFiltersProps) {
  function selectCategory(category: string | undefined) {
    onChange({ ...value, category })
    onApplied?.()
  }

  function applyPrice(min: number | undefined, max: number | undefined) {
    // Swap if they were entered the wrong way round, rather than showing nothing.
    const [low, high] =
      min !== undefined && max !== undefined && min > max ? [max, min] : [min, max]
    onChange({ ...value, minPrice: low, maxPrice: high })
    onApplied?.()
  }

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="text-sm font-medium">Category</legend>
        <div className="mt-3 flex flex-col gap-1">
          {categoriesLoading ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)
          ) : (
            <>
              <CategoryButton
                label="All categories"
                selected={!value.category}
                onClick={() => selectCategory(undefined)}
              />
              {categories.map((category) => (
                <CategoryButton
                  key={category}
                  label={category}
                  selected={value.category === category}
                  onClick={() => selectCategory(category)}
                />
              ))}
            </>
          )}
        </div>
      </fieldset>

      <Separator />

      {/*
        Keyed on the URL values so that changing the price from elsewhere
        (back button, a removed chip, Clear all) remounts the inputs with
        fresh defaults. That replaces syncing prop -> state in an effect.
      */}
      <PriceFilter
        key={`${value.minPrice ?? ''}-${value.maxPrice ?? ''}`}
        min={value.minPrice}
        max={value.maxPrice}
        onApply={applyPrice}
      />
    </div>
  )
}

/**
 * Uncontrolled on purpose: the inputs hold their own value until submitted, so
 * the URL does not change on every keystroke, and there is no state to keep in
 * sync with props.
 */
function PriceFilter({
  min,
  max,
  onApply,
}: {
  min: number | undefined
  max: number | undefined
  onApply: (min: number | undefined, max: number | undefined) => void
}) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onApply(
      toRupees(String(form.get('minPrice') ?? '')),
      toRupees(String(form.get('maxPrice') ?? '')),
    )
  }

  return (
    <form onSubmit={onSubmit}>
      <fieldset>
        <legend className="text-sm font-medium">Price</legend>
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <Label htmlFor="min-price" className="text-muted-foreground text-xs">
              Min (₹)
            </Label>
            <Input
              id="min-price"
              name="minPrice"
              inputMode="numeric"
              placeholder="0"
              defaultValue={toRupeeInput(min)}
              className="mt-1"
            />
          </div>
          <div className="flex-1">
            <Label htmlFor="max-price" className="text-muted-foreground text-xs">
              Max (₹)
            </Label>
            <Input
              id="max-price"
              name="maxPrice"
              inputMode="numeric"
              placeholder="Any"
              defaultValue={toRupeeInput(max)}
              className="mt-1"
            />
          </div>
        </div>
        <Button type="submit" variant="outline" size="sm" className="mt-3 w-full">
          Apply price
        </Button>
      </fieldset>
    </form>
  )
}

function CategoryButton({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'focus-visible:ring-ring rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
        selected
          ? 'bg-primary/10 text-primary font-medium'
          : 'text-muted-foreground hover:bg-muted/60',
      )}
    >
      {label}
    </button>
  )
}

/** Removable chips summarising what is currently filtered. */
export function ActiveFilterChips({
  q,
  value,
  onChange,
  onClearQuery,
  onClearAll,
}: {
  q?: string | undefined
  value: FilterValues
  onChange: (next: FilterValues) => void
  onClearQuery: () => void
  onClearAll: () => void
}) {
  const chips: { key: string; label: string; clear: () => void }[] = []

  if (q) chips.push({ key: 'q', label: `“${q}”`, clear: onClearQuery })
  if (value.category) {
    chips.push({
      key: 'category',
      label: value.category,
      clear: () => onChange({ ...value, category: undefined }),
    })
  }
  if (value.minPrice !== undefined) {
    chips.push({
      key: 'min',
      label: `Over ${formatPrice(value.minPrice)}`,
      clear: () => onChange({ ...value, minPrice: undefined }),
    })
  }
  if (value.maxPrice !== undefined) {
    chips.push({
      key: 'max',
      label: `Under ${formatPrice(value.maxPrice)}`,
      clear: () => onChange({ ...value, maxPrice: undefined }),
    })
  }

  if (chips.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.clear}
          className="bg-muted hover:bg-muted/70 focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          {chip.label}
          <X className="size-3" />
          <span className="sr-only">Remove filter</span>
        </button>
      ))}
      <Button variant="ghost" size="sm" onClick={onClearAll} className="h-7 text-xs">
        Clear all
      </Button>
    </div>
  )
}
