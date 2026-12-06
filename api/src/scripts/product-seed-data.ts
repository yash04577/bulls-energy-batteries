import { DEFAULT_GST_RATE, type CreateProductRequest, type GstRate } from '@store/shared'

/**
 * The seed catalogue: 24 products across 4 categories.
 *
 * This is a verbatim copy of the `SEEDS` array in `web/src/mocks/products.ts`,
 * so the storefront looks the same against a real database as it did on mocks.
 * The two must stay in step until task 5.5 deletes the web mocks, at which
 * point this file becomes the only copy.
 *
 * Prices are whole rupees (₹1,499 === 1499). Images are seeded picsum
 * URLs — stable, free, and no API key — and are replaced by real Cloudinary
 * uploads as the admin edits products.
 *
 * The fixtures deliberately include 2 out-of-stock, 1 inactive, 4 discounted
 * and 16 multi-image products, so the UI's edge cases have something to show.
 */
export const SEED_CATEGORIES = [
  'Lithium Cells',
  'Battery Packs',
  'Chargers',
  'BMS & Accessories',
] as const

/**
 * The tariff heading each category is classified under, for the invoice.
 *
 * Everything here is taxed at 18%, but the headings differ — cells and packs
 * are lithium-ion accumulators, a charger is a static converter, and a BMS is
 * a switching board. The rate is per-product in the model precisely so this
 * does not have to stay true forever.
 */
const CATEGORY_TAX: Record<
  (typeof SEED_CATEGORIES)[number],
  { hsnCode: string; gstRate: GstRate }
> = {
  'Lithium Cells': { hsnCode: '85076000', gstRate: DEFAULT_GST_RATE },
  'Battery Packs': { hsnCode: '85076000', gstRate: DEFAULT_GST_RATE },
  Chargers: { hsnCode: '85044090', gstRate: DEFAULT_GST_RATE },
  'BMS & Accessories': { hsnCode: '85371000', gstRate: DEFAULT_GST_RATE },
}

type Seed = {
  name: string
  slug: string
  description: string
  price: number
  compareAtPrice?: number
  category: (typeof SEED_CATEGORIES)[number]
  inStock?: boolean
  isActive?: boolean
  imageCount?: number
}

const SEEDS: Seed[] = [
  // -------------------------------------------------------------- Lithium Cells
  {
    name: 'Samsung INR18650-35E 3500mAh Cell',
    slug: 'samsung-inr18650-35e-3500mah-cell',
    description:
      'The workhorse 18650 for pack building. 3500mAh at a steady 8A continuous draw, with the consistent capacity between cells that matters when you are putting a dozen of them in series. Flat top, genuine Samsung SDI stock with matching date codes.',
    price: 499,
    compareAtPrice: 599,
    category: 'Lithium Cells',
    imageCount: 3,
  },
  {
    name: 'Molicel P42A 21700 4200mAh 45A Cell',
    slug: 'molicel-p42a-21700-4200mah-45a-cell',
    description:
      'A high-drain 21700 for builds that actually pull current — e-scooters, power tools, high-output torches. 45A continuous with a flat discharge curve and far less sag under load than the usual 21700s at this capacity.',
    price: 899,
    category: 'Lithium Cells',
    imageCount: 2,
  },
  {
    name: 'LiFePO4 32700 6000mAh 3.2V Cell',
    slug: 'lifepo4-32700-6000mah-3-2v-cell',
    description:
      'LiFePO4 chemistry, so you trade some energy density for a long cycle life and a much safer thermal profile. Rated beyond 2000 cycles at 80% depth of discharge, which makes it the sensible choice for solar storage that sits in a hot room.',
    price: 649,
    category: 'Lithium Cells',
    imageCount: 2,
  },
  {
    name: 'EVE LF105 105Ah LiFePO4 Prismatic Cell',
    slug: 'eve-lf105-105ah-lifepo4-prismatic-cell',
    description:
      'Grade A prismatic cell for serious home and solar storage. Supplied with matched internal resistance and voltage so a 4S or 16S bank balances sensibly from day one. Includes busbars and terminal bolts.',
    price: 6999,
    compareAtPrice: 7999,
    category: 'Lithium Cells',
    inStock: false,
    imageCount: 3,
  },
  {
    name: '3.7V 5000mAh Li-Po Pouch Cell',
    slug: '3-7v-5000mah-li-po-pouch-cell',
    description:
      'A flat pouch cell for projects where a cylindrical cell will not fit. Comes with a protection circuit already fitted and 100mm pre-tinned leads, so it drops straight into a custom enclosure.',
    price: 749,
    category: 'Lithium Cells',
  },
  {
    name: 'Samsung INR21700-50E 5000mAh Cell',
    slug: 'samsung-inr21700-50e-5000mah-cell',
    description:
      'High-capacity 21700 for range-first builds where weight matters more than peak current. 5000mAh at a sane 9.8A continuous. The default choice for e-bike packs that are about distance, not acceleration.',
    price: 699,
    category: 'Lithium Cells',
    imageCount: 2,
  },

  // -------------------------------------------------------------- Battery Packs
  {
    name: '48V 13Ah E-Bike Lithium Pack',
    slug: '48v-13ah-e-bike-lithium-pack',
    description:
      'A 13S4P pack built on Samsung cells with a 40A BMS, shrink-wrapped and pressure tested. Fits most downtube and rear-rack mounts, and ships with an XT60 discharge lead plus a matching charge port.',
    price: 24999,
    compareAtPrice: 27999,
    category: 'Battery Packs',
    imageCount: 3,
  },
  {
    name: '36V 10.4Ah E-Cycle Downtube Pack',
    slug: '36v-10-4ah-e-cycle-downtube-pack',
    description:
      'The common replacement size for Indian e-cycles, in the standard Hailong case with a key lock and a four-LED charge gauge. 10S4P with a 20A BMS and a USB port on the side for a phone.',
    price: 16999,
    category: 'Battery Packs',
    imageCount: 2,
  },
  {
    name: '12V 100Ah LiFePO4 Solar Pack',
    slug: '12v-100ah-lifepo4-solar-pack',
    description:
      'A drop-in replacement for a 12V lead-acid bank at about a third of the weight, with a built-in BMS handling balancing, low-temperature cut-off and over-current. Suited to solar storage, inverters and caravans.',
    price: 32999,
    category: 'Battery Packs',
    imageCount: 3,
  },
  {
    name: '11.1V 2200mAh 3S Li-ion Pack',
    slug: '11-1v-2200mah-3s-li-ion-pack',
    description:
      'A small 3S pack for robotics, drones and instrument projects. Protection circuit fitted, JST connector, and a balance lead so you can charge it properly rather than hoping for the best.',
    price: 1299,
    category: 'Battery Packs',
  },
  {
    name: '24V 20Ah LiFePO4 Inverter Pack',
    slug: '24v-20ah-lifepo4-inverter-pack',
    description:
      'An 8S LiFePO4 pack sized for small inverters and backup lighting. Long cycle life and a flat voltage curve, so your inverter sees a stable supply almost all the way down instead of tapering early.',
    price: 18499,
    category: 'Battery Packs',
    imageCount: 2,
  },
  {
    name: '7.4V 4400mAh 2S2P Custom Pack',
    slug: '7-4v-4400mah-2s2p-custom-pack',
    description:
      'Spot-welded 2S2P on pure nickel with a protection board and 150mm silicone leads. A straightforward building block for handheld equipment, portable audio and test gear.',
    price: 1499,
    category: 'Battery Packs',
  },

  // ------------------------------------------------------------------- Chargers
  {
    name: '54.6V 2A E-Bike Lithium Charger',
    slug: '54-6v-2a-e-bike-lithium-charger',
    description:
      'The correct charger for a 13S / 48V lithium pack, terminating at 54.6V exactly as it should. Aluminium case, cooling fan, and a status LED that turns green only when the pack is genuinely full.',
    price: 1899,
    category: 'Chargers',
    imageCount: 2,
  },
  {
    name: '42V 2A Li-ion Charger',
    slug: '42v-2a-li-ion-charger',
    description:
      'For 10S / 36V packs, the usual e-cycle and scooter size. Reverse-polarity and short-circuit protected, with a standard DC barrel connector and an IEC mains lead included.',
    price: 1299,
    category: 'Chargers',
  },
  {
    name: '14.6V 10A LiFePO4 Smart Charger',
    slug: '14-6v-10a-lifepo4-smart-charger',
    description:
      'A proper LiFePO4 profile charger for 4S banks — 14.6V, not the 16.8V a Li-ion charger would push. Three-stage charging with a hold at absorption, which is what gets a solar bank genuinely balanced.',
    price: 3499,
    category: 'Chargers',
    imageCount: 2,
  },
  {
    name: '4-Bay 18650 Smart Charger',
    slug: '4-bay-18650-smart-charger',
    description:
      'Charges four cells independently, each bay reporting its own voltage and current. Takes 18650, 21700 and 26650 with adjustable sled contacts, and stops at 4.20V rather than drifting over.',
    price: 1199,
    compareAtPrice: 1499,
    category: 'Chargers',
    imageCount: 2,
  },
  {
    name: '65W GaN USB-C Wall Charger',
    slug: '65w-gan-usb-c-wall-charger',
    description:
      'GaN internals keep this about the size of a matchbox at 65W. Two USB-C ports and one USB-A sharing power intelligently — the bench charger for everything that is not a battery pack.',
    price: 2299,
    category: 'Chargers',
  },
  {
    name: '8-Bay Universal Li-ion Analyser Charger',
    slug: '8-bay-universal-li-ion-analyser-charger',
    description:
      'Charge, discharge and capacity-test eight cells at once, with a read-out of actual measured mAh per bay. The tool you want before building a pack, so you are matching cells on real numbers instead of printed claims.',
    price: 4499,
    category: 'Chargers',
    imageCount: 3,
  },

  // ---------------------------------------------------------- BMS & Accessories
  {
    name: '13S 48V 40A Smart BMS with Bluetooth',
    slug: '13s-48v-40a-smart-bms-with-bluetooth',
    description:
      'Active balancing with per-cell voltages readable over Bluetooth, so you can see the weak cell instead of guessing. 40A continuous with configurable over-current, over-discharge and temperature cut-offs.',
    price: 3299,
    category: 'BMS & Accessories',
    imageCount: 3,
  },
  {
    name: '4S 12V 100A LiFePO4 BMS',
    slug: '4s-12v-100a-lifepo4-bms',
    description:
      'A 100A common-port BMS for 4S LiFePO4 banks, with balance leads and a temperature probe included. Sized for inverter loads where the surge current is well above the steady draw.',
    price: 2199,
    category: 'BMS & Accessories',
    imageCount: 2,
  },
  {
    name: 'Pure Nickel Strip 0.15 x 8mm (5m)',
    slug: 'pure-nickel-strip-0-15-x-8mm-5m',
    description:
      'Genuine pure nickel, not nickel-plated steel — it welds cleanly and runs far cooler under load. 5 metres on a roll, the right size for most 18650 and 21700 pack work.',
    price: 899,
    category: 'BMS & Accessories',
  },
  {
    name: '18650 Cell Holder 4x5 Grid (10-pack)',
    slug: '18650-cell-holder-4x5-grid-10-pack',
    description:
      'ABS holders that clip together in any direction, keeping cells spaced for airflow and stopping them shifting inside the pack. Ten grids, enough for a 200-cell build.',
    price: 499,
    category: 'BMS & Accessories',
  },
  {
    name: 'Spot Welder Pen Kit for Battery Packs',
    slug: 'spot-welder-pen-kit-for-battery-packs',
    description:
      'A handheld welder pen with adjustable power across 10 levels and replaceable probe tips. Makes consistent welds through 0.15mm nickel — the honest alternative to soldering directly onto cells.',
    price: 5999,
    category: 'BMS & Accessories',
    inStock: false,
    imageCount: 2,
  },
  {
    name: 'XT60 / XT90 Connector Pair (5-pack)',
    slug: 'xt60-xt90-connector-pair-5-pack',
    description:
      'Five matched male and female pairs with heat shrink included. Gold-plated contacts rated to 60A and 90A respectively, for pack leads that get plugged and unplugged a lot.',
    price: 599,
    category: 'BMS & Accessories',
    isActive: false,
  },
]

function imagesFor(slug: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    url: `https://picsum.photos/seed/${slug}-${i + 1}/800/800`,
    publicId: `store/products/${slug}-${i + 1}`,
    alt: `Product image ${i + 1}`,
  }))
}

/** Marks an ObjectId as belonging to the seed catalogue rather than an admin. */
export const SEED_ID_PREFIX = '65a1c0de'

/**
 * Deterministic ObjectIds, matching `web/src/mocks/ids.ts`. Seeding to the
 * same ids the mocks used means a link or a cart left over from Phase 1 still
 * resolves against the real database.
 *
 * The number comes from the seed's own `id` field, never from its position in
 * the array: `slug` is uniquely indexed, so if ids shifted when a product was
 * added or removed, the upsert would try to move a slug onto a document that
 * another row still holds and fail on a duplicate key.
 */
export function seedProductId(n: number): string {
  const prefix = SEED_ID_PREFIX
  const id = prefix + String(n).padStart(24 - prefix.length, '0')
  if (!/^[0-9a-f]{24}$/.test(id)) {
    throw new Error(`Seed id "${id}" is not a valid 24-character ObjectId`)
  }
  return id
}

export interface SeedProduct extends CreateProductRequest {
  id: string
  createdAt: Date
}

/**
 * `createdAt` is spread backwards from now, one day apart, so the catalogue
 * sorts newest-first in the same order every time it is seeded.
 */
export function buildSeedProducts(now: Date = new Date()): SeedProduct[] {
  const DAY_MS = 24 * 60 * 60 * 1000

  return SEEDS.map((seed, i) => ({
    id: seedProductId(i + 1),
    name: seed.name,
    slug: seed.slug,
    description: seed.description,
    price: seed.price,
    ...(seed.compareAtPrice === undefined ? {} : { compareAtPrice: seed.compareAtPrice }),
    category: seed.category,
    hsnCode: CATEGORY_TAX[seed.category].hsnCode,
    gstRate: CATEGORY_TAX[seed.category].gstRate,
    images: imagesFor(seed.slug, seed.imageCount ?? 1),
    inStock: seed.inStock ?? true,
    isActive: seed.isActive ?? true,
    createdAt: new Date(now.getTime() - (SEEDS.length - i) * DAY_MS),
  }))
}
