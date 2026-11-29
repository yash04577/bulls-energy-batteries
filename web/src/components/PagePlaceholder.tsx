import { Construction } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

/**
 * Temporary stand-in for a page that a later Phase 1 task builds.
 *
 * These exist now so the shell is navigable and every `<Link to="…">` in the
 * header, footer and sidebar type-checks against a real route. Each one is
 * replaced wholesale by the task named in `task`.
 */
export function PagePlaceholder({
  title,
  task,
  description,
}: {
  title: string
  task: string
  description?: string
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
      <div className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-full">
        <Construction className="size-6" />
      </div>
      <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
      {description ? (
        <p className="text-muted-foreground mt-2 max-w-md text-sm">{description}</p>
      ) : null}
      <Badge variant="secondary" className="mt-4">
        Built in {task}
      </Badge>
    </div>
  )
}
