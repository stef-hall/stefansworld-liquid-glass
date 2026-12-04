import './nav-demo.css'
import { createSpring, getLiquidDeformation, setSpring, stepSpring } from './glass/springs'
import { mountPillTuning } from './nav-tuning'
import { WebGPURenderer } from './webgpu/renderer'

const nav = document.querySelector<HTMLElement>('nav')!
const demo = document.querySelector<HTMLElement>('.demo')!
const canvas = document.querySelector<HTMLCanvasElement>('#glass')!
const backdrop = document.querySelector<HTMLImageElement>('.scene-image')!
const buttons = Array.from(nav.querySelectorAll('button'))
const frost = nav.querySelector<HTMLElement>('.frost')!
const preview = document.querySelector<HTMLInputElement>('#preview-pill')!
const renderMode = document.querySelector<HTMLOutputElement>('#render-mode')!
const requestedRenderer = new URLSearchParams(location.search).get('renderer')
const tuning = mountPillTuning(
  document.querySelector<HTMLElement>('#pill-controls')!,
  document.querySelector<HTMLButtonElement>('#reset-pill')!,
  applyTuning,
)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const position = createSpring(0, tuning.trackStiffness, tuning.trackDamping)
const lift = createSpring(0, tuning.liftStiffness, tuning.liftDamping)
const liquid = createSpring(0, 300, tuning.jiggleDamping)
const deformationX = createSpring(1, 300, 15)
const deformationY = createSpring(1, 300, 15)
const springs = [position, lift, liquid, deformationX, deformationY]

type Drag =
  | { kind: 'bar'; id: number; startX: number; startY: number; barX: number; barY: number }
  | { kind: 'pill'; id: number; offset: number; startY: number; lastX: number; lastY: number; lastTime: number }

let selected = 0
let drag: Drag | undefined
let barX = 0
let barY = 0
let velocityX = 0
let velocityY = 0
let pullX = 0
let pullY = 0
let animation = 0
let previousTime = 0
let drawGlass: ((center: number, lift: number, width: number, height: number) => void) | undefined

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount
const tabCenter = (index: number) => buttons[index].offsetLeft + buttons[index].offsetWidth / 2
const tabStep = () => tabCenter(1) - tabCenter(0)
const localCenter = () => tabCenter(0) + clamp(position.value, -0.12, 3.12) * tabStep()

function placeBar(x: number, y: number) {
  const limitX = Math.max(0, (canvas.clientWidth - nav.offsetWidth) / 2 - 10)
  const limitY = Math.max(0, (canvas.clientHeight - nav.offsetHeight) / 2 - 14)
  barX = clamp(x, -limitX, limitX)
  barY = clamp(y, -limitY, limitY)
}

function draw() {
  const amount = clamp(lift.value, 0, 1)
  const center = localCenter()
  const tabWidth = buttons[0].offsetWidth
  const tabHeight = buttons[0].offsetHeight
  const frostWidth = tabWidth - 2
  const frostHeight = tabHeight - 2
  const width = lerp(frostWidth, tabWidth * tuning.width / 100, amount) * deformationX.value
  const height = Math.max(
    lerp(frostHeight, tabHeight * tuning.height / 100, amount) * deformationY.value,
    lerp(frostHeight * 0.90, nav.offsetHeight + 4, amount),
  )

  demo.style.transform = `translate3d(${barX}px, ${barY}px, 0)`
  frost.style.width = `${frostWidth}px`
  frost.style.height = `${frostHeight}px`
  frost.style.transform = `translate3d(${center - frostWidth / 2}px, -50%, 0)`
  nav.style.setProperty('--lift', String(amount))
  drawGlass?.(center, amount, width, height)
}

function animate(now: number) {
  const dt = previousTime ? Math.min((now - previousTime) / 1000, 0.032) : 1 / 60
  previousTime = now
  const decay = Math.exp(-dt * 5.5)
  velocityX *= decay
  velocityY *= decay
  if (Math.abs(velocityX) < 4) velocityX = 0
  if (Math.abs(velocityY) < 4) velocityY = 0
  const deformation = getLiquidDeformation(liquid.value, velocityX, velocityY, tuning.stretch)
  deformationX.target = deformation.x + (pullX * 0.15 - pullY * 0.11) * tuning.pull
  deformationY.target = deformation.y + (pullY * 0.18 - pullX * 0.08) * tuning.pull

  for (const spring of springs) {
    stepSpring(spring, dt)
    if (Math.abs(spring.value - spring.target) < 0.001 && Math.abs(spring.velocity) < 0.01) {
      setSpring(spring, spring.target)
    }
  }
  draw()
  if (springs.some(spring => spring.value !== spring.target) || velocityX || velocityY) {
    animation = requestAnimationFrame(animate)
  } else {
    previousTime = 0
    animation = 0
  }
}

function update() {
  if (reducedMotion.matches) {
    cancelAnimationFrame(animation)
    animation = 0
    previousTime = 0
    setSpring(position, position.target)
    setSpring(lift, lift.target)
    setSpring(liquid, 0)
    setSpring(deformationX, 1)
    setSpring(deformationY, 1)
    draw()
  } else if (!animation) {
    animation = requestAnimationFrame(animate)
  }
}

function applyTuning() {
  position.stiffness = tuning.trackStiffness
  position.damping = tuning.trackDamping
  lift.stiffness = tuning.liftStiffness
  lift.damping = tuning.liftDamping
  liquid.damping = tuning.jiggleDamping
  update()
}

preview.addEventListener('change', () => {
  lift.target = preview.checked || drag?.kind === 'pill' ? 1 : 0
  update()
})

function select(index: number) {
  selected = index
  position.target = index
  buttons.forEach((button, tab) => button.setAttribute('aria-pressed', String(tab === index)))
  update()
}

function follow(event: PointerEvent, grab: Extract<Drag, { kind: 'pill' }>) {
  const x = event.clientX - nav.getBoundingClientRect().left - grab.offset
  const trackPosition = (x - tabCenter(0)) / tabStep()
  position.target = clamp(trackPosition, 0, buttons.length - 1)
  pullX = clamp(Math.abs(trackPosition - position.target) * tabStep() / 112, 0, 1)
  pullY = clamp(Math.abs(event.clientY - grab.startY) / 144, 0, 1)
  const elapsed = Math.max((event.timeStamp - grab.lastTime) / 1000, 1 / 120)
  velocityX = (event.clientX - grab.lastX) / elapsed
  velocityY = (event.clientY - grab.lastY) / elapsed
  grab.lastX = event.clientX
  grab.lastY = event.clientY
  grab.lastTime = event.timeStamp
  update()
}

nav.addEventListener('pointerdown', event => {
  if (event.button !== 0 || drag) return
  const button = (event.target as HTMLElement).closest('button')
  nav.setPointerCapture(event.pointerId)
  if (!button) {
    drag = { kind: 'bar', id: event.pointerId, startX: event.clientX, startY: event.clientY, barX, barY }
    nav.dataset.dragging = 'bar'
    return
  }

  const x = event.clientX - nav.getBoundingClientRect().left
  drag = {
    kind: 'pill', id: event.pointerId, offset: buttons.indexOf(button) === selected ? x - localCenter() : 0,
    startY: event.clientY, lastX: event.clientX, lastY: event.clientY, lastTime: event.timeStamp,
  }
  nav.dataset.dragging = 'pill'
  lift.value = Math.max(lift.value, 0.27)
  lift.target = 1
  liquid.value = Math.max(liquid.value, 0.72 * tuning.jiggle)
  liquid.velocity += 2.6 * tuning.jiggle
  follow(event, drag)
})

nav.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return
  if (drag.kind === 'bar') {
    placeBar(drag.barX + event.clientX - drag.startX, drag.barY + event.clientY - drag.startY)
    update()
  } else {
    follow(event, drag)
  }
})

function finish(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const kind = drag.kind
  drag = undefined
  delete nav.dataset.dragging
  if (kind === 'bar') return

  const index = event.type === 'pointerup' ? Math.round(position.target) : selected
  lift.target = preview.checked ? 1 : 0
  velocityX = 0
  velocityY = 0
  pullX = 0
  pullY = 0
  if (event.type === 'pointerup') {
    liquid.value = Math.max(liquid.value, 0.58 * tuning.jiggle)
    liquid.velocity -= 3 * tuning.jiggle
  }
  select(index)
}

nav.addEventListener('pointerup', finish)
nav.addEventListener('pointercancel', finish)
nav.addEventListener('lostpointercapture', finish)

buttons.forEach((button, index) => {
  button.addEventListener('click', event => {
    if (event.detail === 0) select(index)
  })
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length
    buttons[next].focus()
    select(next)
  })
})

new ResizeObserver(() => {
  placeBar(barX, barY)
  draw()
}).observe(canvas)
draw()

async function startGlass() {
  const renderer = new WebGPURenderer(canvas)
  await renderer.init()
  let deviceAvailable = true
  void renderer.deviceLost.then(() => {
    deviceAvailable = false
    showCssFrost()
  })

  const wallpaperUrl = backdrop.currentSrc || backdrop.src
  await renderer.setImageBackground(wallpaperUrl)
  if (!deviceAvailable) return
  renderer.glassParams.circlePresetMode = true
  renderer.glassParams.liquidEnabled = false
  renderer.setCirclePresetStrategy(1)
  renderer.glassInstanceManager.reset('rectangle')
  const bar = renderer.getRectanglePresetInstance(0)
  const pill = renderer.createRectangleOverlay(bar)
  const labels = document.createElement('canvas')
  const labelContext = labels.getContext('2d')
  let labelKey = ''
  let switchingBackground = false

  drawGlass = (center, amount, width, height) => {
    if (switchingBackground) return
    const viewport = canvas.getBoundingClientRect()
    const rect = nav.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const x = rect.left - viewport.left
    const y = rect.top - viewport.top + rect.height / 2
    bar.centerX = (x + rect.width / 2) / viewport.width
    bar.centerY = y / viewport.height
    bar.rectWidth = rect.width
    bar.rectHeight = rect.height
    bar.rectRadius = rect.height / 2

    if (labelContext) {
      const key = `${rect.width}:${rect.height}:${dpr}:${selected}`
      if (key !== labelKey) {
        const labelScale = dpr * 2
        labels.width = Math.max(1, Math.round(rect.width * labelScale))
        labels.height = Math.max(1, Math.round(rect.height * labelScale))
        const style = getComputedStyle(buttons[0])
        labelContext.setTransform(labelScale, 0, 0, labelScale, 0, 0)
        labelContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        labelContext.textAlign = 'center'
        labelContext.shadowColor = 'rgba(20, 12, 23, .65)'
        labelContext.shadowOffsetY = labelScale
        labelContext.shadowBlur = 4 * labelScale
        const metrics = labelContext.measureText('1234')
        const baseline = (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
        buttons.forEach((button, index) => {
          labelContext.fillStyle = index === selected ? '#fff' : 'rgba(255,255,255,.83)'
          labelContext.fillText(button.textContent ?? '', tabCenter(index), baseline)
        })
        pill.setUnderlay(labels)
        labelKey = key
      }
    }
    nav.toggleAttribute('data-canvas-labels', labelContext !== null)
    pill.frost = {
      offsetX: center - rect.width / 2,
      width: buttons[0].offsetWidth - 2,
      height: buttons[0].offsetHeight - 2,
      opacity: 1 - amount,
    }
    pill.opacity = amount
    pill.shape.scaleRatio = tuning.refraction
    pill.shape.bezelWidth = tuning.bezel
    pill.shape.glassThickness = tuning.thickness
    pill.shape.magnifyingScale = tuning.magnification * dpr
    pill.shape.chromaticAberration = tuning.colorFringe > 0
    pill.shape.chromaticStrength = tuning.colorFringe
    pill.shape.specularOpacity = tuning.rimLight
    pill.shape.specularThickness = tuning.rimWidth
    pill.shape.centerX = (x + center) / viewport.width
    pill.shape.centerY = bar.centerY
    pill.shape.rectWidth = width
    pill.shape.rectHeight = height
    pill.shape.rectRadius = Math.min(pill.shape.rectWidth, pill.shape.rectHeight) / 2
    renderer.render()
  }

  draw()
  nav.dataset.glass = 'native'
  renderMode.value = 'WebGPU · image texture'

  if (requestedRenderer === 'webgpu' || !renderer.isHTMLInCanvasSupported) return

  const scene = document.createElement('div')
  scene.className = 'scene-capture'
  const image = backdrop.cloneNode() as HTMLImageElement
  image.src = wallpaperUrl
  try {
    await image.decode()
  } catch {
    return
  }
  if (!deviceAvailable) return
  scene.append(image)

  let restoringImage = false
  async function restoreWallpaper() {
    if (!deviceAvailable || restoringImage) return
    restoringImage = true
    switchingBackground = true
    await renderer.setImageBackground(wallpaperUrl)
    if (!deviceAvailable) return
    switchingBackground = false
    renderMode.value = 'WebGPU · image texture'
    draw()
  }

  switchingBackground = true
  const usingCanvasContent = await renderer.setDrawableBackground(scene, {
    redraw: update,
    onFailure: () => { void restoreWallpaper().catch(showCssFrost) },
    verifyVisiblePixels: true,
  })
  if (!deviceAvailable) return
  if (usingCanvasContent) {
    switchingBackground = false
    renderMode.value = 'WebGPU + HTML-in-Canvas'
    draw()
  } else {
    await restoreWallpaper()
  }
}

function showCssFrost() {
  drawGlass = undefined
  delete nav.dataset.glass
  renderMode.value = 'CSS frosted glass'
}

if (requestedRenderer !== 'css') void startGlass().catch(showCssFrost)
