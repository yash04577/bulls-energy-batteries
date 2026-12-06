import { Schema, model, type Model, type Types } from 'mongoose'
import {
  DEFAULT_GST_RATE,
  DEFAULT_HSN_CODE,
  GST_RATES,
  asGstRate,
  type Product,
  type ProductImage,
} from '@store/shared'
import { rupeesField } from './common'

export interface ProductImageDoc {
  url: string
  publicId: string
  alt?: string
}

export interface ProductDoc {
  _id: Types.ObjectId
  name: string
  slug: string
  description: string
  /** Whole rupees, excluding GST. */
  price: number
  compareAtPrice?: number
  /** Tariff heading printed on the invoice. */
  hsnCode: string
  /** GST slab, as a whole percentage. */
  gstRate: number
  category: string
  images: ProductImageDoc[]
  /** Availability is a flag the admin toggles; there are no stock counts. */
  inStock: boolean
  /** Hidden from the storefront entirely when false, but still visible in admin. */
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const productImageSubSchema = new Schema<ProductImageDoc>(
  {
    url: { type: String, required: true },
    /** Cloudinary public id, needed to delete the image later. */
    publicId: { type: String, required: true },
    alt: { type: String, maxlength: 200 },
  },
  { _id: false },
)

const productSchema = new Schema<ProductDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    price: rupeesField,
    compareAtPrice: { ...rupeesField, required: false },
    /**
     * Defaulted rather than required, so the thousands of words of admin form
     * validation are not the only thing standing between a new product and a
     * malformed invoice. 8507 60 00 at 18% is right for lithium cells and
     * packs, which is nearly everything sold here.
     */
    hsnCode: { type: String, required: true, trim: true, default: DEFAULT_HSN_CODE },
    gstRate: {
      type: Number,
      required: true,
      default: DEFAULT_GST_RATE,
      enum: [...GST_RATES],
    },
    category: { type: String, required: true, trim: true, index: true, maxlength: 80 },
    images: { type: [productImageSubSchema], default: [] },
    inStock: { type: Boolean, required: true, default: true },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
)

/**
 * Kept for CLAUDE.md section 8 ("text index on name/description"); the
 * public listing no longer queries through it — see the comment in
 * `product-controller.ts` for why — but nothing else uses `$text` either,
 * so this is otherwise dead until something does.
 */
productSchema.index(
  { name: 'text', description: 'text' },
  { weights: { name: 10, description: 1 }, name: 'product_text' },
)

/** The storefront's default listing: active products, newest first. */
productSchema.index({ isActive: 1, createdAt: -1 })

export const ProductModel: Model<ProductDoc> = model<ProductDoc>('Product', productSchema)

function toApiImage(doc: ProductImageDoc): ProductImage {
  return {
    url: doc.url,
    publicId: doc.publicId,
    ...(doc.alt ? { alt: doc.alt } : {}),
  }
}

export function toApiProduct(doc: ProductDoc): Product {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    price: doc.price,
    ...(doc.compareAtPrice === undefined || doc.compareAtPrice === null
      ? {}
      : { compareAtPrice: doc.compareAtPrice }),
    // Defaulted on read as well as on write: documents created before these
    // fields existed have neither, and an invoice with a blank HSN is worse
    // than one carrying the default.
    hsnCode: doc.hsnCode ?? DEFAULT_HSN_CODE,
    gstRate: asGstRate(doc.gstRate),
    category: doc.category,
    images: (doc.images ?? []).map(toApiImage),
    inStock: doc.inStock,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
  }
}
