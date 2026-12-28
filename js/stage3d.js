// The stage the 3D view plays on: one three.js canvas beneath Phaser's, the light on it, and the tools for drawing many small things at once.
// Everything here takes places in the arena's pixels, and turns them into the stage's units (see UNIT in js/models.js).

// The dark and the mist hide the same things here as they do in 2D. This is worked out for each dot on screen from where it stands.
const MAX_LAMPS = 12, MAX_CUTS = 10, MAX_FIRES = 3;
// How well lamps light each spot, worked out once a frame on a coarse grid round the camera. Asking every lamp again for each dot on screen halved the speed at night.
const LAMP_MAP = { dots: 128, span: 64 }; // the grid, and how many units across it covers
const FIRELIGHT = { color: '#ff9340', reach: 9, decay: 1.6 };
const VEIL = {
  uniforms: () => ({
    time: { value: 0 },
    lampMap: { value: null },
    lampFrom: { value: new THREE.Vector2() }, // the grid's near corner
    fires: { value: Array.from({ length: MAX_FIRES }, () => new THREE.Vector4()) }, // where the camera sees each, and how strong
    fireCount: { value: 0 },
    dark: { value: 0 },
    mist: { value: 0 },
    you: { value: new THREE.Vector2() },
    size: { value: new THREE.Vector2(1, 1) },
    cuts: { value: Array.from({ length: MAX_CUTS }, () => new THREE.Vector4()) }, // on-screen x, y, reach and depth of whoever mustn't be hidden by leaves
    cutCount: { value: 0 },
  }),
  vertex: `
    uniform float time; uniform vec2 you; varying vec3 vPlace;
    vec3 swayed(vec3 at, float height) {
      #ifdef SWAY
        at.xz += vec2(sin(time * 0.9 + at.x * 0.7 + at.z), cos(time * 0.7 + at.x)) * height * 0.012;
      #endif
      #ifdef BLADES
        float bend = height * height;
        at.x += bend * 0.14 * (sin(time * 1.7 + at.x * 0.8 + at.z * 0.5) + 0.4);
        vec2 away = at.xz - you; float near = 1.0 - smoothstep(0.2, 1.1, length(away));
        at.xz += normalize(away + 0.001) * near * height * 0.6; at.y -= near * height * 0.35;
      #endif
      return at;
    }`,
  fragment: `
    uniform float time, dark, mist; uniform vec2 you, size; uniform sampler2D lampMap; uniform vec2 lampFrom; uniform vec4 cuts[${MAX_CUTS}]; uniform int cutCount; varying vec3 vPlace;
    float lampAt(vec2 at) { return dark > 0.0 ? texture2D(lampMap, (at - lampFrom) / ${LAMP_MAP.span.toFixed(1)}).r : 0.0; }
    vec3 veiled(vec3 color) {
      float d = distance(vPlace.xz, you) / MIST;
      color = mix(color, vec3(0.776, 0.808, 0.816), 0.9 * mist * (d < 0.45 ? 0.12 * d / 0.45 : 0.12 + 0.88 * min(1.0, (d - 0.45) / 0.55)));
      return mix(color, vec3(0.016, 0.027, 0.1), dark * (1.0 - lampAt(vPlace.xz)));
    }
    void cutAway() {
      for (int i = 0; i < cutCount; i++) {
        float d = distance(gl_FragCoord.xy, cuts[i].xy) / cuts[i].z, grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
        if (gl_FragCoord.z < cuts[i].w && d < 0.75 + grain * 0.25) discard;
      }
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

// How finely to draw, from 1 (every dot of the screen) down to half as many each way, so that play stays smooth on any graphics card.
// It drops a step as soon as frames come slowly, and tries the next one up again after a while, waiting longer each time that fails.
class Fineness {
  static STEPS = [1, 0.875, 0.75, 0.625, 0.5];
  static SLOW = 19.5; // ms a frame, on average: below about 51 a second
  static SMOOTH = 17.6;
  // `rest` and `wait` are in ms: how long to leave it alone, and how long to run smoothly before trying finer
  constructor() { Object.assign(this, { step: 0, frames: 0, spent: 0, rest: 0, smooth: 0, wait: 8000, first: null }); }
  get share() { return Fineness.STEPS[this.step]; }
  // Call with the time since the last frame. A long gap is a pause or another tab, not the graphics card.
  frame(ms) {
    if (ms > 250) return;
    this.frames += 1; this.spent += ms;
    if (this.spent < 700) return;
    const pace = this.spent / this.frames, over = this.spent;
    this.frames = this.spent = 0;
    if (this.rest > 0) this.rest -= over;
    else if (pace > Fineness.SLOW) this.coarser(pace);
    else {
      this.first = null;
      this.smooth = pace < Fineness.SMOOTH ? this.smooth + over : 0;
      if (this.step && this.smooth > this.wait) { this.step -= 1; this.smooth = 0; this.tried = true; }
    }
  }
  coarser(pace) {
    this.first = this.first || { step: this.step, pace };
    if (this.tried && this.smooth < 5000) this.wait = Math.min(this.wait * 2, 120000); // finer was too much
    this.tried = false;
    this.smooth = 0;
    if (this.step < Fineness.STEPS.length - 1) this.step += 1;
    else if (pace > this.first.pace * 0.9) Object.assign(this, { step: this.first.step, first: null, rest: 60000 }); // no help, so it isn't the card: a slow processor, or a browser saving power
  }
}

class Stage {
  // One for the whole visit: browsers allow only a few 3D canvases, and are slow to make them.
  static open() { return (this.only = this.only || new Stage()); }

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.canvas = this.renderer.domElement;
    Object.assign(this.canvas.style, { position: 'absolute', pointerEvents: 'none', display: 'none' });
    this.uniforms = VEIL.uniforms();
    this.groundAt = () => 0; // how high the ground is at a spot; the view knows
    this.lamps = []; // { x, z, r }, in units
    this.lampMap = new THREE.DataTexture(new Uint8Array(LAMP_MAP.dots ** 2), LAMP_MAP.dots, LAMP_MAP.dots, THREE.RedFormat);
    Object.assign(this.lampMap, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 });
    this.uniforms.lampMap.value = this.lampMap;
    this.fireSpot = new THREE.Vector3();
    this.fineness = new Fineness();
    this.fires = []; // { at, power }: at most MAX_FIRES
    this.camera = new THREE.PerspectiveCamera(28, CFG.WIDTH / CFG.HEIGHT, 4, 80);
    this.materials = {
      opening: this.material({ defines: { CUT: 1 } }),
      solid: this.material(), swaying: this.material({ defines: { SWAY: 1, CUT: 1 } }), blades: this.material({ defines: { BLADES: 1 } }),
      doubled: this.material({ side: THREE.DoubleSide }), doubledTop: this.material({ side: THREE.DoubleSide, defines: { CUT: 1 } }),
    };
  }

  // Beneath the game's own canvas while an arena is on, and empty of the last one.
  begin(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#101c12');
    this.sky = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow, { bias: -0.0006, normalBias: 0.03 });
    Object.assign(this.sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
    this.scene.add(this.sky, this.sun, this.sun.target);
    game.canvas.parentNode.prepend(this.canvas);
    this.canvas.style.display = '';
    game.canvas.style.background = 'radial-gradient(circle closest-side, transparent 70%, rgba(0, 0, 0, 0.38) 186%)'; // the HUD's vignette, between the two canvases
    this.onRender = (renderer) => { if (renderer) this.render(); }; // none when a test steps the game without drawing
    game.events.on('prerender', this.onRender);
  }
  end() {
    this.game.events.off('prerender', this.onRender);
    this.canvas.style.display = 'none';
    this.game.canvas.style.background = '';
    this.scene.traverse((o) => o.userData.own && o.userData.own.forEach((thing) => thing.dispose()));
    this.sun.dispose();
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
      this.renderer.getDrawingBufferSize(this.uniforms.size.value);
      this.changed = true;
    }
    if (!this.changed) return;
    this.changed = false;
    this.lightFires();
    this.renderer.render(this.scene, this.camera);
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
  // How brightly a lamp lights a spot d of the way to the edge of its reach.
  static lampLight(d) { return d < 0.45 ? 1 - d / 3 : Math.max(0, 0.85 * (1 - (d - 0.45) / 0.55)); }
  lightFires() {
    const { fires, fireCount } = this.uniforms;
    fireCount.value = this.fires.length;
    this.fires.forEach(({ at, power }, i) => { const { x, y, z } = this.fireSpot.copy(at).applyMatrix4(this.camera.matrixWorldInverse); fires.value[i].set(x, y, z, power); });
  }

  // A lit surface that the dark and the mist cover. SWAY moves in the wind, BLADES also parts around you, CUT opens where it would hide someone.
  material({ defines = {}, ...options } = {}) { return this.veil(new THREE.MeshLambertMaterial({ vertexColors: true, ...options }), defines); }
  veil(material, defines = {}) {
    material.defines = defines;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VEIL.vertex}`).replace('#include <project_vertex>', `
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        place = modelMatrix * place; place.xyz = swayed(place.xyz, max(0.0, place.y)); vPlace = place.xyz;
        vec4 mvPosition = viewMatrix * place; gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${VEIL.fragment.replace('MIST', ((CFG.MIST_SEE * 1.3) / UNIT).toFixed(3))}`)
        .replace('void main() {', `${VEIL.firelight()}\nvoid main() {`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (fireCount > 0) reflectedLight.directDiffuse += firelight(geometryPosition, geometryNormal) * BRDF_Lambert(diffuseColor.rgb);')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n#ifdef CUT\ncutAway();\n#endif')
        .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n#ifdef RIPPLES\nrippled();\n#endif\ngl_FragColor.rgb = veiled(gl_FragColor.rgb);');
      if (defines.RIPPLES) shader.fragmentShader = shader.fragmentShader.replace('void main() {', `
        void rippled() {
          vec2 p = vPlace.xz * 2.2; float w = sin(p.x * 1.3 + time * 1.1 + sin(p.y * 1.7 - time * 0.6) * 1.4) * sin(p.y * 2.1 - time * 0.9 + sin(p.x * 0.9 + time * 0.4) * 1.6);
          gl_FragColor.rgb += vec3(0.5, 0.65, 0.7) * smoothstep(0.62, 0.95, w) * 0.5; gl_FragColor.a = min(1.0, gl_FragColor.a + smoothstep(0.62, 0.95, w) * 0.2);
        }
        void main() {`);
    };
    return material;
  }

  mesh(geometry, material = this.materials.solid) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  scenery(name) { return this.mesh(scenery(name), this.materialFor(name)); }
  materialFor(name) {
    const top = name.endsWith(':top');
    if (DOUBLED.has(name)) return this.materials[top ? 'doubledTop' : 'doubled'];
    if (top) return this.materials.swaying;
    return this.materials[/^(grass|tuft|flower)/.test(name) ? 'blades' : 'solid'];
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
    stage.scene.add(this.mesh);
  }
  static get spot() { return (this.sharedSpot = this.sharedSpot || new THREE.Object3D()); }
  static get color() { return (this.sharedColor = this.sharedColor || new THREE.Color()); }
}

// Flat shapes painted on the ground, drawn afresh each frame. `over` shows through whatever stands in front, so a warning can't be hidden by grass.
class Marks {
  constructor(stage, { over = false } = {}) {
    this.stage = stage;
    this.room = 24000;
    this.geometry = new THREE.BufferGeometry();
    this.places = new THREE.BufferAttribute(new Float32Array(this.room * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.BufferAttribute(new Float32Array(this.room * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.places).setAttribute('color', this.colors);
    this.material = stage.veil(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: !over, side: THREE.DoubleSide, toneMapped: false }));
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
  // An oval lying at an angle.
  spot({ x, y }, rx, ry, angle, color, alpha) {
    const at = (a) => { const u = Math.cos(a) * rx, v = Math.sin(a) * ry; return [x + u * Math.cos(angle) - v * Math.sin(angle), y + u * Math.sin(angle) + v * Math.cos(angle)]; };
    for (let i = 0; i < 4; i++) this.quad([[x, y], at((i * Math.PI) / 2), at((i * Math.PI) / 2 + Math.PI / 4), at(((i + 1) * Math.PI) / 2)], color, alpha);
  }
}

// Sparks, dust, smoke and spray: soft dots that move, change size and fade. Speeds are in units a second.
const MOTES = {
  dust: { color: ['#b8a47c'], speed: [0.2, 0.8], rise: [0.2, 0.6], life: [0.35, 0.6], size: [0.3, 0.12], alpha: 0.45 },
  breath: { color: ['#ffffff'], speed: [0.2, 0.5], rise: [0.2, 0.4], life: [0.4, 0.7], size: [0.14, 0.34], alpha: 0.5 },
  splash: { color: ['#d9f1fa'], speed: [0.5, 1.4], rise: [1.5, 2.6], life: [0.3, 0.45], size: [0.17, 0.05], alpha: 0.8, falls: 7 },
  hit: { color: ['#ffffff', '#ffe08a', '#ff9a7a'], speed: [1.5, 4.5], rise: [0, 2], life: [0.15, 0.32], size: [0.26, 0.04], alpha: 1, glow: true },
  graze: { color: ['#b8b8b8'], speed: [1, 3], rise: [0, 1.4], life: [0.1, 0.22], size: [0.17, 0.04], alpha: 1 },
  parry: { color: ['#fff3c4', '#ffd166'], speed: [2, 5], rise: [0, 2.5], life: [0.15, 0.35], size: [0.2, 0.04], alpha: 1, glow: true },
  puff: { color: ['#c9b991'], speed: [0.4, 2], rise: [0.3, 1.1], life: [0.6, 1.1], size: [0.7, 0.2], alpha: 0.6 },
  chip: { color: ['#c89a62', '#a87a48'], speed: [1, 2.6], rise: [1.2, 2.8], life: [0.3, 0.6], size: [0.13, 0.09], alpha: 1, falls: 9 },
  leaf: { color: ['#6f9a42', '#8fb04a'], speed: [0.3, 1.2], rise: [0.2, 1.2], life: [0.5, 1], size: [0.15, 0.12], alpha: 1, falls: 3 },
  flame: { color: ['#ffd166', '#ff8a3c', '#e5484d'], speed: [0, 0.3], rise: [1, 2.2], life: [0.35, 0.8], size: [0.55, 0.08], alpha: 0.85, glow: true },
  blaze: { color: ['#ffc34d', '#ff7a2f', '#e5484d'], speed: [0, 0.4], rise: [1.2, 2.8], life: [0.5, 1.1], size: [1.1, 0.15], alpha: 0.8, glow: true },
  fog: { color: ['#c98bf0'], speed: [0.1, 0.5], rise: [0.05, 0.3], life: [1.8, 3], size: [1.8, 3.6], alpha: 0.32 },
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
      transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: stage.uniforms,
      vertexShader: `uniform vec2 size; attribute vec4 paint; attribute float width; varying vec4 vPaint; varying vec3 vPlace;
        void main() { vPaint = paint; vPlace = position; vec4 at = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * at; gl_PointSize = width * size.y * projectionMatrix[1][1] * 0.5 / -at.z; }`,
      fragmentShader: `varying vec4 vPaint;\n${VEIL.fragment.replace('MIST', ((CFG.MIST_SEE * 1.3) / UNIT).toFixed(3))}
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(${glow ? 'vPaint.rgb * (1.0 - dark * (1.0 - lampAt(vPlace.xz)))' : 'veiled(vPaint.rgb)'}, vPaint.a * smoothstep(1.0, 0.35, d)); }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 4;
    points.userData.own = [geometry, material];
    stage.scene.add(points);
    return cloud;
  }
  // Throws n of a kind from a spot in the arena, `up` units off the ground.
  burst(kind, { x, y }, n, up = 0.6, spread = 0.1) {
    const look = MOTES[kind], ground = this.groundAt({ x, y }), { live, room } = this.kinds[!!look.glow], between = ([a, b]) => a + Math.random() * (b - a);
    for (let i = 0; i < n && live.length < room; i++) {
      const a = Math.random() * Math.PI * 2, speed = between(look.speed), off = Math.sqrt(Math.random()) * spread, b = Math.random() * Math.PI * 2;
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
