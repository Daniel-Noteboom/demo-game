// The stage the 3D view plays on: one three.js canvas beneath Phaser's, the light on it, and the tools for drawing many small things at once.
// Everything here takes places in the arena's pixels, and turns them into the stage's units (see UNIT in js/models.js).

// The dark and the mist hide the same things here as they do in 2D. This is worked out for each dot on screen from where it stands.
const MAX_LAMPS = 12, MAX_CUTS = 10, MAX_FIRES = 3;
// How well lamps light each spot, worked out once a frame on a coarse grid round the camera. Asking every lamp again for each dot on screen halved the speed at night.
const LAMP_MAP = { dots: 128, span: 64 }; // the grid, and how many units across it covers
const FIRELIGHT = { color: '#ff9340', reach: 9, decay: 1.6 };
// The finish of a smooth style works on amounts of light. The dark, the mist and the marks are still mixed as colours, just as in the classic style, or
// they'd hide more or less than there: shownAs() gives the colour of some light, and lightOf() goes back.
const SHOWN = `
    #ifdef FINISHED
      vec3 shownAs(vec3 light) { return sRGBTransferOETF(vec4(max(light, 0.0), 1.0)).rgb; }
      vec3 lightOf(vec3 color) { return sRGBTransferEOTF(vec4(max(color, 0.0), 1.0)).rgb; }
    #else
      vec3 shownAs(vec3 light) { return light; }
      vec3 lightOf(vec3 color) { return color; }
    #endif`;
const VEIL = {
  uniforms: () => ({
    time: { value: 0 },
    lampMap: { value: null },
    lampFrom: { value: new THREE.Vector2() }, // the grid's near corner
    fires: { value: Array.from({ length: MAX_FIRES }, () => new THREE.Vector4()) }, // where the camera sees each, and how strong
    fireCount: { value: 0 },
    dark: { value: 0 },
    mist: { value: 0 },
    wind: { value: 0 }, // from 0 on an ordinary day to 1 in a storm
    clouds: { value: 0 }, // how strongly their shadows cross the land: none at night or under a grey sky
    you: { value: new THREE.Vector2() },
    size: { value: new THREE.Vector2(1, 1) },
    cuts: { value: Array.from({ length: MAX_CUTS }, () => new THREE.Vector4()) }, // on-screen x, y, reach and depth of whoever mustn't be hidden by leaves
    cutCount: { value: 0 },
    haze: { value: new THREE.Vector2() }, // how far off the land starts to fade into the sky and is gone, in units; none while both are 0
    hazeColor: { value: new THREE.Color() },
    sunWay: { value: new THREE.Vector3(0, 1, 0) }, // towards the sun
    sunGlow: { value: new THREE.Color(0, 0, 0) }, // what shines through leaves and haze; nothing in the classic style
    eye: { value: new THREE.Vector3() },
    snow: { value: 0 }, // 1 while it lies, for whatever stands SNOWED
    inPond: { value: 0 }, // 1 while you wade, for the rings round you
    chances: { value: null }, // two random numbers for each square of the water's pattern
    shapeOnly: { value: 0 }, // 1 while the finish asks only how see-through things are
  }),
  vertex: `
    uniform float time, wind; uniform vec2 you; varying vec3 vPlace;
    vec3 swayed(vec3 at, float height) {
      #ifdef SWAY
        at.xz += vec2(sin(time * 0.9 + at.x * 0.7 + at.z), cos(time * 0.7 + at.x)) * height * 0.012 * (1.0 + 2.5 * wind);
        at.x += sin(time * 3.1 + at.z) * height * 0.02 * wind;
      #endif
      #ifdef BLADES
        float bend = height * height;
        at.x += bend * 0.14 * (sin(time * 1.7 + at.x * 0.8 + at.z * 0.5) + 0.4 + wind * (1.6 + sin(time * 4.3 + at.x)));
        vec2 away = at.xz - you; float near = 1.0 - smoothstep(0.2, 1.1, length(away));
        at.xz += normalize(away + 0.001) * near * height * 0.6; at.y -= near * height * 0.35;
      #endif
      return at;
    }`,
  fragment: `${SHOWN}
    uniform vec3 sunWay, sunGlow, eye; uniform float time, dark, mist, wind, clouds, snow; uniform vec2 you, size, haze; uniform vec3 hazeColor; uniform sampler2D lampMap; uniform vec2 lampFrom; uniform vec4 cuts[${MAX_CUTS}]; uniform int cutCount; varying vec3 vPlace;
    float lampAt(vec2 at) { return dark > 0.0 ? texture2D(lampMap, (at - lampFrom) / ${LAMP_MAP.span.toFixed(1)}).r : 0.0; }
    float cloudAt(vec2 at) {
      vec2 p = at * 0.085 + vec2(time * 0.035, time * 0.02); p += 0.7 * sin(p.yx * 1.9 + 1.3);
      return smoothstep(0.1, 0.75, sin(p.x) * sin(p.y * 1.2) + 0.25 * sin(p.x * 2.7 + p.y * 1.6));
    }
    vec3 veiled(vec3 color) {
      if (clouds > 0.0) color *= 1.0 - clouds * cloudAt(vPlace.xz) * vec3(0.26, 0.23, 0.17);
      float far = distance(vPlace.xz, you), d = far / MIST;
      if (haze.y > 0.0) {
        vec3 air = hazeColor;
        #ifdef FINISHED
          air = shownAs(lightOf(air) + sunGlow * pow(max(0.0, dot(normalize(vPlace - eye), sunWay)), 4.0));
        #endif
        color = mix(color, air, smoothstep(haze.x, haze.y, far));
      }
      color = mix(color, vec3(0.776, 0.808, 0.816) * (1.0 - 0.5 * wind), 0.9 * mist * (d < 0.45 ? 0.12 * d / 0.45 : 0.12 + 0.88 * min(1.0, (d - 0.45) / 0.55)));
      return mix(color, vec3(0.016, 0.027, 0.1), dark * (1.0 - lampAt(vPlace.xz)));
    }
    void cutAway() {
      float open = 0.0; // the grain is worked out once, and only where something is cut
      for (int i = 0; i < cutCount; i++) {
        vec2 off = (gl_FragCoord.xy - cuts[i].xy) / cuts[i].z;
        open = max(open, step(gl_FragCoord.z, cuts[i].w) * (1.0 - dot(off, off)));
      }
      if (open > 0.0 && sqrt(1.0 - open) < 0.75 + 0.25 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;
    }`,
  // Light from the nearest fires, added to the sun's. three.js's own lamps cost as much with no fire lit as with three.
  firelight: () => `
    uniform vec4 fires[${MAX_FIRES}]; uniform int fireCount;
    vec3 firelight(vec3 at, vec3 normal) {
      float lit = 0.0;
      for (int i = 0; i < fireCount; i++) {
        vec3 to = fires[i].xyz - at; float d = length(to), edge = clamp(1.0 - pow(d / ${FIRELIGHT.reach.toFixed(1)}, 4.0), 0.0, 1.0);
        lit += fires[i].w * max(0.0, dot(normal, to / d)) * edge * edge / max(pow(d, ${FIRELIGHT.decay.toFixed(1)}), 0.01);
      }
      return lit * vec3(${new THREE.Color(FIRELIGHT.color).toArray().map((v) => v.toFixed(4)).join()});
    }`,
};

// What the camera and the shadows tell apart, as three.js layers: what stands still, what moves (anything else), and the lights alone. SEE_THROUGH is for js/finish3d.js.
const STILL = 1, MOVING = 2, LIGHTS = 3, SEE_THROUGH = 4;
// How far from the middle shadows reach, in units, how many dots across they are, and how far you walk before those of the land are drawn again.
const SHADOWS = { reach: 19.75, dots: 2128, step: 1 };

// How finely to draw, from 1 (every dot of the screen) down to half as many each way, so that play stays smooth on any graphics card.
// It drops a step as soon as frames come slowly, and tries the next one up again after a while, waiting longer each time that fails.
class Fineness {
  static STEPS = [1, 0.875, 0.75, 0.625, 0.5];
  static SLOW = 19.5; // ms a frame, on average: below about 51 a second
  static SMOOTH = 17.6;
  // `wait` is how long to run smoothly before trying finer, in ms. `floor` is the pace that no sharpness betters, once found: a slow screen, a slow processor, or a browser saving power.
  constructor() { Object.assign(this, { step: 0, frames: 0, spent: 0, floor: 0, smooth: 0, wait: 8000, first: null }); }
  get share() { return Fineness.STEPS[this.step]; }
  // Call with the time since the last frame. A long gap is a pause or another tab, not the graphics card.
  frame(ms) {
    if (ms > 250) return;
    this.frames += 1; this.spent += ms;
    if (this.spent < 700) return;
    const pace = this.spent / this.frames, over = this.spent;
    this.frames = this.spent = 0;
    if (pace < this.floor * 0.85) this.floor = 0; // whatever held it back has gone
    if (pace > Math.max(Fineness.SLOW, this.floor * 1.15)) this.coarser(pace);
    else {
      this.first = null;
      this.smooth = pace < Math.max(Fineness.SMOOTH, this.floor * 1.05) ? this.smooth + over : 0;
      if (this.step && this.smooth > this.wait) { this.step -= 1; this.smooth = 0; this.tried = true; }
    }
  }
  coarser(pace) {
    this.first = this.first || { step: this.step, pace };
    if (this.tried && this.smooth < 5000) this.wait = Math.min(this.wait * 2, 120000); // finer was too much
    this.tried = false;
    this.smooth = 0;
    if (this.step < Fineness.STEPS.length - 1) { this.step += 1; return; }
    this.floor = pace;
    if (pace > this.first.pace * 0.9) Object.assign(this, { step: this.first.step, first: null }); // no help, so it isn't the card
  }
}

class Stage {
  // One for the whole visit: browsers allow only a few 3D canvases, and are slow to make them.
  // A finish smooths edges itself, so its canvas doesn't: that took as long as any of the finish's own steps, and much of the graphics card's memory.
  static open(style) {
    const antialias = !style.finish;
    if (this.only && this.only.antialias !== antialias) { this.only.retire(); this.only = null; }
    this.only = this.only || new Stage(antialias);
    this.only.dress(style);
    return this.only;
  }

  constructor(antialias) {
    this.antialias = antialias;
    this.renderer = new THREE.WebGLRenderer({ antialias });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false; // see castShadows
    const clear = this.renderer.clear.bind(this.renderer);
    this.renderer.clear = (...what) => { if (this.reuses && this.renderer.getRenderTarget() === this.sun.shadow.map) this.copyShadows(this.stillShadows, this.sun.shadow.map); else clear(...what); };
    this.onlyLights = new THREE.Camera();
    this.onlyLights.layers.set(LIGHTS);
    this.canvas = this.renderer.domElement;
    Object.assign(this.canvas.style, { position: 'absolute', pointerEvents: 'none', display: 'none' });
    this.uniforms = VEIL.uniforms();
    this.groundAt = () => 0; // how high the ground is at a spot; the view knows
    this.lamps = []; // { x, z, r }, in units
    this.lampMap = new THREE.DataTexture(new Uint8Array(LAMP_MAP.dots ** 2), LAMP_MAP.dots, LAMP_MAP.dots, THREE.RedFormat);
    Object.assign(this.lampMap, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 });
    this.uniforms.lampMap.value = this.lampMap;
    const chances = new Uint8Array(256 * 256 * 4).map(() => Math.random() * 256);
    this.uniforms.chances.value = Object.assign(new THREE.DataTexture(chances, 256, 256), { needsUpdate: true });
    this.fireSpot = new THREE.Vector3();
    this.fineness = new Fineness();
    this.fires = []; // { at, power }: at most MAX_FIRES
    this.camera = new THREE.PerspectiveCamera(28, CFG.WIDTH / CFG.HEIGHT); // each lens in js/cameras3d.js sets its own angle
    this.camera.layers.enable(STILL);
  }
  // Gives its canvas up, for one of the other kind.
  retire() {
    if (this.finish) this.finish.end();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
  // Everything on the stage is made in one style, from js/styles3d.js, until the next arena.
  dress(style) {
    if (style === this.style) return;
    if (this.style) { [...Object.values(this.materials), ...Object.values(this.plants)].forEach((material) => material.dispose()); if (this.finish) this.finish.end(); }
    this.style = carving = style;
    this.finish = style.finish && new Finish(this.renderer, this.camera, style.finish, this.uniforms);
    this.place = null; // so that the finish gets its size
    this.materials = {
      solid: this.material(),
      ...Object.fromEntries(Object.entries({
        opening: { defines: { CUT: 1 } }, standing: {}, swaying: { defines: { SWAY: 1, CUT: 1 } }, blades: { defines: { BLADES: 1 } }, doubled: { side: THREE.DoubleSide }, doubledTop: { side: THREE.DoubleSide, defines: { CUT: 1 } },
      }).map(([name, { defines, ...options }]) => [name, this.material({ ...options, defines: { ...defines, SNOWED: 1 } })])),
    };
    this.plants = {}; // by picture, for the smooth style
  }

  // Beneath the game's own canvas while an arena is on, and empty of the last one.
  begin(game, { fov, near, far, haze = [0, 0] }) {
    this.game = game;
    Object.assign(this.camera, { fov, near, far }).updateProjectionMatrix();
    this.uniforms.haze.value.set(...haze);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#101c12');
    this.sky = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(SHADOWS.dots);
    Object.assign(this.sun.shadow, { bias: -0.0006, normalBias: 0.03 });
    Object.assign(this.sun.shadow.camera, { left: -SHADOWS.reach, right: SHADOWS.reach, top: SHADOWS.reach, bottom: -SHADOWS.reach, near: 1, far: 70 });
    [this.sky, this.sun].forEach((light) => { light.layers.enable(LIGHTS); light.layers.enable(SEE_THROUGH); });
    this.sunDue = true;
    this.scene.add(this.sky, this.sun, this.sun.target);
    if (this.finish) this.finish.begin(this.scene);
    game.canvas.parentNode.prepend(this.canvas);
    this.canvas.style.display = '';
    game.canvas.style.background = 'radial-gradient(circle closest-side, transparent 70%, rgba(0, 0, 0, 0.38) 186%)'; // the HUD's vignette, between the two canvases
    this.onRender = (renderer) => { if (renderer) this.render(); }; // none when a test steps the game without drawing
    game.events.on('prerender', this.onRender);
  }
  // For a camera that sees the horizon: the colour the land fades into, deepening overhead, under the same mist and dark.
  addSky() {
    const geometry = new THREE.SphereGeometry(100, 24, 12), material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.uniforms,
      defines: this.defines(),
      vertexShader: 'varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${SHOWN}
        uniform vec3 hazeColor, sunWay, sunGlow; uniform float mist, dark, wind; varying vec3 vWay;
        void main() {
          vec3 color = hazeColor * mix(vec3(1.0), vec3(0.5, 0.68, 0.92), smoothstep(0.05, 0.6, vWay.y));
          #ifdef FINISHED
            float toSun = max(0.0, dot(normalize(vWay), sunWay));
            color = shownAs(lightOf(color) + sunGlow * (pow(toSun, 4.0) * 0.6 + pow(toSun, 40.0) * 0.9 + smoothstep(0.9985, 0.9992, toSun) * 14.0));
          #endif
          gl_FragColor = vec4(lightOf(mix(mix(color, vec3(0.776, 0.808, 0.816) * (1.0 - 0.5 * wind), 0.9 * mist), vec3(0.016, 0.027, 0.1), dark)), 1.0);
        }`,
    });
    const sky = new THREE.Mesh(geometry, material);
    Object.assign(sky, { frustumCulled: false, renderOrder: -1 });
    sky.userData.own = [geometry, material];
    this.scene.add(sky);
    return sky;
  }
  addStars(sky) {
    const at = [], spot = new THREE.Vector3(), rnd = chance(7);
    while (at.length < 2100) { spot.set(rnd.between(-1, 1), rnd.between(0.05, 1), rnd.between(-1, 1)); if (spot.length() < 1) at.push(...spot.setLength(95).toArray()); }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const material = new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.6, transparent: true, depthWrite: false, toneMapped: false }), stars = new THREE.Points(geometry, material);
    stars.frustumCulled = false;
    stars.userData.own = [geometry, material];
    sky.add(stars);
    return stars;
  }
  end() {
    this.game.events.off('prerender', this.onRender);
    this.canvas.style.display = 'none';
    this.game.canvas.style.background = '';
    this.scene.traverse((o) => o.userData.own && o.userData.own.forEach((thing) => thing.dispose()));
    this.sun.dispose();
  }

  // Shadows reach this many times farther than usual, for when the camera pulls back.
  widenShadows(times) {
    const { camera } = this.sun.shadow, side = SHADOWS.reach * times;
    if (camera.right === side) return;
    Object.assign(camera, { left: -side, right: side, top: side, bottom: -side, far: 70 * times });
    camera.updateProjectionMatrix();
    this.landChanged = true;
  }
  // Where the sun stands from the middle of the picture. What stands still keeps its shadows until the land is laid out again, a few times a second, or you've walked a step of SHADOWS.step,
  // so the sun waits for that too: it moves less than one dot of shadow in between.
  moveSun(way, middle, times) {
    const { target, position } = this.sun, step = SHADOWS.step * times, snap = (v) => Math.round(v / step) * step, x = snap(middle.x), z = snap(middle.z);
    if (!this.sunDue && target.position.x === x && target.position.z === z) return;
    this.sunDue = false;
    target.position.set(x, 0, z);
    position.copy(way).multiplyScalar(times).add(target.position);
    this.landChanged = true;
  }
  // Leaves cast most of the shadows and cost the most, and they stand still: they're kept, and only those of whatever moves are drawn on top in each frame.
  castShadows() {
    const { renderer, sun: { shadow } } = this, { layers } = shadow.camera;
    if (this.landChanged) {
      this.landChanged = false;
      this.reuses = false;
      layers.set(STILL);
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(this.finish ? this.finish.canvas : null);
      renderer.render(this.scene, this.onlyLights);
      renderer.setRenderTarget(null);
      if (!this.stillShadows) renderer.initRenderTarget(this.stillShadows = shadow.map.clone());
      this.copyShadows(shadow.map, this.stillShadows);
      this.reuses = true; // instead of clearing them: see the constructor
    }
    layers.set(MOVING); layers.enable(0);
    renderer.shadowMap.needsUpdate = true; // as the scene is drawn
  }

  copyShadows(from, to) {
    const { renderer: { state, properties }, renderer } = this, gl = renderer.getContext(), frame = (target) => properties.get(target).__webglFramebuffer, { width, height } = from;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, frame(from));
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame(to));
    state.buffers.depth.setMask(true);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }

  // Draws only if something changed, so a paused game leaves the graphics card alone.
  render() {
    const { offsetWidth: w, offsetHeight: h, offsetLeft: left, offsetTop: top } = this.game.canvas, now = performance.now();
    this.fineness.frame(now - (this.drawnAt || now));
    this.drawnAt = now;
    const ratio = Math.min(devicePixelRatio, 2) * this.fineness.share;
    const place = [w, h, left, top, ratio].join();
    if (place !== this.place) {
      this.place = place;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h);
      Object.assign(this.canvas.style, { left: `${left}px`, top: `${top}px` });
      if (this.finish) this.finish.resize(w, h);
      this.renderer.getDrawingBufferSize(this.uniforms.size.value);
      this.changed = true;
    }
    if (!this.changed) return;
    this.changed = false;
    this.draw();
  }
  draw() {
    this.lightFires();
    this.castShadows();
    if (this.finish) { this.lightAir(); this.finish.draw(this.uniforms); } else this.renderer.render(this.scene, this.camera);
  }
  // Builds the shaders for all that's on the stage, so that the first sight of something doesn't stop the game.
  prepare() {
    this.renderer.setRenderTarget(this.finish ? this.finish.canvas : null); // where it's drawn decides how they're built
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    if (!this.finish) return;
    // the shadows of bark and leaves, and the finish itself, are built only by drawing them
    const tree = ['tree0', 'tree0:top'].map((name) => new Copies(this, name));
    tree.forEach((copies) => copies.show([{ x: 0, y: 0 }]));
    this.draw();
    tree.forEach(({ mesh }) => { mesh.removeFromParent(); mesh.dispose(); });
  }
  lightAir() {
    const { uniforms: { sunWay, sunGlow, eye, dark }, sun, camera, style } = this;
    sunWay.value.subVectors(sun.position, sun.target.position).normalize();
    sunGlow.value.copy(sun.color).multiplyScalar(style.glow * sun.intensity * (1 - dark.value));
    eye.value.copy(camera.position);
  }

  // Lamps in the dark, at most MAX_LAMPS of { x, z, r }: full light close by, fading to none at r. `middle` is where the camera looks.
  setLamps(lamps, middle) {
    this.lamps = lamps;
    if (!lamps.length) return;
    const { dots, span } = LAMP_MAP, step = span / dots, { data } = this.lampMap.image, from = this.uniforms.lampFrom.value;
    from.set(Math.round((middle.x - span / 2) / step) * step, Math.round((middle.z - span / 2) / step) * step); // whole steps, or the edges would shimmer
    data.fill(0);
    lamps.forEach((lamp) => {
      const column = (v) => clamp(Math.floor((v - from.x) / step), 0, dots - 1), row = (v) => clamp(Math.floor((v - from.y) / step), 0, dots - 1);
      for (let j = row(lamp.z - lamp.r); j <= row(lamp.z + lamp.r); j++) {
        for (let i = column(lamp.x - lamp.r); i <= column(lamp.x + lamp.r); i++) {
          const lit = Stage.lampLight(Math.hypot(from.x + (i + 0.5) * step - lamp.x, from.y + (j + 0.5) * step - lamp.z) / lamp.r) * 255;
          if (lit > data[j * dots + i]) data[j * dots + i] = lit;
        }
      }
    });
    this.lampMap.needsUpdate = true;
  }
  forgetLamps() { this.lampMap.image.data.fill(0); this.lampMap.needsUpdate = true; }
  // How brightly a lamp lights a spot d of the way to the edge of its reach.
  static lampLight(d) { return d < 0.45 ? 1 - d / 3 : Math.max(0, 0.85 * (1 - (d - 0.45) / 0.55)); }
  lightFires() {
    const { fires, fireCount } = this.uniforms;
    fireCount.value = this.fires.length;
    this.fires.forEach(({ at, power }, i) => { const { x, y, z } = this.fireSpot.copy(at).applyMatrix4(this.camera.matrixWorldInverse); fires.value[i].set(x, y, z, power); });
  }

  defines(more = {}) { return this.finish ? { ...more, FINISHED: 1 } : more; }
  // A lit surface that the dark and the mist cover. SWAY moves in the wind, BLADES also parts around you, CUT opens where it would hide someone, and snow lies on what is SNOWED.
  // For the smooth style, LEAFY is lit alike from both sides and lets the sun through, GRAINY is soil and litter, and WOVEN shows threads in cloth.
  material({ defines = {}, ...options } = {}) { return this.veil(new THREE.MeshLambertMaterial({ vertexColors: true, ...options }), defines); }
  veil(material, defines = {}) {
    material.defines = this.defines(defines);
    const film = this.finish && material.toneMapped ? 'ACESFilmicToneMapping' : ''; // three.js does this itself only when drawing straight to the screen
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VEIL.vertex}`).replace('#include <project_vertex>', `
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        place = modelMatrix * place; place.xyz = swayed(place.xyz, max(0.0, place.y)); vPlace = place.xyz;
        vec4 mvPosition = viewMatrix * place; gl_Position = projectionMatrix * mvPosition;
        #ifdef NEARER
          vec4 nearer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, NEARER, 0.0)); gl_Position.z = nearer.z / nearer.w * gl_Position.w;
        #endif`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${film && '#include <tonemapping_pars_fragment>'}\n${VEIL.fragment.replace('MIST', ((CFG.MIST_SEE * 1.3) / UNIT).toFixed(3))}`)
        .replace('void main() {', `${VEIL.firelight()}\nvoid main() {`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (fireCount > 0) reflectedLight.directDiffuse += firelight(geometryPosition, geometryNormal) * BRDF_Lambert(diffuseColor.rgb);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef SNOWED\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), snow * 0.9 * smoothstep(0.25, 0.75, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));\n#endif')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n#ifdef CUT\ncutAway();\n#endif')
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\ngl_FragColor.rgb = shownAs(${film}(gl_FragColor.rgb));\n#ifdef RIPPLES\nrippled();\n#endif\ngl_FragColor.rgb = lightOf(veiled(gl_FragColor.rgb));`);
      if (defines.LEAFY) Stage.leafy(shader);
      if (defines.GRAINY) Stage.grainy(shader);
      if (defines.WOVEN) Stage.woven(shader);
      if (!defines.RIPPLES) return;
      // Each corner of the water's mesh says how near the bank it is, from 0 in the middle to 1, and which way.
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec2 shore;\nvarying vec2 vShore;\nvoid main() {\nvShore = shore;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', `
        varying vec2 vShore; uniform float inPond, shapeOnly; uniform sampler2D chances;
        // Near 1 along the borders between scattered, wandering points.
        float web(vec2 at) {
          vec2 cell = floor(at), part = fract(at); float first = 9.0, second = 9.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 next = vec2(float(x), float(y)), odd = texelFetch(chances, ivec2(cell + next) & 255, 0).rg;
            float d = length(next + 0.5 + 0.4 * sin(time * 0.7 + 6.283 * odd) - part);
            if (d < first) { second = first; first = d; } else second = min(second, d);
          }
          return 1.0 - smoothstep(0.0, 0.16, second - first);
        }
        float foamAt(vec2 p, float out_) {
          float lap = 0.012 * sin(atan(vShore.y, vShore.x) * 9.0 + time * 0.8) + 0.01 * sin(time * 1.3);
          return smoothstep(0.93 + lap, 0.965 + lap, out_) * (0.75 + 0.25 * sin(p.x * 3.1 + time) * sin(p.y * 3.7 - time * 0.8));
        }
        float waterAlpha(float out_, float foam) { return mix(0.94, 0.5, smoothstep(0.55, 1.0, out_)) + foam * 0.3; }
        void rippled() {
          vec2 p = vPlace.xz; float out_ = length(vShore), away = distance(p, you);
          float threads = web(p * 0.95 + 0.25 * sin(p.yx * 1.3 + time * 0.5)), fine = web(p * 1.9 + 7.0 - time * 0.08); // light bent by the surface: a net of bright threads
          float swell = 0.5 + 0.5 * sin(p.x * 0.9 + time * 0.6 + sin(p.y * 0.8)) * sin(p.y * 1.1 - time * 0.4);
          float rings = inPond * exp(-away * 1.3) * smoothstep(0.35, 0.6, away) * max(0.0, sin(away * 11.0 - time * 7.0));
          vec3 light = gl_FragColor.rgb / 0.45; // how brightly this hour and any shadow light it
          vec3 water = mix(vec3(0.05, 0.24, 0.33), vec3(0.19, 0.48, 0.49), smoothstep(0.25, 1.0, out_));
          water += vec3(0.42, 0.62, 0.62) * (threads * mix(0.16, 0.36, out_) + fine * 0.08) * (0.45 + 0.55 * swell) + vec3(0.9, 0.95, 1.0) * rings * 0.35;
          float foam = foamAt(p, out_);
          water = mix(water, vec3(0.86, 0.95, 0.94), foam * 0.6);
          gl_FragColor = vec4(water * clamp(light, 0.0, 1.35), waterAlpha(out_, foam));
        }
        void main() {
          if (shapeOnly > 0.0) { float out_ = length(vShore); gl_FragColor = vec4(0.0, 0.0, 0.0, waterAlpha(out_, foamAt(vPlace.xz, out_))); return; }`);
    };
    return material;
  }

  static leafy(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.85, 0.4) * sunGlow * (0.1 + 1.2 * pow(max(0.0, dot(normalize(vPlace - eye), sunWay)), 3.0));');
  }
  static grainy(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${GROUND_GRAIN}void main() {`).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = grounded(diffuseColor.rgb, vPlace.xz);');
  }
  static woven(shader) {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float threads; varying float vThreads; varying vec3 vOwn;\nvoid main() {\nvThreads = threads; vOwn = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${GROUND_GRAIN}varying float vThreads; varying vec3 vOwn;\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      float weave = 0.5 * grain(vec2(atan(vOwn.z, vOwn.x) * 40.0, vOwn.y * 190.0)) + 0.5 * grain(vec2(vOwn.x * 170.0 + vOwn.z * 60.0, vOwn.y * 60.0));
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * weave, vThreads);`);
  }

  mesh(geometry, material = this.materials.solid) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  scenery(name) { return this.mesh(scenery(name), this.materialFor(name)); }
  // For what never moves: its shadow is kept (see castShadows).
  still(mesh) { mesh.layers.set(STILL); return mesh; }
  materialFor(name) {
    const plant = this.style.smooth && plantMatter(name);
    if (plant) return this.plantMaterial(plant);
    const top = name.endsWith(':top');
    if (DOUBLED.has(name)) return this.materials[top ? 'doubledTop' : 'doubled'];
    if (top) return this.materials.swaying;
    return this.materials[/^(grass|tuft|flower)/.test(name) ? 'blades' : 'standing'];
  }

  plantMaterial({ picture = 'blades', defines }) {
    const bark = picture === 'bark', map = picture === 'blades' ? null : plantPicture(picture);
    this.plants[picture] = this.plants[picture] || this.material({ defines: { ...defines, SNOWED: 1 }, map, ...(bark ? {} : { side: THREE.DoubleSide, alphaTest: map ? 0.45 : 0 }) });
    return this.plants[picture];
  }

  // How well a spot can be made out through the dark and the mist, from 0 to 1: for words, which Phaser draws.
  clearness({ x, y }) {
    const { dark, mist, you } = this.uniforms, at = [x / UNIT, y / UNIT], near = (d) => Math.min(1, (d - 0.45) / 0.55);
    const lit = Math.max(0, ...this.lamps.map((lamp) => Stage.lampLight(Math.hypot(at[0] - lamp.x, at[1] - lamp.z) / lamp.r)));
    const far = Math.hypot(at[0] - you.value.x, at[1] - you.value.y) / ((CFG.MIST_SEE * 1.3) / UNIT);
    return (1 - dark.value * (1 - lit)) * (1 - 0.9 * mist.value * (far < 0.45 ? far * 0.27 : 0.12 + 0.88 * near(far)));
  }
}

// Many copies of one model, drawn together.
class Copies {
  constructor(stage, name) {
    Object.assign(this, { stage, name, room: 0 });
  }
  // places: { x, y, turn, scale, tint, up }
  show(places) {
    if (places.length > this.room) this.makeRoom(Math.ceil(places.length * 1.5) + 8);
    if (!this.mesh) return;
    const { spot, color } = Copies;
    places.forEach(({ x, y, turn = 0, scale = 1, tint = 0xffffff, up = 0 }, i) => {
      spot.position.set(x / UNIT, up, y / UNIT);
      spot.rotation.set(0, -turn, 0);
      spot.scale.setScalar(scale);
      spot.updateMatrix();
      this.mesh.setMatrixAt(i, spot.matrix);
      this.mesh.setColorAt(i, color.set(tint));
    });
    this.mesh.count = places.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  makeRoom(room) {
    const { stage, name } = this;
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.dispose(); }
    this.room = room;
    this.mesh = new THREE.InstancedMesh(scenery(name), stage.materialFor(name), room);
    this.mesh.frustumCulled = false; // only what is near the camera is ever shown
    this.mesh.castShadow = !/^(grass|tuft|flower|stubble)/.test(name);
    this.mesh.receiveShadow = true;
    this.mesh.userData.own = [this.mesh];
    this.mesh.layers.set(STILL);
    stage.scene.add(this.mesh);
  }
  static get spot() { return (this.sharedSpot = this.sharedSpot || new THREE.Object3D()); }
  static get color() { return (this.sharedColor = this.sharedColor || new THREE.Color()); }
}

// Flat shapes painted on the ground, drawn afresh each frame. `over` shows through whatever stands in front, so a warning can't be hidden by grass.
class Marks {
  // `nearer` by so many units is how far off they are taken to be when something stands in front: only what's taller than grass still does.
  constructor(stage, { over = false, nearer = 0 } = {}) {
    this.stage = stage;
    this.room = 24000;
    this.geometry = new THREE.BufferGeometry();
    this.places = new THREE.BufferAttribute(new Float32Array(this.room * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.BufferAttribute(new Float32Array(this.room * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.places).setAttribute('color', this.colors);
    this.material = stage.veil(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: !over, side: THREE.DoubleSide, toneMapped: false }), nearer ? { NEARER: nearer.toFixed(2) } : {});
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = over ? 5 : 1;
    this.mesh.userData.own = [this.geometry, this.material];
    this.height = over ? 0.06 : 0.03;
    this.paint = new THREE.Color();
    this.count = 0;
    stage.scene.add(this.mesh);
  }
  clear() { this.count = 0; }
  finish() {
    this.geometry.setDrawRange(0, this.count);
    [[this.places, 3], [this.colors, 4]].forEach(([attribute, size]) => { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, this.count * size); attribute.needsUpdate = true; });
  }
  // Four corners, in order round the edge.
  quad(corners, color, alpha, height = this.height) {
    if (this.count + 6 > this.room) return;
    this.paint.set(color);
    const heights = corners.map(([x, y]) => height + this.stage.groundAt({ x, y })); // over the edge of a crag they drape
    [0, 1, 2, 0, 2, 3].forEach((i) => {
      this.places.setXYZ(this.count, corners[i][0] / UNIT, heights[i], corners[i][1] / UNIT);
      this.colors.setXYZW(this.count, this.paint.r, this.paint.g, this.paint.b, alpha);
      this.count += 1;
    });
  }
  band({ x, y }, r0, r1, from, to, color, alpha, height) {
    const steps = Math.max(3, Math.ceil((to - from) / 0.2)), at = (r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
    for (let i = 0; i < steps; i++) {
      const a = from + ((to - from) * i) / steps, b = from + ((to - from) * (i + 1)) / steps;
      this.quad([at(r0, a), at(r1, a), at(r1, b), at(r0, b)], color, alpha, height);
    }
  }
  arc(at, r, width, from, to, color, alpha, height) { this.band(at, r - width / 2, r + width / 2, from, to, color, alpha, height); }
  line(a, b, width, color, alpha, height) {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = ((b.y - a.y) / d) * (width / 2), ny = (-(b.x - a.x) / d) * (width / 2);
    this.quad([[a.x + nx, a.y + ny], [b.x + nx, b.y + ny], [b.x - nx, b.y - ny], [a.x - nx, a.y - ny]], color, alpha, height);
  }
  // What a blade swept through: from edge to edge of it, at each moment since, as { from, to, alpha } with places in the air.
  sweep(edges, color) {
    this.paint.set(color);
    for (let i = 1; i < edges.length && this.count + 6 <= this.room; i++) {
      const a = edges[i - 1], b = edges[i];
      [[a.from, 0], [a.to, a.alpha], [b.to, b.alpha], [a.from, 0], [b.to, b.alpha], [b.from, 0]].forEach(([at, alpha]) => {
        this.places.setXYZ(this.count, at.x, at.y, at.z);
        this.colors.setXYZW(this.count, this.paint.r, this.paint.g, this.paint.b, alpha);
        this.count += 1;
      });
    }
  }
  // An oval lying at an angle.
  spot({ x, y }, rx, ry, angle, color, alpha) {
    const at = (a) => { const u = Math.cos(a) * rx, v = Math.sin(a) * ry; return [x + u * Math.cos(angle) - v * Math.sin(angle), y + u * Math.sin(angle) + v * Math.cos(angle)]; };
    for (let i = 0; i < 4; i++) this.quad([[x, y], at((i * Math.PI) / 2), at((i * Math.PI) / 2 + Math.PI / 4), at(((i + 1) * Math.PI) / 2)], color, alpha);
  }
}

// Specks that hang in the air round the camera: seeds in the sun by day, fireflies after dusk. The graphics card moves them, so they cost next to nothing.
class Specks {
  constructor(stage, { count, color, size, blinks }) {
    const at = new Float32Array(count * 3).map(() => Math.random()), geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.strength = { value: 0 };
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: stage.defines(), uniforms: { ...stage.uniforms, strength: this.strength, paint: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) } },
      // they stay put in the arena as the camera passes: modelMatrix[3] is where it looks
      vertexShader: `uniform float time; uniform vec2 size; varying float vGlow;
        void main() {
          vec3 at = position * vec3(36.0, 1.0, 30.0), odd = position * 6.283; vec2 middle = modelMatrix[3].xz;
          at.xz += vec2(sin(time * 0.31 + odd.y) + sin(time * 0.17 + odd.z), cos(time * 0.27 + odd.x)) * 1.1 ${blinks ? '' : '+ vec2(time * 0.45, time * 0.12)'};
          at.xz = mod(at.xz - middle, vec2(36.0, 30.0)) - vec2(18.0, 17.0) + middle; at.y = ${blinks ? '0.5 + position.y * 1.3' : '0.4 + position.y * 3.5'} + 0.25 * sin(time * 0.7 + odd.x);
          vGlow = ${blinks ? 'pow(max(0.0, sin(time * (0.7 + position.y) + odd.x * 3.0)), 3.0)' : '0.35 + 0.65 * abs(sin(time * 0.9 + odd.z * 2.0))'};
          vec4 seen = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = ${size.toFixed(3)} * size.y * projectionMatrix[1][1] * 0.5 / -seen.z;
        }`,
      fragmentShader: `${SHOWN}
        uniform vec3 paint; uniform float strength; varying float vGlow;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = smoothstep(0.35, 0.0, d); gl_FragColor = vec4(lightOf(paint + core * 0.5), strength * vGlow * (core + 0.35 * (1.0 - d) * (1.0 - d))); }`,
    });
    this.points = new THREE.Points(geometry, material);
    Object.assign(this.points, { frustumCulled: false, renderOrder: 4 });
    this.points.userData.own = [geometry, material];
    stage.scene.add(this.points);
  }
  show(strength, middle) {
    this.strength.value = strength;
    this.points.visible = strength > 0.01;
    this.points.position.set(middle.x, 0, middle.z);
  }
}

// Sparks, dust, smoke and spray: soft dots that move, change size and fade. Speeds are in units a second.
const MOTES = {
  dust: { color: ['#b8a47c'], speed: [0.2, 0.8], rise: [0.2, 0.6], life: [0.35, 0.6], size: [0.3, 0.12], alpha: 0.45 },
  breath: { color: ['#ffffff'], speed: [0.2, 0.5], rise: [0.2, 0.4], life: [0.4, 0.7], size: [0.14, 0.34], alpha: 0.5 },
  splash: { color: ['#d9f1fa'], speed: [0.5, 1.4], rise: [1.5, 2.6], life: [0.3, 0.45], size: [0.17, 0.05], alpha: 0.8, falls: 7 },
  hit: { color: ['#ffffff', '#ffe08a', '#ff9a7a'], speed: [1.5, 4.5], rise: [0, 2], life: [0.15, 0.32], size: [0.26, 0.04], alpha: 1, glow: true },
  impact: { color: ['#fff6dc'], speed: [0, 0], rise: [0, 0], life: [0.09, 0.12], size: [0.75, 0.3], alpha: 1, glow: true },
  blood: { color: ['#a3161a', '#7d0f14', '#c22a26'], speed: [1.2, 4.2], rise: [0.4, 2.4], life: [0.3, 0.6], size: [0.15, 0.07], alpha: 0.95, falls: 9 },
  graze: { color: ['#b8b8b8'], speed: [1, 3], rise: [0, 1.4], life: [0.1, 0.22], size: [0.17, 0.04], alpha: 1 },
  parry: { color: ['#fff3c4', '#ffd166'], speed: [2, 5], rise: [0, 2.5], life: [0.15, 0.35], size: [0.2, 0.04], alpha: 1, glow: true },
  charge: { color: ['#ffffff', '#9fc0ff'], speed: [0.3, 2], rise: [0.5, 3], life: [0.08, 0.2], size: [0.22, 0.05], alpha: 1, glow: true },
  puff: { color: ['#c9b991'], speed: [0.4, 2], rise: [0.3, 1.1], life: [0.6, 1.1], size: [0.7, 0.2], alpha: 0.6 },
  chip: { color: ['#c89a62', '#a87a48'], speed: [1, 2.6], rise: [1.2, 2.8], life: [0.3, 0.6], size: [0.13, 0.09], alpha: 1, falls: 9 },
  leaf: { color: ['#6f9a42', '#8fb04a'], speed: [0.3, 1.2], rise: [0.2, 1.2], life: [0.5, 1], size: [0.15, 0.12], alpha: 1, falls: 3 },
  ember: { color: ['#ffd166', '#ff8a3c', '#e5484d'], speed: [0, 0.15], rise: [0.5, 1.1], life: [0.2, 0.45], size: [0.34, 0.05], alpha: 0.9, glow: true }, // at the end of a branch
  flame: { color: ['#ffd166', '#ff8a3c', '#e5484d'], speed: [0, 0.3], rise: [1, 2.2], life: [0.35, 0.8], size: [0.55, 0.08], alpha: 0.85, glow: true },
  blaze: { color: ['#ffc34d', '#ff7a2f', '#e5484d'], speed: [0, 0.4], rise: [1.2, 2.8], life: [0.5, 1.1], size: [1.1, 0.15], alpha: 0.8, glow: true },
  fog: { color: ['#c98bf0'], speed: [0.1, 0.5], rise: [0.05, 0.3], life: [1.8, 3], size: [1.8, 3.6], alpha: 0.32 },
  mist: { color: ['#eef6ff'], speed: [0.1, 0.5], rise: [0.05, 0.3], life: [1.8, 3], size: [1.8, 3.6], alpha: 0.16 },
  smoke: { color: ['#8a837c'], speed: [0.1, 0.4], rise: [0.8, 1.7], life: [1.8, 3.2], size: [0.6, 2.4], alpha: 0.4 },
  jacker: { color: ['#f2c33a', '#2a1c0c'], speed: [0.6, 2.2], rise: [-0.8, 0.8], life: [0.2, 0.3], size: [0.13, 0.11], alpha: 1 },
};
class Motes {
  constructor(stage) {
    this.groundAt = () => 0;
    this.kinds = Object.fromEntries([true, false].map((glow) => [glow, this.makeCloud(stage, glow)]));
  }
  makeCloud(stage, glow) {
    const room = 900, geometry = new THREE.BufferGeometry();
    const attribute = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
    const cloud = { room, live: [], geometry, place: attribute('position', 3), paint: attribute('paint', 4), width: attribute('width', 1) };
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, defines: stage.defines(), uniforms: stage.uniforms,
      vertexShader: `uniform vec2 size; attribute vec4 paint; attribute float width; varying vec4 vPaint; varying vec3 vPlace;
        void main() { vPaint = paint; vPlace = position; vec4 at = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * at; gl_PointSize = width * size.y * projectionMatrix[1][1] * 0.5 / -at.z; }`,
      fragmentShader: `varying vec4 vPaint;\n${VEIL.fragment.replace('MIST', ((CFG.MIST_SEE * 1.3) / UNIT).toFixed(3))}
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(lightOf(${glow ? 'vPaint.rgb * (1.0 - dark * (1.0 - lampAt(vPlace.xz)))' : 'veiled(vPaint.rgb)'}), vPaint.a * smoothstep(1.0, 0.35, d)); }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 4;
    points.userData.own = [geometry, material];
    stage.scene.add(points);
    return cloud;
  }
  // Throws n of a kind from a spot in the arena, `up` units off the ground: every way, or along the angle `towards`.
  burst(kind, { x, y }, n, up = 0.6, spread = 0.1, towards = null) {
    const look = MOTES[kind], ground = this.groundAt({ x, y }), { live, room } = this.kinds[!!look.glow], between = ([a, b]) => a + Math.random() * (b - a);
    for (let i = 0; i < n && live.length < room; i++) {
      const a = towards === null ? Math.random() * Math.PI * 2 : towards + (Math.random() - 0.5) * 1.3, speed = between(look.speed), off = Math.sqrt(Math.random()) * spread, b = Math.random() * Math.PI * 2;
      const color = new THREE.Color().setStyle(look.color[Math.floor(Math.random() * look.color.length)], THREE.LinearSRGBColorSpace); // drawn as is, like the 2D ones
      live.push({ look, color, x: x / UNIT + Math.cos(b) * off, z: y / UNIT + Math.sin(b) * off, y: ground + up, ground, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: between(look.rise), age: 0, life: between(look.life) });
    }
  }
  update(dt) {
    Object.values(this.kinds).forEach((cloud) => {
      cloud.live = cloud.live.filter((m) => (m.age += dt) < m.life);
      cloud.live.forEach((m, i) => {
        m.vy -= (m.look.falls || 0) * dt;
        m.x += m.vx * dt; m.y = Math.max(m.ground + 0.05, m.y + m.vy * dt); m.z += m.vz * dt;
        const k = m.age / m.life, [from, to] = m.look.size;
        cloud.place.setXYZ(i, m.x, m.y, m.z);
        cloud.paint.setXYZW(i, m.color.r, m.color.g, m.color.b, m.look.alpha * (1 - k));
        cloud.width.setX(i, from + (to - from) * k);
      });
      cloud.geometry.setDrawRange(0, cloud.live.length);
      [cloud.place, cloud.paint, cloud.width].forEach((a) => { a.needsUpdate = true; });
    });
  }
}
