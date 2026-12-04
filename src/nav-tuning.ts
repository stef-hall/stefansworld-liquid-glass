import { DEFAULT_GLASS_INSTANCE_CONFIG as glass } from './webgpu/glass-instance'

type Range = { label: string; min: number; max: number; step: number; initial: number; unit?: string }

const optics = {
  refraction: { label: 'Refraction', min: 0, max: 3, step: 0.05, initial: glass.scaleRatio },
  bezel: { label: 'Bezel width', min: 1, max: 70, step: 1, initial: glass.bezelWidth },
  thickness: { label: 'Glass thickness', min: 0, max: 60, step: 1, initial: glass.glassThickness },
  magnification: { label: 'Magnification', min: -10, max: 20, step: 0.5, initial: 3.5 },
  colorFringe: { label: 'Color fringe', min: 0, max: 0.6, step: 0.01, initial: 0.08 },
  rimLight: { label: 'Rim light', min: 0, max: 1, step: 0.01, initial: glass.specularOpacity },
  rimWidth: { label: 'Rim width', min: 0.5, max: 6, step: 0.1, initial: glass.specularThickness },
} satisfies Record<string, Range>

const motion = {
  width: { label: 'Lifted width', min: 100, max: 160, step: 1, initial: 123, unit: '%' },
  height: { label: 'Lifted height', min: 130, max: 180, step: 1, initial: 142, unit: '%' },
  trackStiffness: { label: 'Snap stiffness', min: 120, max: 850, step: 10, initial: 490 },
  trackDamping: { label: 'Snap damping', min: 8, max: 65, step: 1, initial: 32 },
  liftStiffness: { label: 'Lift stiffness', min: 120, max: 850, step: 10, initial: 520 },
  liftDamping: { label: 'Lift damping', min: 8, max: 65, step: 1, initial: 36 },
  jiggle: { label: 'Press and release jiggle', min: 0, max: 2, step: 0.05, initial: 1 },
  jiggleDamping: { label: 'Jiggle damping', min: 5, max: 35, step: 1, initial: 13 },
  stretch: { label: 'Drag squash and stretch', min: 0, max: 2, step: 0.05, initial: 1 },
  pull: { label: 'Off-axis pull', min: 0, max: 2, step: 0.05, initial: 1 },
} satisfies Record<string, Range>

type TuningKey = keyof typeof optics | keyof typeof motion
type Values = Record<TuningKey, number>

export function mountPillTuning(root: HTMLElement, reset: HTMLButtonElement, onInput: () => void): Values {
  const values = {} as Values
  const resetControls: (() => void)[] = []

  function addGroup(title: string, ranges: Partial<Record<TuningKey, Range>>) {
    const group = document.createElement('fieldset')
    const legend = document.createElement('legend')
    legend.textContent = title
    group.append(legend)

    for (const [key, range] of Object.entries(ranges) as [TuningKey, Range][]) {
      const row = document.createElement('label')
      const name = document.createElement('span')
      const slider = document.createElement('input')
      const value = document.createElement('span')
      name.textContent = range.label
      slider.type = 'range'
      slider.min = String(range.min)
      slider.max = String(range.max)
      slider.step = String(range.step)
      slider.setAttribute('aria-label', range.label)
      value.className = 'pill-slider-value'
      value.setAttribute('aria-hidden', 'true')
      const read = () => {
        values[key] = slider.valueAsNumber
        value.textContent = slider.value + (range.unit ?? '')
      }
      const resetControl = () => {
        slider.value = String(range.initial)
        read()
      }
      slider.addEventListener('input', () => {
        read()
        onInput()
      })
      resetControl()
      resetControls.push(resetControl)
      row.append(name, slider, value)
      group.append(row)
    }
    root.append(group)
  }

  addGroup('Optics', optics)
  addGroup('Motion', motion)
  reset.addEventListener('click', () => {
    resetControls.forEach(resetControl => resetControl())
    onInput()
  })
  return values
}
