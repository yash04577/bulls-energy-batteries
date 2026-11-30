import type { Request, Response } from 'express'
import type { AdminUser, AdminUserListQuery, ApiPaginated } from '@store/shared'
import { validQuery } from '../middleware/validate'
import { OrderModel } from '../models/order'
import { UserModel, toApiUser } from '../models/user'
import { containsRegex, paginated, skipFor } from '../utils/query'

/** Route 25: the admin user listing — a `User` plus how many orders they have placed. */
export async function listUsers(req: Request, res: Response): Promise<void> {
  const query = validQuery<AdminUserListQuery>(req)

  const filter: Record<string, unknown> = {}

  if (query.q) {
    const pattern = containsRegex(query.q)
    filter.$or = [{ name: pattern }, { email: pattern }]
  }
  if (query.role) filter.role = query.role

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize),
    UserModel.countDocuments(filter),
  ])

  /**
   * One grouped count for the page, rather than a count per row. A `$lookup`
   * across the whole users collection would do the same work for users this
   * page is not showing.
   */
  const counts = await OrderModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { user: { $in: users.map((user) => user._id) } } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
  ])

  const countById = new Map(counts.map((row) => [String(row._id), row.count]))

  const data: AdminUser[] = users.map((user) => ({
    ...toApiUser(user),
    orderCount: countById.get(user._id.toString()) ?? 0,
  }))

  const body: ApiPaginated<AdminUser> = paginated(data, query.page, query.pageSize, total)
  res.status(200).json(body)
}
