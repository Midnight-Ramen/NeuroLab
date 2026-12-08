/** Stateful Schmitt trigger: one rising edge until activation falls below release. */
export class ThresholdHysteresis {
  private active = false
  update(value: number, rising = 0.35, release = Math.max(0, rising - 0.05)): boolean {
    if (!Number.isFinite(rising) || !Number.isFinite(release) || release < 0 || rising > 1 || release >= rising) {
      throw new Error('Thresholds must satisfy 0 <= release < rising <= 1.')
    }
    this.active = Number.isFinite(value) && (this.active ? value > release : value >= rising)
    return this.active
  }
  reset(): void { this.active = false }
}
