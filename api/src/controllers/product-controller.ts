import type { Request, Response } from 'express'
import { Types } from 'mongoose'
import type { ApiPaginated, ApiSuccess, Product, ProductListQuery } from '@store/shared'
import { validParams, validQuery } from '../middleware/validate'
import { ProductModel, toApiProduct } from '../models/product'
import { notFound } from '../utils/app-error'
import { paginated, skipFor } from '../utils/query'

/** Routes 11–13 in shared/API.md: the public catalogue. */

/** The storefront never sees an inactive product — it should look like it never existed. */
const ACTIVE_ONLY = { isActive: true }

type SortSpec = Record<string, 1 | -1>

function sortFor(sort: ProductListQuery['sort']): SortSpec {
  switch (sort) {
    case 'price_asc':
      return { price: 1 }
    case 'price_desc':
      return { price: -1 }
    case 'name_asc':
      return { name: 1 }
    case 'newest':
    default:
      return { createdAt: -1 }
  }
}

/**
 * Resolves `?ids=a,b,c`, which is how the cart turns the
 * `{ productId, quantity }` pairs it keeps in localStorage into names and
 * prices in one request.
 *
 * Ids that do not resolve are left out rather than erroring — that is how a
 * product that has been deleted or deactivated drops out of a stale cart.
 */
async function listByIds(ids: string, query: ProductListQuery, res: Response): Promise<void> {
  const wanted = ids
    .split(',')
    .map((id) => id.trim())
    .filter((id) => Types.ObjectId.isValid(id))

  const products = wanted.length
    ? await ProductModel.find({ ...ACTIVE_ONLY, _id: { $in: wanted } })
    : []

  // Returned in the order asked for, so the cart does not have to re-sort.
  const byId = new Map(products.map((product) => [product._id.toString(), product]))
  const data = wanted
    .map((id) => byId.get(id))
    .filter((product): product is (typeof products)[number] => product !== undefined)
    .map(toApiProduct)

  const body: ApiPaginated<Product> = paginated(data, query.page, query.pageSize, data.length)
  res.status(200).json(body)
}

/** GET /products */
export async function listProducts(req: Request, res: Response): Promise<void> {
  const query = validQuery<ProductListQuery>(req)

  if (query.ids !== undefined) {
    await listByIds(query.ids, query, res)
    return
  }

  const filter: Record<string, unknown> = { ...ACTIVE_ONLY }

  if (query.q) filter.$text = { $search: query.q }
  if (query.category) filter.category = query.category

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {
      ...(query.minPrice === undefined ? {} : { $gte: query.minPrice }),
      ...(query.maxPrice === undefined ? {} : { $lte: query.maxPrice }),
    }
  }

  const [products, total] = await Promise.all([
    ProductModel.find(filter)
      .sort(sortFor(query.sort))
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize),
    ProductModel.countDocuments(filter),
  ])

  const body: ApiPaginated<Product> = paginated(
    products.map(toApiProduct),
    query.page,
    query.pageSize,
    total,
  )
  res.status(200).json(body)
}

/** GET /products/:slug */
export async function getProductBySlug(req: Request, res: Response): Promise<void> {
  const { slug } = validParams<{ slug: string }>(req)

  const product = await ProductModel.findOne({ ...ACTIVE_ONLY, slug })
  if (!product) throw notFound('That product is not available.')

  const body: ApiSuccess<Product> = { data: toApiProduct(product) }
  res.status(200).json(body)
}

/** GET /categories — the distinct categories of active products, alphabetical. */
export async function listCategories(_req: Request, res: Response): Promise<void> {
  const categories: string[] = await ProductModel.distinct('category', ACTIVE_ONLY)

  const body: ApiSuccess<string[]> = {
    data: categories.sort((a, b) => a.localeCompare(b)),
  }
  res.status(200).json(body)
}
