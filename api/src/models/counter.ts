import { Schema, model, type Model } from 'mongoose'

/**
 * A named monotonic counter.
 *
 * Exists for one reason: invoice numbers have to be gapless and strictly
 * sequential within a financial year, and `countDocuments() + 1` cannot
 * promise that. Two orders paid in the same millisecond would both count the
 * same number of existing invoices and both claim the next one.
 *
 * `findOneAndUpdate` with `$inc` and `upsert` is a single atomic operation in
 * MongoDB, so concurrent callers are serialised by the database and each gets
 * a distinct value. That is the whole design.
 */
export interface CounterDoc {
  /** The counter's name, e.g. `invoice:26-27`. */
  _id: string
  seq: number
}

const counterSchema = new Schema<CounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
)

export const CounterModel: Model<CounterDoc> = model<CounterDoc>('Counter', counterSchema)

/**
 * Claims the next value of a counter. Never returns the same value twice.
 *
 * Note that a claimed number is spent whether or not the caller goes on to use
 * it: there is no way to hand one back without reopening the race this exists
 * to close. A gap in the sequence is a far smaller problem than a duplicate,
 * so the trade is deliberate.
 */
export async function nextSequence(name: string): Promise<number> {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  )

  // Unreachable with upsert, but the driver's types do not know that and an
  // invoice number of `undefined` is not something to find out about later.
  if (!counter) throw new Error(`Could not allocate a sequence number for "${name}"`)

  return counter.seq
}
