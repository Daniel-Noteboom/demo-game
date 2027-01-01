// What a smooth style does to the whole picture once the stage has drawn it: soft shade where things meet, glow round what is brightest,
// and richer colour. `finish` is a style's, from js/styles3d.js.
class Finish {
  constructor(renderer, camera, look, uniforms) {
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
    const thorough = this.shade.renderTransparency.bind(this.shade);
    this.shade.renderTransparency = (to) => { uniforms.shapeOnly.value = 1; this.outline(to, thorough); uniforms.shapeOnly.value = 0; };
    this.composer.addPass(this.shade);
    this.composer.addPass(new EffectPass(camera, ...effects));
    this.composer.addPass(new EffectPass(camera, new FXAAEffect()));
    Object.assign(this, { renderer, camera, look, uniforms });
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
    this.shade.enabled = clear > 0;
    this.composer.render(0);
  }
  // The shade must not fall on water or marks as it does on the ground beneath, so its pass draws whatever is see-through once more, to learn how much so.
  // By itself it goes through the whole scene twice at full size. People are see-through only while they fade, and for the rest half the size will do.
  outline(renderer, thorough) {
    const { shade, camera, uniforms: { size } } = this, { scene, transparencyRenderTargetDWFalse: seen, transparencyRenderTargetDWTrue: fading, depthCopyPass } = shade;
    const half = [shade.width, shade.height].map((v) => Math.ceil(v / 2)), { background } = scene, { mask } = camera.layers, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    let fades = false;
    scene.traverseVisible(({ material, layers }) => {
      if (!material || !material.transparent) return;
      if (!material.depthWrite) layers.enable(SEE_THROUGH); else if (material.opacity < 1) fades = true;
    });
    if (seen.width !== half[0] || seen.height !== half[1]) { seen.texture.magFilter = THREE.LinearFilter; seen.setSize(...half); this.solid = null; }
    size.value.multiplyScalar(0.5); // what is drawn in dots across
    if (fades) { thorough(renderer); this.solid = null; } else {
      if (this.solid !== fading) { renderer.setRenderTarget(fading); renderer.setClearColor(0x000000, 1); renderer.clear(); this.solid = fading; } // nobody fades
      renderer.setRenderTarget(seen);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      depthCopyPass.material.uniforms.depthTexture.value = shade.depthTexture;
      depthCopyPass.render(renderer);
      scene.background = null;
      camera.layers.set(SEE_THROUGH);
      renderer.render(scene, camera);
      Object.assign(scene, { background });
      camera.layers.mask = mask;
      renderer.setClearColor(color, alpha);
    }
    size.value.multiplyScalar(2);
  }
  // Hands the renderer back as it was, for a style without a finish.
  end() { this.composer.dispose(); Object.assign(this.composer.getRenderer(), { autoClear: true, toneMappingExposure: 1 }); }
}
