import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import {
  DEFAULT_GST_RATE,
  DEFAULT_HSN_CODE,
  GST_RATES,
  hsnCodeSchema,
  slugSchema,
  type CreateProductRequest,
  type GstRate,
  type Product,
  type ProductImage,
} from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { FormError, FormField } from '@/components/FormField'
import { ProductImageUploader } from './ProductImageUploader'
import { formatPrice } from '@/lib/format'

/**
 * Money is typed in **rupees**, which is also how it is stored, so nothing is
 * converted on submit. Prices are whole rupees, so a typed "499.75" is
 * rounded rather than rejected.
 *
 * The amount fields are kept as strings rather than `z.coerce.number()`: a
 * coerced schema's input type is `unknown`, which makes the form generics far
 * more trouble than parsing two fields by hand.
 */
const amountField = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || Number(value) > 0, `${label} must be a positive amount`)
    .refine((value) => value === '' || Number.isFinite(Number(value)), `${label} must be a number`)

const productFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is too short').max(140),
    slug: slugSchema,
    description: z.string().trim().min(1, 'Description is required').max(5000),
    priceRupees: amountField('Price').refine((v) => v !== '', 'Price is required'),
    compareAtPriceRupees: amountField('Compare-at price'),
    category: z.string().trim().min(1, 'Category is required').max(80),
    hsnCode: hsnCodeSchema,
    /** A select, so it arrives as a string and is narrowed back on submit. */
    gstRate: z.string().refine(
      (value) => (GST_RATES as readonly number[]).includes(Number(value)),
      'Choose a GST rate',
    ),
    inStock: z.boolean(),
    isActive: z.boolean(),
  })
  .refine(
    (values) =>
      values.compareAtPriceRupees === '' ||
      Number(values.compareAtPriceRupees) > Number(values.priceRupees),
    {
      message: 'Compare-at price should be higher than the price',
      path: ['compareAtPriceRupees'],
    },
  )

type ProductFormValues = z.infer<typeof productFormSchema>

/** `Lithium 18650 Cell (4-pack)` → `lithium-18650-cell-4-pack` */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * The admin types rupees and we store rupees, so these only cross the
 * string/number boundary of a text input. `Math.round` keeps a typed
 * "499.75" from reaching the API as a float it would reject.
 */
const rupees = (value: number | undefined) => (value === undefined ? '' : String(value))
const toRupees = (value: string) => Math.round(Number(value))

export function ProductForm({
  product,
  categories,
  onSubmit,
  submitLabel,
}: {
  /** Absent when creating. */
  product?: Product
  categories: string[]
  onSubmit: (body: CreateProductRequest) => Promise<void>
  submitLabel: string
}) {
  const [images, setImages] = useState<ProductImage[]>(product?.images ?? [])
  const [formError, setFormError] = useState<string | null>(null)
  // Only auto-fill the slug until the admin edits it, so an existing
  // product's URL is never silently changed by a title tweak.
  const [slugTouched, setSlugTouched] = useState(Boolean(product))

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? '',
      slug: product?.slug ?? '',
      description: product?.description ?? '',
      priceRupees: rupees(product?.price),
      compareAtPriceRupees: rupees(product?.compareAtPrice),
      category: product?.category ?? '',
      hsnCode: product?.hsnCode ?? DEFAULT_HSN_CODE,
      gstRate: String(product?.gstRate ?? DEFAULT_GST_RATE),
      inStock: product?.inStock ?? true,
      isActive: product?.isActive ?? true,
    },
    mode: 'onTouched',
  })

  // `useWatch` rather than `watch()`: the latter returns a fresh function the
  // React Compiler cannot memoize, which it flags as a stale-UI risk.
  const priceValue = useWatch({ control, name: 'priceRupees' })
  const gstRateValue = useWatch({ control, name: 'gstRate' })
  const inStock = useWatch({ control, name: 'inStock' })
  const isActive = useWatch({ control, name: 'isActive' })

  async function submit(values: ProductFormValues) {
    setFormError(null)
    try {
      await onSubmit({
        name: values.name,
        slug: values.slug,
        description: values.description,
        price: toRupees(values.priceRupees),
        ...(values.compareAtPriceRupees
          ? { compareAtPrice: toRupees(values.compareAtPriceRupees) }
          : {}),
        category: values.category,
        hsnCode: values.hsnCode,
        gstRate: Number(values.gstRate) as GstRate,
        images,
        inStock: values.inStock,
        isActive: values.isActive,
      })
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Could not save the product.')
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex max-w-2xl flex-col gap-6">
      <FormError>{formError}</FormError>

      <FormField label="Name" name="name" error={errors.name?.message}>
        <Input
          id="name"
          autoFocus={!product}
          {...register('name', {
            onChange: (event) => {
              if (!slugTouched) {
                setValue('slug', slugify(event.target.value), { shouldValidate: true })
              }
            },
          })}
        />
      </FormField>

      <FormField
        label="Slug"
        name="slug"
        error={errors.slug?.message}
        hint={
          product
            ? 'Changing this changes the product URL and breaks existing links.'
            : 'Generated from the name. Edit it if you need something different.'
        }
      >
        <Input id="slug" {...register('slug', { onChange: () => setSlugTouched(true) })} />
      </FormField>

      <FormField label="Description" name="description" error={errors.description?.message}>
        <Textarea id="description" rows={6} {...register('description')} />
      </FormField>

      <FormField
        label="Category"
        name="category"
        error={errors.category?.message}
        hint="Pick an existing one or type a new category."
      >
        <>
          <Input id="category" list="product-categories" {...register('category')} />
          <datalist id="product-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </>
      </FormField>

      <Separator />

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField
          label="Price (₹)"
          name="priceRupees"
          error={errors.priceRupees?.message}
          hint={
            priceValue && Number(priceValue) > 0
              ? `Saved as ${formatPrice(toRupees(priceValue))}`
              : 'Whole rupees, e.g. 499.'
          }
        >
          <Input id="priceRupees" inputMode="decimal" {...register('priceRupees')} />
        </FormField>

        <FormField
          label="Compare-at price (₹)"
          name="compareAtPriceRupees"
          optional
          error={errors.compareAtPriceRupees?.message}
          hint="Shown struck through, to signal a discount."
        >
          <Input
            id="compareAtPriceRupees"
            inputMode="decimal"
            {...register('compareAtPriceRupees')}
          />
        </FormField>
      </div>

      {/*
        Prices are net of GST, which is the single most consequential thing on
        this form: tax is added on top at checkout, so a price typed as if it
        were the shelf price undercharges by the rate below.
      */}
      <p className="text-muted-foreground -mt-2 text-xs">
        Prices exclude GST.{' '}
        {priceValue && Number(priceValue) > 0 && gstRateValue
          ? `A customer pays ${formatPrice(
              Math.round(toRupees(priceValue) * (1 + Number(gstRateValue) / 100)),
            )} for one.`
          : 'GST is added on top at checkout.'}
      </p>

      <Separator />

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField
          label="HSN code"
          name="hsnCode"
          error={errors.hsnCode?.message}
          hint="Printed on every tax invoice. 4, 6 or 8 digits."
        >
          <Input id="hsnCode" inputMode="numeric" {...register('hsnCode')} />
        </FormField>

        <FormField
          label="GST rate"
          name="gstRate"
          error={errors.gstRate?.message}
          hint="Lithium cells and packs are 18%."
        >
          <select
            id="gstRate"
            className="border-input bg-background ring-offset-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            {...register('gstRate')}
          >
            {GST_RATES.map((rate) => (
              <option key={rate} value={rate}>
                {rate}%
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <Separator />

      <fieldset>
        <legend className="text-sm font-medium">Images</legend>
        <div className="mt-3">
          <ProductImageUploader images={images} onChange={setImages} disabled={isSubmitting} />
        </div>
      </fieldset>

      <Separator />

      <div className="flex flex-col gap-4">
        <ToggleRow
          id="inStock"
          label="In stock"
          description="Out-of-stock products stay listed but cannot be ordered."
          checked={inStock}
          onChange={(value) => setValue('inStock', value, { shouldDirty: true })}
        />
        <ToggleRow
          id="isActive"
          label="Active"
          description="Inactive products are hidden from the storefront entirely."
          checked={isActive}
          onChange={(value) => setValue('isActive', value, { shouldDirty: true })}
        />
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
