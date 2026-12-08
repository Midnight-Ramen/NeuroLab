/**
 * Fixed-capacity typed circular buffer backed by Float64Array for high-frequency
 * biosignal acquisition (250 Hz EEG / 500 Hz EMG) with zero per-sample array shifts.
 */
export class Float64RingBuffer {
  readonly capacity: number
  private readonly buffer: Float64Array
  private writeIndex = 0
  private count = 0
  private writtenCount = 0

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error(`Float64RingBuffer capacity must be a positive integer, got ${capacity}`)
    }
    this.capacity = capacity
    this.buffer = new Float64Array(capacity)
  }

  get length(): number {
    return this.count
  }

  get totalWritten(): number {
    return this.writtenCount
  }

  push(value: number): void {
    this.buffer[this.writeIndex] = value
    this.writeIndex = (this.writeIndex + 1) % this.capacity
    if (this.count < this.capacity) {
      this.count += 1
    }
    this.writtenCount += 1
  }

  pushBatch(values: ArrayLike<number>): void {
    for (let i = 0; i < values.length; i += 1) {
      this.push(values[i] ?? 0)
    }
  }

  latest(): number | null {
    if (this.count === 0) return null
    const idx = (this.writeIndex - 1 + this.capacity) % this.capacity
    return this.buffer[idx] ?? 0
  }

  /**
   * Copies up to `target.length` most recent samples chronologically into `target`.
   * Returns the number of samples written (from index 0).
   */
  copyLatestInto(target: Float64Array): number {
    const n = Math.min(this.count, target.length)
    if (n === 0) return 0

    const start = (this.writeIndex - n + this.capacity) % this.capacity
    const firstChunk = Math.min(n, this.capacity - start)
    target.set(this.buffer.subarray(start, start + firstChunk), 0)
    if (firstChunk < n) {
      target.set(this.buffer.subarray(0, n - firstChunk), firstChunk)
    }
    return n
  }

  /** Returns the latest `maxCount` (or all available) samples as a plain array. */
  toArray(maxCount = this.count): number[] {
    const n = Math.min(this.count, Math.max(0, maxCount))
    if (n === 0) return []
    const out = new Array<number>(n)
    const start = (this.writeIndex - n + this.capacity) % this.capacity
    for (let i = 0; i < n; i += 1) {
      out[i] = this.buffer[(start + i) % this.capacity] ?? 0
    }
    return out
  }

  clear(): void {
    this.writeIndex = 0
    this.count = 0
    this.writtenCount = 0
    this.buffer.fill(0)
  }
}

/** Fixed-capacity generic circular buffer for structured stream frames. */
export class ObjectRingBuffer<T> {
  readonly capacity: number
  private readonly items: Array<T | undefined>
  private writeIndex = 0
  private count = 0

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error(`ObjectRingBuffer capacity must be a positive integer, got ${capacity}`)
    }
    this.capacity = capacity
    this.items = new Array<T | undefined>(capacity)
  }

  get length(): number {
    return this.count
  }

  push(item: T): void {
    this.items[this.writeIndex] = item
    this.writeIndex = (this.writeIndex + 1) % this.capacity
    if (this.count < this.capacity) {
      this.count += 1
    }
  }

  latest(): T | null {
    if (this.count === 0) return null
    const idx = (this.writeIndex - 1 + this.capacity) % this.capacity
    return this.items[idx] ?? null
  }

  toArray(maxCount = this.count): T[] {
    const n = Math.min(this.count, Math.max(0, maxCount))
    if (n === 0) return []
    const out: T[] = []
    const start = (this.writeIndex - n + this.capacity) % this.capacity
    for (let i = 0; i < n; i += 1) {
      const item = this.items[(start + i) % this.capacity]
      if (item !== undefined) out.push(item)
    }
    return out
  }

  clear(): void {
    this.writeIndex = 0
    this.count = 0
    this.items.fill(undefined)
  }
}
