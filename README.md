# Glass Effect WebGPU

A real-time liquid glass effect renderer built with WebGPU and HTML-in-Canvas. Features realistic refraction, specular highlights, progressive blur, live DOM backgrounds, and interactive liquid animations.

https://github.com/user-attachments/assets/781efc76-c91e-4f8a-b9f6-da7a2773e194

[Live demo](https://jeantimex.github.io/glass-effect-webgpu/)

## Features

- **Liquid Glass Effect**: Realistic glass refraction with customizable thickness and bezel
- **Multiple Presets**: Circle, Rectangle, Switch, Slider, Split Menu, Player Controls
- **Circle Preset Strategies**: Add multiple circles and choose between stacked composition or same-layer merging
- **Interactive Animations**: Spring-based liquid deformation on press/drag
- **Per-element Independence**: Each element in multi-item presets (Player Controls, Split Menu) animates independently
- **Background Options**: Grid pattern, images, video, or live HTML content
- **Customizable**: Extensive controls for refraction, blur, shadow, specular, and more

## Technical Notes

- **WebGPU shader pipeline**: The liquid glass surface is rendered in WGSL with refraction, blur, specular highlights, and shadowing controlled by a shared uniform buffer.
- **Interactive deformation**: Press, drag, and release states drive spring-based liquid motion so the surface can squash, stretch, and settle naturally.
- **Template backgrounds**: Article, banner, CSS animation, and video backgrounds are all routed through the same renderer so they can be sampled consistently by the glass shader.
- **HTML-in-Canvas path**: Live DOM backgrounds are uploaded as WebGPU textures on canvas paint events. Browsers without the native upload API use `html2canvas` for a static capture.
- **Preset-driven UI**: Each control preset updates the same glass parameters, which keeps the preview, sliders, and displacement map in sync.

## Circle Preset Strategies

Circle Lens supports adding multiple circles and choosing how they are composed.

- **Stack**: each new circle is rendered after the previous one, so later circles can use the earlier composed result as their background.
- **Merge**: all circles share the same layer and are blended together with a smooth union.
- **Per-circle interaction**: each circle can be dragged independently, and the active circle drives the liquid deformation while the others stay rigid.

https://github.com/user-attachments/assets/522279bb-5a83-4dd1-95b4-32980417bbcf

## HTML-in-Canvas Integration

Chrome and Edge 157+ support the native [HTML-in-Canvas WebGPU API](https://developer.chrome.com/docs/web-platform/html-in-canvas/webgpu) by default.

The renderer sets `content="drawable"` on the canvas and marks its background element as `drawable`. On each `paint` event, `GPUQueue.drawElementImageToTexture()` uploads the current DOM pixels for the glass shader. Geometry synchronization keeps hit-testing aligned with the rendered background.

Select **HTML-in-Canvas** in the Background menu to try the article. You can select text outside the lens and drag the lens over the article. **CSS Animation** demonstrates a background that updates as the DOM repaints.

Older Chromium builds with the experimental WebGPU API can use the legacy upload method. Other WebGPU-capable browsers use [html2canvas](https://html2canvas.hertzen.com/) for a static capture, which omits live updates and text selection.

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Browser Requirements

- WebGPU support (Chrome 113+, Edge 113+, Firefox behind flag)
- For native HTML-in-Canvas: Chrome or Edge 157+

## References

- [HTML-in-Canvas in Chrome](https://developer.chrome.com/blog/html-in-canvas)
- [HTML-in-Canvas in Edge](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/release-notes/157#html-in-canvas)
- [WICG HTML-in-Canvas Spec](https://wicg.github.io/html-in-canvas/)
- [WebGPU Fundamentals](https://webgpufundamentals.org/)
- [Liquid Glass CSS/SVG inspiration](https://kube.io/blog/liquid-glass-css-svg/#magnifying-glass)

## License

MIT
