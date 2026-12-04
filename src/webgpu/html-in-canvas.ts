type DrawableCanvas = HTMLCanvasElement & {
  requestPaint?: () => void
  updateElementGeometry?: (element: HTMLElement, geometry: { canvasTransform: DOMMatrix }) => void
}

type ElementTextureQueue = GPUQueue & {
  drawElementImageToTexture?: (
    source: { source: HTMLElement },
    destination: GPUImageCopyTextureTagged & { size: GPUExtent3D }
  ) => void
  copyElementImageToTexture?: (
    source: HTMLElement,
    width: number,
    height: number,
    destination: GPUImageCopyTextureTagged
  ) => void
}

export type HTMLInCanvasMode = 'drawable' | 'legacy'

export function detectHTMLInCanvasMode(canvas: HTMLCanvasElement, queue: GPUQueue): HTMLInCanvasMode | null {
  const elementQueue = queue as ElementTextureQueue
  if ('content' in canvas && typeof elementQueue.drawElementImageToTexture === 'function') return 'drawable'
  if ('layoutSubtree' in canvas && typeof elementQueue.copyElementImageToTexture === 'function') return 'legacy'
  return null
}

export function attachDrawableElement(canvas: HTMLCanvasElement, element: HTMLElement, mode: HTMLInCanvasMode): void {
  if (mode === 'drawable') {
    canvas.setAttribute('content', 'drawable')
    element.setAttribute('drawable', '')
  } else {
    canvas.setAttribute('layoutsubtree', '')
  }
  canvas.appendChild(element)
  requestCanvasPaint(canvas)
}

export function requestCanvasPaint(canvas: DrawableCanvas): void {
  canvas.requestPaint?.()
}

export function uploadDrawableElement(
  queue: GPUQueue,
  element: HTMLElement,
  texture: GPUTexture,
  mode: HTMLInCanvasMode
): void {
  const elementQueue = queue as ElementTextureQueue
  const { width, height } = texture
  if (mode === 'drawable') {
    elementQueue.drawElementImageToTexture!({ source: element }, { texture, size: { width, height } })
  } else {
    elementQueue.copyElementImageToTexture!(element, width, height, { texture })
  }
}

export function alignDrawableElement(canvas: DrawableCanvas, element: HTMLElement): void {
  canvas.updateElementGeometry?.(element, { canvasTransform: new DOMMatrix() })
}
