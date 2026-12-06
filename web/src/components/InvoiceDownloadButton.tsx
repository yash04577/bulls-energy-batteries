import { useRef, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import type { Order } from '@store/shared'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/api-error'
import { downloadBlob } from '@/lib/download'
import { adminService, orderService } from '@/services'

/**
 * Downloads an order's GST tax invoice.
 *
 * The PDF is built by the API, not here: an invoice is a record of what was
 * charged, so its number, tax split and totals have to come from the database
 * rather than from whatever this browser happens to believe.
 *
 * Because the API wants a bearer token, this cannot be a plain download link —
 * the file is fetched and handed to the browser as a blob instead.
 */
export function InvoiceDownloadButton({
  order,
  variant = 'outline',
  asAdmin = false,
}: {
  order: Order
  variant?: 'outline' | 'ghost' | 'secondary'
  /** Fetch through the admin route, which is not scoped to one customer. */
  asAdmin?: boolean
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  // No invoice is issued until the order is paid for, so there is nothing to
  // offer and a disabled button would only raise a question it cannot answer.
  if (!order.invoiceNumber) return null

  async function download() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)

    try {
      const blob = asAdmin
        ? await adminService.downloadOrderInvoice(order.id)
        : await orderService.downloadInvoice(order.id)

      // Slashes in `BE/26-27/0001` would read as a path, so they go.
      downloadBlob(blob, `${order.invoiceNumber!.replace(/[^\w-]+/g, '-')}.pdf`)
    } catch (error) {
      toast({
        title: 'Could not download the invoice',
        description: errorMessage(error),
        variant: 'error',
      })
    } finally {
      setBusy(false)
      inFlight.current = false
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      onClick={() => void download()}
      disabled={busy}
    >
      {busy ? (
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
      ) : (
        <Download className="mr-2 size-4" aria-hidden />
      )}
      {busy ? 'Preparing…' : 'Download invoice'}
      <span className="sr-only"> (PDF, {order.invoiceNumber})</span>
    </Button>
  )
}
