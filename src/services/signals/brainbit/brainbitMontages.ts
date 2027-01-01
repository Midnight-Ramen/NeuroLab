export type BrainBitMontageId = 'standard' | 'central-strap'

/**
 * Physical-to-SDK channel index mapping verified on BRAINBIT-01 (`DIS "48.3"`, FW `1.11.0`)
 * and `@neurosdk2/websdk@1.0.1` (`J = ["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]`).
 *
 * The BLE protocol does NOT automatically detect whether the lateral T3/T4 modules or the
 * interchangeable Central C3/C4 top strap is attached; montage selection is explicitly manual.
 */
export const BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL = {
  O2: 0,
  T4: 1,
  T6: 2,
  Fp2: 3,
  T5: 4,
  T3: 5,
  O1: 6,
  Fp1: 7,
} as const

export interface BrainBitElectrodeDescriptor {
  /** Index inside `@neurosdk2/websdk` SignalSample.channels[0..7] and ResistSample.channels[0..7]. */
  sdkIndex: number
  /** Firmware/SDK base label (`O2, T4, T6, Fp2, T5, T3, O1, Fp1`). */
  standardLabel: 'O2' | 'T4' | 'T6' | 'Fp2' | 'T5' | 'T3' | 'O1' | 'Fp1'
  /** Active label for the chosen montage (`T3->C3`, `T4->C4` when Central strap is selected). */
  label: string
  hemisphere: 'left' | 'right'
  anatomicalRegion: string
  siteDescription: string
  /** SVG coordinates in a 320x340 overhead head diagram (percentage calculated cleanly from viewBox). */
  svgX: number
  svgY: number
  swappedByCentralStrap: boolean
}

export const HEADBAND_PRO_MANUAL_URL =
  'https://brainbit.com/hardware-solutions/hardware-solutions-brainbit-headband-pro/'
export const HEADBAND_PRO_GETTING_STARTED_URL = 'https://brainbit.com/getting-started/'

export function getBrainBitMontageElectrodes(
  montage: BrainBitMontageId,
): BrainBitElectrodeDescriptor[] {
  const isCentral = montage === 'central-strap'
  // Ordered anatomically front-to-back (left, right) for intuitive student inspection.
  return [
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp1,
      standardLabel: 'Fp1',
      label: 'Fp1',
      hemisphere: 'left',
      anatomicalRegion: 'Left Prefrontal (Anterior)',
      siteDescription:
        'Left forehead site above the brow; captures slow rhythms as well as eye-blink and brow muscle transients.',
      svgX: 112,
      svgY: 66,
      swappedByCentralStrap: false,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp2,
      standardLabel: 'Fp2',
      label: 'Fp2',
      hemisphere: 'right',
      anatomicalRegion: 'Right Prefrontal (Anterior)',
      siteDescription:
        'Right forehead site above the brow; captures slow rhythms as well as eye-blink and brow muscle transients.',
      svgX: 208,
      svgY: 66,
      swappedByCentralStrap: false,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T3,
      standardLabel: 'T3',
      label: isCentral ? 'C3' : 'T3',
      hemisphere: 'left',
      anatomicalRegion: isCentral ? 'Left Central (Top Strap)' : 'Left Temporal (Side Arm)',
      siteDescription: isCentral
        ? 'Left central site positioned over sensorimotor cortex via the interchangeable top strap (maps to SDK channel index 5).'
        : 'Left lateral temporal site positioned above the left ear via the standard headband arm (SDK channel index 5).',
      svgX: isCentral ? 104 : 50,
      svgY: isCentral ? 168 : 168,
      swappedByCentralStrap: true,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T4,
      standardLabel: 'T4',
      label: isCentral ? 'C4' : 'T4',
      hemisphere: 'right',
      anatomicalRegion: isCentral ? 'Right Central (Top Strap)' : 'Right Temporal (Side Arm)',
      siteDescription: isCentral
        ? 'Right central site positioned over sensorimotor cortex via the interchangeable top strap (maps to SDK channel index 1).'
        : 'Right lateral temporal site positioned above the right ear via the standard headband arm (SDK channel index 1).',
      svgX: isCentral ? 216 : 270,
      svgY: isCentral ? 168 : 168,
      swappedByCentralStrap: true,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T5,
      standardLabel: 'T5',
      label: 'T5',
      hemisphere: 'left',
      anatomicalRegion: 'Left Posterior Temporal',
      siteDescription:
        'Left posterior lateral scalp site behind the ear; bridges temporal and parietal-occipital regions.',
      svgX: 72,
      svgY: 244,
      swappedByCentralStrap: false,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T6,
      standardLabel: 'T6',
      label: 'T6',
      hemisphere: 'right',
      anatomicalRegion: 'Right Posterior Temporal',
      siteDescription:
        'Right posterior lateral scalp site behind the ear; bridges temporal and parietal-occipital regions.',
      svgX: 248,
      svgY: 244,
      swappedByCentralStrap: false,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1,
      standardLabel: 'O1',
      label: 'O1',
      hemisphere: 'left',
      anatomicalRegion: 'Left Occipital (Posterior)',
      siteDescription:
        'Left posterior occipital scalp site over visual cortex; commonly shows stronger 8–12 Hz alpha power when eyes close.',
      svgX: 118,
      svgY: 288,
      swappedByCentralStrap: false,
    },
    {
      sdkIndex: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2,
      standardLabel: 'O2',
      label: 'O2',
      hemisphere: 'right',
      anatomicalRegion: 'Right Occipital (Posterior)',
      siteDescription:
        'Right posterior occipital scalp site over visual cortex; commonly shows stronger 8–12 Hz alpha power when eyes close.',
      svgX: 202,
      svgY: 288,
      swappedByCentralStrap: false,
    },
  ]
}

/** Returns labels ordered by SDK channel index `0..7` (`[O2, T4/C4, T6, Fp2, T5, T3/C3, O1, Fp1]`). */
export function getBrainBitSdkChannelLabels(montage: BrainBitMontageId): string[] {
  const labels = new Array<string>(8)
  for (const electrode of getBrainBitMontageElectrodes(montage)) {
    labels[electrode.sdkIndex] = electrode.label
  }
  return labels
}

/** Preset 6-channel boolean mask ordered by SDK index `0..7` (excludes lateral T3/C3 and T4/C4). */
export function getSixChannelSelectionMask(): boolean[] {
  const mask = Array<boolean>(8).fill(true)
  mask[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T3] = false
  mask[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T4] = false
  return mask
}
