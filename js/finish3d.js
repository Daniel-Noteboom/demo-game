// What a smooth style does to the whole picture once the stage has drawn it: soft shade where things meet, glow round what is brightest,
// colour, and for a comic, flat bands of light and lines of ink. `finish` is a style's, from js/styles3d.js.
class Finish {
  constructor(renderer, camera, look) {
    const { shade, bloom, exposure, saturation, contrast, ink, bands } = look, { EffectComposer, RenderPass, EffectPass, N8AOPostPass, BloomEffect, HueSaturationEffect, BrightnessContrastEffect, FXAAEffect } = FINISH;
    renderer.toneMappingExposure = exposure;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    const empty = new THREE.Scene(), effects = [
      new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.75, luminanceSmoothing: 0.3, intensity: bloom, radius: 0.75 }),
      (this.colors = new HueSaturationEffect({ saturation })), (this.contrast = new BrightnessContrastEffect({ contrast })),
    ];
    if (ink) effects.push(this.comic = Finish.comic(ink, bands));
    this.composer.addPass(new RenderPass(empty, camera));
    if (shade) {
      this.shade = new N8AOPostPass(empty, camera);
      Object.assign(this.shade.configuration, { aoRadius: 1.4, distanceFalloff: 0.6, intensity: shade, gammaCorrection: false, halfRes: true, color: new THREE.Color('#0c1420') });
      this.shade.setQualityMode('Performance');
      this.composer.addPass(this.shade);
    }
    this.composer.addPass(new EffectPass(camera, ...effects));
    this.composer.addPass(new EffectPass(camera, new FXAAEffect()));
    Object.assign(this, { camera, look });
  }
  // Ink runs where one thing stands well in front of another, and fades out with distance, where leaves would turn black.
  static comic(ink, bands) {
    return new FINISH.Effect('Comic', `
      uniform float clear;
      float awayAt(vec2 at) { return -getViewZ(readDepth(at)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float away = awayAt(uv), light = sqrt(dot(inputColor.rgb, vec3(0.2126, 0.7152, 0.0722))), step_ = light * ${bands.toFixed(1)};
        float flatLight = (floor(step_) + smoothstep(0.4, 0.6, fract(step_))) / ${bands.toFixed(1)}, lit = mix(light, max(flatLight, 0.06), 0.7 * clear) / max(light, 0.001);
        vec2 thick = texelSize * clamp(resolution.y / 380.0, 1.0, 4.0);
        float jump = max(awayAt(uv + vec2(thick.x, 0.0)) + awayAt(uv - vec2(thick.x, 0.0)), awayAt(uv + vec2(0.0, thick.y)) + awayAt(uv - vec2(0.0, thick.y))) - 2.0 * away;
        float line = smoothstep(0.06, 0.14, jump / max(away, 0.5)) * (1.0 - smoothstep(9.0, 26.0, away));
        outputColor = vec4(mix(inputColor.rgb * lit * lit, vec3(0.012, 0.01, 0.02), line * clear * ${ink.toFixed(2)}), inputColor.a);
      }`, { attributes: FINISH.EffectAttribute.DEPTH, uniforms: new Map([['clear', new THREE.Uniform(0)]]) });
  }
  // For a new arena's scene, once its camera is set.
  begin(scene) {
    this.composer.setMainScene(scene);
    this.composer.setMainCamera(this.camera);
    if (this.shade) Object.assign(this.shade, { scene, camera: this.camera });
  }
  // Where the scene itself is drawn, which decides how its shaders are built.
  get canvas() { return this.composer.inputBuffer; }
  resize(width, height) { this.composer.setSize(width, height); }
  // Shade and ink would trace whoever the mist or the dark hides, and the rest would change how dark the dark is, so all but the glow fades as those come.
  draw({ mist, dark }) {
    const clear = (1 - mist.value) * (1 - dark.value);
    this.colors.saturation = this.look.saturation * clear;
    this.contrast.contrast = this.look.contrast * clear;
    if (this.shade) this.shade.configuration.intensity = this.look.shade * clear;
    if (this.comic) this.comic.uniforms.get('clear').value = clear;
    this.composer.render(0);
  }
  // Hands the renderer back as it was, for a style without a finish.
  end() { this.composer.dispose(); Object.assign(this.composer.getRenderer(), { autoClear: true, toneMappingExposure: 1 }); }
}
