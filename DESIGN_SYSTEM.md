# NeuroLab Design System

## Identity

**Product name:** NeuroLab  
**Tagline:** Connect. Discover. Create.  
**Headline:** Turn signals into possibilities.

## Color Palette

| Token | CSS Variable | Value | Usage |
|-------|-------------|-------|-------|
| Deep Indigo | `--color-brand-indigo` | `#28204D` | Sidebar, logo background |
| Neural Violet | `--color-brand-violet` | `#7656D8` | Primary actions, EEG elements |
| Signal Teal | `--color-brand-teal` | `#119D91` | EMG elements |
| Background | `--color-bg` | `#F5F6FA` | App background |
| Surface | `--color-surface` | `#FFFFFF` | Cards, panels, header |
| Safety Red | `--color-safety` | `#DC3545` | STOP button and critical safety conditions |
| Code Blue | `--color-code` | `#2563EB` | Programming-related elements |

### Status Colors

| State | Color | CSS Variable |
|-------|-------|-------------|
| Connected | `#16A34A` | `--color-status-connected` |
| Disconnected | `#6B7280` | `--color-status-disconnected` |
| Simulated | `#F59E0B` | `--color-status-simulated` |
| Error | `#DC3545` | `--color-status-error` |
| Planned | `#9CA3AF` | `--color-status-planned` |

### Color Usage Rules

- **Purple (`--color-eeg`)** for EEG-related UI elements
- **Teal (`--color-emg`)** for EMG-related UI elements  
- **Blue (`--color-code`)** for programming elements
- **Red (`--color-safety`)** reserved for STOP and critical safety conditions
- **Yellow/Amber** for simulated/synthetic data indicators

## Typography

```css
--font-sans: 'Inter', 'Segoe UI', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace;
```

| Scale | Variable | Size |
|-------|---------|------|
| xs | `--text-xs` | 11px |
| sm | `--text-sm` | 13px |
| base | `--text-base` | 14px |
| md | `--text-md` | 15px |
| lg | `--text-lg` | 16px |
| xl | `--text-xl` | 18px |
| 2xl | `--text-2xl` | 22px |
| 3xl | `--text-3xl` | 28px |
| 4xl | `--text-4xl` | 36px |

## Spacing Scale

Spacing tokens follow a 4px base: `--space-1` (4px) through `--space-20` (80px).

## Component Library

### Button

```tsx
<Button variant="primary" size="md">Label</Button>
<Button variant="secondary" size="sm">Label</Button>
<Button variant="ghost" size="md">Label</Button>
<Button variant="outline" size="md">Label</Button>
<Button variant="danger" size="md">STOP</Button>
```

### Badge

```tsx
<Badge variant="eeg">EEG</Badge>
<Badge variant="emg">EMG</Badge>
<Badge variant="simulated">Synthetic</Badge>
<Badge variant="planned">Planned</Badge>
<Badge variant="connected">Connected</Badge>
<Badge variant="disconnected">Not connected</Badge>
```

### Modal

```tsx
<Modal open={open} onClose={() => setOpen(false)} title="Dialog Title" size="md">
  {children}
</Modal>
```

### EmptyState

```tsx
<EmptyState
  icon={<BookOpen size={32} />}
  title="No items yet"
  description="Create something to get started."
  action={<Button variant="primary">Create</Button>}
/>
```

## Layout

| Token | Value |
|-------|-------|
| `--sidebar-width` | 220px |
| `--sidebar-collapsed-width` | 56px |
| `--header-height` | 52px |

## Design Principles

1. **Light mode first.** Dark mode is not planned for Phase 1.
2. **Compact, professional.** Avoid oversized cards and excessive whitespace.
3. **Science workspace aesthetic.** Inspired by OpenBCI GUI, Linear, and MakeCode.
4. **Distinguish signal types visually.** Purple = EEG, Teal = EMG, Blue = Code.
5. **Clear status communication.** Every device and signal has a visible, accurate status.
6. **Avoid clinical or childish treatments.** Professional but approachable.
7. **Keyboard accessible.** All interactive elements reachable and operable by keyboard.

## Viewport Targets

- 1366 × 768 (primary — classroom laptops)
- 1600 × 900
- 1920 × 1080
