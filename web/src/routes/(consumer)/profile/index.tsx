import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, LogOut, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import {
  changePasswordRequestSchema,
  passwordSchema,
  updateProfileRequestSchema,
  type Address,
  type AddressInput,
  type ChangePasswordRequest,
  type UpdateProfileRequest,
} from '@store/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AddressForm } from '@/components/AddressForm'
import { FormError, FormField, FormSuccess } from '@/components/FormField'
import { RequireAuth } from '@/components/RequireAuth'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { authService } from '@/services'
import { errorMessage } from '@/lib/api-error'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/(consumer)/profile/')({
  head: () => ({
    meta: [
      ...seo({ title: 'Profile', description: 'Manage your account details and addresses.' }),
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  ),
})

function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  function onLogout() {
    logout()
    void navigate({ to: '/' })
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Profile</h1>
          <p className="text-muted-foreground mt-1 text-sm">{user.email}</p>
        </div>
        <Button variant="outline" onClick={onLogout}>
          <LogOut className="size-4" />
          Sign out
        </Button>
      </header>

      <div className="mt-10 flex flex-col gap-10">
        <DetailsSection />
        <Separator />
        <AddressesSection />
        <Separator />
        <PasswordSection />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Name and phone                                                      */
/* ------------------------------------------------------------------ */

function DetailsSection() {
  const { user, setUser } = useAuth()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    reset,
    // `phone` is preprocessed (a blank field means "not given"), so the
    // form's input and output types differ — hence the three generics.
  } = useForm<z.input<typeof updateProfileRequestSchema>, unknown, UpdateProfileRequest>({
    resolver: zodResolver(updateProfileRequestSchema),
    defaultValues: { name: user?.name ?? '', ...(user?.phone ? { phone: user.phone } : {}) },
    mode: 'onTouched',
  })

  async function onSubmit(values: UpdateProfileRequest) {
    setFormError(null)
    try {
      const updated = await authService.updateProfile(values)
      setUser(updated)
      reset({ name: updated.name, ...(updated.phone ? { phone: updated.phone } : {}) })
      toast({ title: 'Profile updated', variant: 'success' })
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  return (
    <section aria-labelledby="details-heading">
      <h2 id="details-heading" className="text-lg font-medium">
        Your details
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Your email address cannot be changed here — contact support if you need it updated.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 flex flex-col gap-4">
        <FormError>{formError}</FormError>

        <FormField label="Name" name="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" {...register('name')} />
        </FormField>

        <FormField
          label="Phone"
          name="phone"
          optional
          error={errors.phone?.message}
          hint="10-digit Indian mobile number"
        >
          <Input
            id="phone"
            inputMode="numeric"
            autoComplete="tel-national"
            {...register('phone')}
          />
        </FormField>

        <div>
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
            Save changes
          </Button>
        </div>
      </form>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Saved addresses                                                     */
/* ------------------------------------------------------------------ */

function AddressesSection() {
  const { user, setUser } = useAuth()
  const { toast } = useToast()

  const [editing, setEditing] = useState<Address | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)
  const [busy, setBusy] = useState(false)

  const addresses = user?.addresses ?? []

  async function save(values: AddressInput) {
    setBusy(true)
    try {
      const updated =
        editing === 'new'
          ? await authService.createAddress({ ...values, isDefault: addresses.length === 0 })
          : await authService.updateAddress(editing!.id, values)
      setUser(updated)
      setEditing(null)
      toast({ title: editing === 'new' ? 'Address added' : 'Address updated', variant: 'success' })
    } catch (caught) {
      toast({
        title: 'Could not save address',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      const updated = await authService.deleteAddress(deleting.id)
      setUser(updated)
      toast({ title: 'Address removed', variant: 'success' })
    } catch (caught) {
      toast({
        title: 'Could not remove address',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
      setDeleting(null)
    }
  }

  async function makeDefault(address: Address) {
    setBusy(true)
    try {
      setUser(await authService.updateAddress(address.id, { isDefault: true }))
      toast({ title: 'Default address updated', variant: 'success' })
    } catch (caught) {
      toast({ title: 'Could not update', description: errorMessage(caught), variant: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="addresses-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="addresses-heading" className="text-lg font-medium">
            Saved addresses
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Used to prefill checkout. Changing one here never alters a past order.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
          <Plus className="size-4" />
          Add address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center">
          <MapPin className="text-muted-foreground size-6" />
          <p className="mt-3 text-sm font-medium">No saved addresses</p>
          <p className="text-muted-foreground mt-1 text-sm">
            Add one now, or save it while checking out.
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {addresses.map((address) => (
            <li key={address.id} className="flex flex-wrap items-start gap-4 rounded-xl border p-4">
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {address.fullName}
                  {address.label ? (
                    <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-xs font-normal">
                      {address.label}
                    </span>
                  ) : null}
                  {address.isDefault ? (
                    <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-xs font-medium">
                      Default
                    </span>
                  ) : null}
                </p>
                <p className="text-muted-foreground mt-1">
                  {[address.line1, address.line2, address.city, address.state, address.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <p className="text-muted-foreground mt-0.5">{address.phone}</p>
              </div>

              <div className="flex items-center gap-1">
                {!address.isDefault ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void makeDefault(address)}
                  >
                    Make default
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit address for ${address.fullName}`}
                  onClick={() => setEditing(address)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete address for ${address.fullName}`}
                  onClick={() => setDeleting(address)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add address' : 'Edit address'}</DialogTitle>
            <DialogDescription>
              Used to prefill checkout. Past orders keep their own copy.
            </DialogDescription>
          </DialogHeader>

          {editing ? (
            <AddressForm
              id="profile-address"
              onSubmit={save}
              disabled={busy}
              {...(editing !== 'new' ? { defaultValues: editing } : {})}
            />
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="profile-address" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Save address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this address?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `${deleting.fullName}, ${deleting.line1}, ${deleting.city}. Orders already placed to it are unaffected.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()} disabled={busy}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Change password                                                     */
/* ------------------------------------------------------------------ */

/** Adds a confirmation field on top of the API's `{ currentPassword, newPassword }`. */
const changePasswordFormSchema = changePasswordRequestSchema
  .extend({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>

function PasswordSection() {
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    mode: 'onTouched',
  })

  async function onSubmit(values: ChangePasswordFormValues) {
    setFormError(null)
    setSuccess(null)
    try {
      const body: ChangePasswordRequest = {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }
      const result = await authService.changePassword(body)
      setSuccess(result.message)
      reset()
    } catch (caught) {
      setFormError(errorMessage(caught))
    }
  }

  return (
    <section aria-labelledby="password-heading">
      <h2 id="password-heading" className="text-lg font-medium">
        Change password
      </h2>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 flex flex-col gap-4">
        <FormError>{formError}</FormError>
        <FormSuccess>{success}</FormSuccess>

        <FormField
          label="Current password"
          name="currentPassword"
          error={errors.currentPassword?.message}
        >
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
          />
        </FormField>

        <FormField
          label="New password"
          name="newPassword"
          error={errors.newPassword?.message}
          hint="At least 8 characters"
        >
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
          />
        </FormField>

        <FormField
          label="Confirm new password"
          name="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
        </FormField>

        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
            Update password
          </Button>
        </div>

        <p className="text-muted-foreground text-xs">
          Phase 1 mock: the current password <code>wrongpassword</code> is rejected.
        </p>
      </form>
    </section>
  )
}
