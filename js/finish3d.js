// What a smooth style does to the whole picture once the stage has drawn it: soft shade where things meet, glow round what is brightest,
// and richer colour. `finish` is a style's, from js/styles3d.js.
class Finish {
  constructor(renderer, camera, look) {
    const { shade, bloom, exposure, saturation, contrast } = look, { EffectComposer, RenderPass, EffectPass, N8AOPostPass, BloomEffect, HueSaturationEffect, BrightnessContrastEffect, FXAAEffect } = FINISH;
    renderer.toneMappingExposure = exposure;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    const empty = new THREE.Scene(), effects = [
      new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.75, luminanceSmoothing: 0.3, intensity: bloom, radius: 0.75 }),
      (this.colors = new HueSaturationEffect({ saturation })), (this.contrast = new BrightnessContrastEffect({ contrast })),
    ];
    this.composer.addPass(new RenderPass(empty, camera));
    this.shade = new N8AOPostPass(empty, camera);
    Object.assign(this.shade.configuration, { aoRadius: 1.4, distanceFalloff: 0.6, intensity: shade, gammaCorrection: false, halfRes: true, color: new THREE.Color('#0c1420') });
    this.shade.setQualityMode('Performance');
    this.composer.addPass(this.shade);
    this.composer.addPass(new EffectPass(camera, ...effects));
    this.composer.addPass(new EffectPass(camera, new FXAAEffect()));
    Object.assign(this, { camera, look });
  }
  // For a new arena's scene, once its camera is set.
  begin(scene) {
    this.composer.setMainScene(scene);
    this.composer.setMainCamera(this.camera);
    Object.assign(this.shade, { scene, camera: this.camera });
  }
  // Where the scene itself is drawn, which decides how its shaders are built.
  get canvas() { return this.composer.inputBuffer; }
  resize(width, height) { this.composer.setSize(width, height); }
  // Shade would trace whoever the mist or the dark hides, and the rest would change how dark the dark is, so all but the glow fades as those come.
  draw({ mist, dark }) {
    const clear = (1 - mist.value) * (1 - dark.value);
    this.colors.saturation = this.look.saturation * clear;
    this.contrast.contrast = this.look.contrast * clear;
    this.shade.configuration.intensity = this.look.shade * clear;
    this.composer.render(0);
  }
  // Hands the renderer back as it was, for a style without a finish.
  end() { this.composer.dispose(); Object.assign(this.composer.getRenderer(), { autoClear: true, toneMappingExposure: 1 }); }
}
