import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { addressInputSchema, type AddressInput } from '@store/shared'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * Delivery address form, validated against the **shared** `addressInputSchema`
 * — the same schema the API will validate against in Phase 2, so the rules
 * cannot drift between client and server.
 */
/**
 * The form's *input* type, which is not the same as `AddressInput`.
 * `country` carries a Zod `.default('India')`, so it is optional going in and
 * guaranteed coming out — hence the separate input/output generics below.
 */
type AddressFormValues = z.input<typeof addressInputSchema>

export interface AddressFormProps {
  id: string
  defaultValues?: Partial<AddressInput>
  onSubmit: (values: AddressInput) => void
  disabled?: boolean
}

export function AddressForm({ id, defaultValues, onSubmit, disabled }: AddressFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressFormValues, unknown, AddressInput>({
    resolver: zodResolver(addressInputSchema),
    defaultValues: { country: 'India', ...defaultValues },
    mode: 'onTouched',
  })

  return (
    <form
      id={id}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field
        label="Full name"
        name="fullName"
        error={errors.fullName?.message}
        className="sm:col-span-1"
      >
        <Input
          id="fullName"
          autoComplete="name"
          disabled={disabled}
          aria-invalid={Boolean(errors.fullName)}
          {...register('fullName')}
        />
      </Field>

      <Field label="Phone" name="phone" error={errors.phone?.message} hint="10-digit mobile number">
        <Input
          id="phone"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          aria-invalid={Boolean(errors.phone)}
          {...register('phone')}
        />
      </Field>

      <Field
        label="Address line 1"
        name="line1"
        error={errors.line1?.message}
        className="sm:col-span-2"
      >
        <Input
          id="line1"
          autoComplete="address-line1"
          disabled={disabled}
          aria-invalid={Boolean(errors.line1)}
          {...register('line1')}
        />
      </Field>

      <Field
        label="Address line 2"
        name="line2"
        error={errors.line2?.message}
        optional
        className="sm:col-span-2"
      >
        <Input id="line2" autoComplete="address-line2" disabled={disabled} {...register('line2')} />
      </Field>

      <Field label="City" name="city" error={errors.city?.message}>
        <Input
          id="city"
          autoComplete="address-level2"
          disabled={disabled}
          aria-invalid={Boolean(errors.city)}
          {...register('city')}
        />
      </Field>

      <Field label="State" name="state" error={errors.state?.message}>
        <Input
          id="state"
          autoComplete="address-level1"
          disabled={disabled}
          aria-invalid={Boolean(errors.state)}
          {...register('state')}
        />
      </Field>

      <Field label="PIN code" name="pincode" error={errors.pincode?.message}>
        <Input
          id="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          disabled={disabled}
          aria-invalid={Boolean(errors.pincode)}
          {...register('pincode')}
        />
      </Field>

      <Field label="Country" name="country" error={errors.country?.message}>
        <Input id="country" autoComplete="country-name" disabled {...register('country')} />
      </Field>

      <Field
        label="Label"
        name="label"
        error={errors.label?.message}
        optional
        hint="e.g. Home, Workshop"
        className="sm:col-span-2"
      >
        <Input id="label" disabled={disabled} {...register('label')} />
      </Field>
    </form>
  )
}

function Field({
  label,
  name,
  error,
  hint,
  optional,
  className,
  children,
}: {
  label: string
  name: string
  error?: string | undefined
  hint?: string
  optional?: boolean
  className?: string
  children: React.ReactNode
}) {
  const errorId = `${name}-error`

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={name}>
        {label}
        {optional ? <span className="text-muted-foreground font-normal"> (optional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  )
}
