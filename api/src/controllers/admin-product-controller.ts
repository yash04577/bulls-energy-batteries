import type { Request, Response } from 'express'
import type {
  ApiPaginated,
  ApiSuccess,
  CreateProductRequest,
  MessageResponse,
  Product,
  ProductListQuery,
  UpdateProductRequest,
  UploadImageResponse,
} from '@store/shared'
import { validBody, validParams, validQuery } from '../middleware/validate'
import { ProductModel, toApiProduct } from '../models/product'
import { deleteImage, deleteRemovedImages, uploadImage } from '../services/cloudinary'
import { AppError, badRequest, notFound } from '../utils/app-error'
import {
  containsRegex,
  paginated,
  priceRangeFilter,
  productSortSpec,
  skipFor,
  slugify,
} from '../utils/query'

/** Routes 20–24: admin product management. */

const slugTaken = () => new AppError(409, 'SLUG_TAKEN', 'Another product already uses this slug.')

/**
 * GET /admin/products
 *
 * Unlike the public list this includes inactive products, and `q` is a plain
 * substring match across name, slug and category rather than the text index —
 * an admin looking for a product knows what it is called and expects
 * "18650" to match mid-word, which a text index would not do.
 *
 * `sort`, `minPrice` and `maxPrice` behave as they do on route 11. `ids` is
 * the one part of `ProductListQuery` this ignores: resolving a cart is a
 * storefront concern.
 */
export async function listProducts(req: Request, res: Response): Promise<void> {
  const query = validQuery<ProductListQuery>(req)

  const filter: Record<string, unknown> = {}

  if (query.q) {
    const pattern = containsRegex(query.q)
    filter.$or = [{ name: pattern }, { slug: pattern }, { category: pattern }]
  }
  if (query.category) filter.category = query.category

  Object.assign(filter, priceRangeFilter(query))

  const [products, total] = await Promise.all([
    ProductModel.find(filter)
      .sort(productSortSpec(query.sort))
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

/** GET /admin/products/:id — returns inactive products too, which route 12 will not. */
export async function getProduct(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)

  const product = await ProductModel.findById(id)
  if (!product) throw notFound('That product does not exist.')

  const body: ApiSuccess<Product> = { data: toApiProduct(product) }
  res.status(200).json(body)
}

/**
 * Picks the slug for a product.
 *
 * An explicitly chosen slug that is taken is an error the admin should see —
 * they typed it. A slug derived from the name is the server's own doing, so it
 * is made unique with a numeric suffix instead of failing the save.
 */
async function resolveSlug(options: {
  requested?: string
  name: string
  excludeId?: string
}): Promise<string> {
  const exclude = options.excludeId ? { _id: { $ne: options.excludeId } } : {}

  if (options.requested) {
    if (await ProductModel.exists({ slug: options.requested, ...exclude })) throw slugTaken()
    return options.requested
  }

  const base = slugify(options.name)
  if (!base) throw badRequest('That name cannot be turned into a URL. Please set a slug.')

  let candidate = base
  for (let suffix = 2; await ProductModel.exists({ slug: candidate, ...exclude }); suffix += 1) {
    candidate = `${base}-${suffix}`
  }
  return candidate
}

/** POST /admin/products */
export async function createProduct(req: Request, res: Response): Promise<void> {
  const body = validBody<CreateProductRequest>(req)

  const slug = await resolveSlug({ requested: body.slug, name: body.name })

  try {
    const product = await ProductModel.create({ ...body, slug })

    const response: ApiSuccess<Product> = { data: toApiProduct(product) }
    res.status(201).json(response)
  } catch (err) {
    // Two admins saving the same slug at once: the unique index decides.
    if ((err as { code?: number }).code === 11000) throw slugTaken()
    throw err
  }
}

/** PUT /admin/products/:id */
export async function updateProduct(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)
  const body = validBody<UpdateProductRequest>(req)

  const product = await ProductModel.findById(id)
  if (!product) throw notFound('That product does not exist.')

  const imagesBefore = product.images.map((image) => ({ publicId: image.publicId }))

  if (body.slug !== undefined || body.name !== undefined) {
    product.slug = await resolveSlug({
      requested: body.slug,
      name: body.name ?? product.name,
      excludeId: id,
    })
  }

  if (body.name !== undefined) product.name = body.name
  if (body.description !== undefined) product.description = body.description
  if (body.price !== undefined) product.price = body.price
  if (body.compareAtPrice !== undefined) product.compareAtPrice = body.compareAtPrice
  if (body.category !== undefined) product.category = body.category
  if (body.images !== undefined) product.images = body.images
  if (body.inStock !== undefined) product.inStock = body.inStock
  if (body.isActive !== undefined) product.isActive = body.isActive

  try {
    await product.save()
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw slugTaken()
    throw err
  }

  // Only after the save succeeds, so a failed edit never destroys an image
  // the product still points at.
  if (body.images !== undefined) {
    await deleteRemovedImages(imagesBefore, body.images)
  }

  const response: ApiSuccess<Product> = { data: toApiProduct(product) }
  res.status(200).json(response)
}

/** DELETE /admin/products/:id */
export async function deleteProduct(req: Request, res: Response): Promise<void> {
  const { id } = validParams<{ id: string }>(req)

  const product = await ProductModel.findByIdAndDelete(id)
  if (!product) throw notFound('That product does not exist.')

  // Past orders keep their own snapshots, so removing the images here cannot
  // affect order history.
  await Promise.all(product.images.map((image) => deleteImage(image.publicId)))

  const response: ApiSuccess<MessageResponse> = { data: { message: 'Product deleted.' } }
  res.status(200).json(response)
}

/** POST /admin/uploads */
export async function uploadProductImage(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw badRequest('No file was uploaded. Attach an image in the "file" field.')
  }

  const uploaded = await uploadImage(req.file.buffer)

  const response: ApiSuccess<UploadImageResponse> = { data: uploaded }
  res.status(201).json(response)
}
