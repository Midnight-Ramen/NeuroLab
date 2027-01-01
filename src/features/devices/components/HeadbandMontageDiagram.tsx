import { useState } from 'react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import {
  HEADBAND_PRO_GETTING_STARTED_URL,
  HEADBAND_PRO_MANUAL_URL,
  formatBrainBitImpedance,
  getBrainBitMontageElectrodes,
  signalRuntime,
  type BrainBitChannelQualityDetail,
  type BrainBitDiagnosticsSnapshot,
  type BrainBitMontageId,
} from '@/services/signals'
import styles from './HeadbandMontageDiagram.module.css'

interface HeadbandMontageDiagramProps {
  diag: BrainBitDiagnosticsSnapshot
  compact?: boolean
}

function shortOhmsLabel(detail: BrainBitChannelQualityDetail | undefined, active: boolean): string {
  if (!active) return 'off'
  if (detail?.contactStaleHint) return 'live*'
  if (!detail || detail.impedanceOhms === null) return detail?.validatedQuality ?? 'idle'
  if (!Number.isFinite(detail.impedanceOhms) || detail.impedanceOhms >= 4_000_000) return 'Open'
  if (detail.impedanceOhms >= 1_000_000) return `${(detail.impedanceOhms / 1_000_000).toFixed(1)}M`
  return `${Math.round(detail.impedanceOhms / 1000)}k`
}

export function HeadbandMontageDiagram({ diag, compact = false }: HeadbandMontageDiagramProps) {
  const electrodes = getBrainBitMontageElectrodes(diag.montage)
  const [inspectedSdkIndex, setInspectedSdkIndex] = useState<number>(
    diag.analysisChannelIndex,
  )

  const inspected =
    electrodes.find(e => e.sdkIndex === inspectedSdkIndex) ?? electrodes[0]!
  const inspectedDetail = diag.channelDetails[inspected.sdkIndex]
  const inspectedActive = diag.selectedChannels[inspected.sdkIndex] ?? true
  const inspectedImpedance = formatBrainBitImpedance(
    inspectedDetail?.impedanceOhms ?? null,
    inspectedDetail?.resistAgeSec,
  )
  const activeCount = diag.selectedChannels.filter(Boolean).length
  const validActiveCount = diag.channelDetails.filter(
    d => d.active && d.validForCalculations,
  ).length

  return (
    <div className={[styles.wrapper, compact ? styles.wrapperCompact : ''].join(' ')}>
      <div className={styles.diagramColumn}>
        <div
          className={styles.montageSwitch}
          role="group"
          aria-label="BrainBit Headband Pro montage"
        >
          <button
            type="button"
            className={styles.montageBtn}
            aria-pressed={diag.montage === 'standard'}
            onClick={() => signalRuntime.brainBit.setMontage('standard')}
          >
            Standard (T3 / T4)
          </button>
          <button
            type="button"
            className={styles.montageBtn}
            aria-pressed={diag.montage === 'central-strap'}
            onClick={() => signalRuntime.brainBit.setMontage('central-strap')}
          >
            Central Strap (C3 / C4)
          </button>
        </div>

        <p className={styles.montageHint}>
          Select manually to match your physical strap (SDK slots 5 and 1 are not auto-detected).
        </p>

        <div className={styles.headCanvas}>
          <svg
            viewBox="0 0 320 340"
            className={styles.svgLayer}
            role="img"
            aria-label={`Overhead BrainBit Headband Pro 10-20 electrode map (${diag.montage === 'central-strap' ? 'Central strap C3/C4' : 'Standard T3/T4'})`}
          >
            {/* Nose anterior indicator */}
            <polygon
              points="160,12 146,34 174,34"
              fill="#e2e8f0"
              stroke="#64748b"
              strokeWidth="1.5"
            />
            <text
              x="160"
              y="10"
              textAnchor="middle"
              fontSize="9"
              fill="#475569"
              fontFamily="sans-serif"
            >
              Anterior (Nose)
            </text>

            {/* Left / Right ears */}
            <ellipse cx="32" cy="170" rx="10" ry="26" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />
            <ellipse cx="288" cy="170" rx="10" ry="26" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />

            {/* Scalp outline */}
            <ellipse
              cx="160"
              cy="176"
              rx="118"
              ry="136"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="2"
            />

            {/* Forehead-to-occiput circumferential frame */}
            <ellipse
              cx="160"
              cy="176"
              rx="106"
              ry="118"
              fill="none"
              stroke="#7656d8"
              strokeOpacity="0.35"
              strokeWidth="7"
            />

            {/* Central top strap arch vs inactive guide */}
            <path
              d="M 52 168 Q 160 144 268 168"
              fill="none"
              stroke={diag.montage === 'central-strap' ? '#7656d8' : '#cbd5e1'}
              strokeWidth={diag.montage === 'central-strap' ? '6' : '2'}
              strokeDasharray={diag.montage === 'central-strap' ? undefined : '5 5'}
              strokeLinecap="round"
            />
          </svg>

          <div
            className={styles.refPill}
            title="Required forehead Reference (REF) and Ground (GND) sensors"
          >
            REF / GND (Req)
          </div>

          {electrodes.map(electrode => {
            const active = diag.selectedChannels[electrode.sdkIndex] ?? true
            const detail = diag.channelDetails[electrode.sdkIndex]
            const quality = detail?.validatedQuality ?? 'no-contact'
            const isInspected = inspected.sdkIndex === electrode.sdkIndex
            const impedanceBadge = shortOhmsLabel(detail, active)

            return (
              <button
                key={`${electrode.standardLabel}-${electrode.label}`}
                type="button"
                className={[
                  styles.electrodeBtn,
                  active ? styles[`electrode-${quality}`] : styles.electrodeInactive,
                  isInspected ? styles.electrodeInspected : '',
                ].join(' ')}
                style={{
                  left: `${(electrode.svgX / 320) * 100}%`,
                  top: `${(electrode.svgY / 340) * 100}%`,
                }}
                aria-pressed={isInspected}
                aria-label={`${electrode.label}, ${electrode.anatomicalRegion}, ${active ? `Active, ${quality}` : 'Excluded'}, ${impedanceBadge}`}
                onClick={() => {
                  setInspectedSdkIndex(electrode.sdkIndex)
                  if (active) {
                    signalRuntime.brainBit.setAnalysisChannelIndex(electrode.sdkIndex)
                  }
                }}
              >
                <span>{electrode.label}</span>
                <span className={styles.electrodeSub}>{impedanceBadge}</span>
              </button>
            )
          })}
        </div>

        <div className={styles.legendRow} aria-label="Electrode contact legend">
          <span className={styles.legendItem}><span className={[styles.legendDot, styles.dotGood].join(' ')} /> Good</span>
          <span className={styles.legendItem}><span className={[styles.legendDot, styles.dotFair].join(' ')} /> Fair</span>
          <span className={styles.legendItem}><span className={[styles.legendDot, styles.dotPoor].join(' ')} /> Issue/High</span>
          <span className={styles.legendItem}><span className={[styles.legendDot, styles.dotOpen].join(' ')} /> Open</span>
        </div>
      </div>

      <div className={styles.detailColumn}>
        <div className={styles.presetRow}>
          <Badge variant="eeg" size="sm">
            {activeCount}/8 selected · {validActiveCount} valid
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => signalRuntime.brainBit.selectAllChannels()}
          >
            All 8 Channels
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => signalRuntime.brainBit.applySixChannelPreset()}
          >
            6-Ch (No {diag.montage === 'central-strap' ? 'C3/C4' : 'T3/T4'})
          </Button>
        </div>

        <div className={styles.inspectorCard}>
          <div className={styles.inspectorTop}>
            <h3 className={styles.inspectorTitle}>
              {inspected.label} — {inspected.anatomicalRegion}
            </h3>
            <Badge
              variant={
                !inspectedActive
                  ? 'disconnected'
                  : inspectedDetail?.validForCalculations
                    ? 'connected'
                    : 'error'
              }
              size="sm"
            >
              {!inspectedActive
                ? 'Excluded (Inactive)'
                : inspectedDetail?.validForCalculations
                  ? `Active · ${inspectedDetail.validatedQuality}`
                  : 'Excluded (Invalid/Open)'}
            </Badge>
          </div>
          <p className={styles.inspectorText}>{inspected.siteDescription}</p>
          <div className={styles.inspectorMeta}>
            <div>
              <strong>SDK slot:</strong> ch[{inspected.sdkIndex}] ({inspected.standardLabel})
            </div>
            <div>
              <strong>Last contact check:</strong>{' '}
              {inspectedDetail?.contactStaleHint
                ? 'Open prior to EEG, but live electrical activity is present (re-check suggested)'
                : inspectedImpedance.text}
            </div>
            <div>
              <strong>Waveform / Raw DC:</strong>{' '}
              {inspectedDetail
                ? `${inspectedDetail.waveformQuality} · DC ${Math.round(inspectedDetail.rawDcOffsetUv)} µV`
                : 'Idle'}
            </div>
            <div>
              <strong>Status:</strong>{' '}
              {inspectedDetail?.issues.length
                ? inspectedDetail.issues.join(' · ')
                : inspectedActive
                  ? 'Valid for calculations'
                  : 'Inactive by selection'}
            </div>
          </div>
          <div className={styles.inspectorActions}>
            <Button
              variant={inspectedActive ? 'outline' : 'primary'}
              size="sm"
              onClick={() =>
                signalRuntime.brainBit.setChannelSelected(inspected.sdkIndex, !inspectedActive)
              }
            >
              {inspectedActive ? `Exclude ${inspected.label}` : `Include ${inspected.label}`}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                signalRuntime.brainBit.setAnalysisChannelIndex(inspected.sdkIndex)
              }
            >
              {diag.analysisChannelIndex === inspected.sdkIndex
                ? `Band Channel: ${inspected.label}`
                : `Select Band Channel (${inspected.label})`}
            </Button>
          </div>
        </div>

        <p className={styles.refNotice}>
          <strong>Reference &amp; Ground Required:</strong> Keep the center forehead <strong>REF</strong> and <strong>GND</strong> gold contacts clean and seated for all recordings, including 6-channel experiments. Only active valid channels enter band calculations; EEG sites measure local cortical potentials, not calibrated attention or mental states.
        </p>

        <details className={styles.guideDetails}>
          <summary className={styles.guideSummary}>
            Headset Assembly Guide &amp; Official Manual (Standard vs Central Strap)
          </summary>
          <ol className={styles.guideList}>
            <li>Snap dry gold-plated pogo pins onto all active sensor sockets (use longer comb pins through thick hair, short flat pins on the forehead).</li>
            <li>Wipe center forehead skin and seat <strong>REF</strong> and <strong>GND</strong> firmly between Fp1 and Fp2.</li>
            <li>For <strong>Standard</strong> montage, clip left/right lateral arms at <strong>T3/T4</strong>. For <strong>Central Strap</strong> montage, swap in the top arch over <strong>C3/C4</strong> and select Central Strap above (maps physically to SDK slots 5 and 1).</li>
            <li>Run <strong>Check Contact</strong> and adjust pins until active sites read below 2 MΩ before collecting local waveforms or Welch bands.</li>
          </ol>
          <div className={styles.guideLinks}>
            <a
              className={styles.manualLink}
              href={HEADBAND_PRO_MANUAL_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              BrainBit Headband Pro Manufacturer Page &amp; Manual
            </a>
            <a
              className={styles.manualLink}
              href={HEADBAND_PRO_GETTING_STARTED_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official Getting Started Guide
            </a>
          </div>
        </details>
      </div>
    </div>
  )
}

export type { BrainBitMontageId }
