import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { INDIAN_STATES, addressInputSchema, type AddressInput } from '@store/shared'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/FormField'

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
      <FormField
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
      </FormField>

      <FormField
        label="Phone"
        name="phone"
        error={errors.phone?.message}
        hint="10-digit mobile number"
      >
        <Input
          id="phone"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          aria-invalid={Boolean(errors.phone)}
          {...register('phone')}
        />
      </FormField>

      <FormField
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
      </FormField>

      <FormField
        label="Address line 2"
        name="line2"
        error={errors.line2?.message}
        optional
        className="sm:col-span-2"
      >
        <Input id="line2" autoComplete="address-line2" disabled={disabled} {...register('line2')} />
      </FormField>

      <FormField label="City" name="city" error={errors.city?.message}>
        <Input
          id="city"
          autoComplete="address-level2"
          disabled={disabled}
          aria-invalid={Boolean(errors.city)}
          {...register('city')}
        />
      </FormField>

      {/*
        A fixed list rather than a text box: the state decides the place of
        supply, and so whether an order is taxed as CGST+SGST or as IGST. A
        typo here is a tax error on the invoice, not a cosmetic one.
      */}
      <FormField label="State" name="state" error={errors.state?.message}>
        <select
          id="state"
          autoComplete="address-level1"
          disabled={disabled}
          aria-invalid={Boolean(errors.state)}
          className="border-input bg-background ring-offset-background focus-visible:ring-ring aria-invalid:border-destructive h-10 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          {...register('state')}
        >
          <option value="">Select a state</option>
          {INDIAN_STATES.map((state) => (
            <option key={state.code} value={state.name}>
              {state.name}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label="PIN code" name="pincode" error={errors.pincode?.message}>
        <Input
          id="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          disabled={disabled}
          aria-invalid={Boolean(errors.pincode)}
          {...register('pincode')}
        />
      </FormField>

      <FormField label="Country" name="country" error={errors.country?.message}>
        <Input id="country" autoComplete="country-name" disabled {...register('country')} />
      </FormField>

      <FormField
        label="Label"
        name="label"
        error={errors.label?.message}
        optional
        hint="e.g. Home, Workshop"
        className="sm:col-span-2"
      >
        <Input id="label" disabled={disabled} {...register('label')} />
      </FormField>
    </form>
  )
}
