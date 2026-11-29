import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Search, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { TableSkeleton } from '@/components/Skeletons'
import { Pagination } from '@/components/Pagination'
import { adminService } from '@/services'
import { formatDate } from '@/lib/format'
import { SITE_NAME } from '@/lib/seo'

const PAGE_SIZE = 20

interface UserSearch {
  q?: string
  page?: number
}

export const Route = createFileRoute('/admin/users/')({
  head: () => ({ meta: [{ title: `Users — Admin — ${SITE_NAME}` }] }),
  validateSearch: (search: Record<string, unknown>): UserSearch => {
    const out: UserSearch = {}
    const q = search.q === undefined || search.q === null ? '' : String(search.q).trim()
    if (q) out.q = q
    const page = Number(search.page)
    if (Number.isInteger(page) && page > 1) out.page = page
    return out
  },
  component: AdminUsersPage,
})

function AdminUsersPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const page = search.page ?? 1

  const users = useQuery({
    queryKey: ['admin', 'users', search.q ?? '', page],
    queryFn: () =>
      adminService.listUsers({ ...(search.q ? { q: search.q } : {}), page, pageSize: PAGE_SIZE }),
  })

  return (
    <div>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
        <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
          {users.isPending
            ? 'Loading…'
            : users.isError
              ? ' '
              : `${users.data.total} ${users.data.total === 1 ? 'user' : 'users'} · read-only`}
        </p>
      </header>

      <form
        role="search"
        className="mt-6 max-w-sm"
        onSubmit={(event) => {
          event.preventDefault()
          const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          void navigate({ search: value ? { q: value } : {}, replace: true })
        }}
      >
        <label htmlFor="admin-user-search" className="sr-only">
          Search users
        </label>
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            id="admin-user-search"
            name="q"
            type="search"
            placeholder="Search by name or email"
            defaultValue={search.q ?? ''}
            className="pl-9"
          />
        </div>
      </form>

      <div className="mt-6">
        {users.isPending ? (
          <TableSkeleton rows={8} columns={4} />
        ) : users.isError ? (
          <ErrorState error={users.error} onRetry={() => void users.refetch()} />
        ) : users.data.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users match that search"
            action={
              <Button
                variant="outline"
                onClick={() => void navigate({ search: {}, replace: true })}
              >
                Clear search
              </Button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-56">User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="hidden md:table-cell">Phone</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="hidden sm:table-cell">Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.data.data.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <p className="font-medium">{user.name}</p>
                        <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden md:table-cell">
                        {user.phone ?? '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{user.orderCount}</TableCell>
                      <TableCell className="text-muted-foreground hidden sm:table-cell">
                        {formatDate(user.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Pagination
              className="mt-8"
              page={users.data.page}
              pageSize={users.data.pageSize}
              total={users.data.total}
              onPageChange={(next) =>
                void navigate({
                  search: (prev) => ({ ...prev, page: next > 1 ? next : undefined }),
                  replace: true,
                })
              }
            />
          </>
        )}
      </div>
    </div>
  )
}
