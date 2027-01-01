// Pictures of the tributes' own 3D models, head and shoulders, for the screens that show faces.
// Each is as big as the painted portraits in js/art.js, so either fits wherever the other does.
const PORTRAIT = { size: 96, r: 46, dots: 192 };

const Portraits = {
  // The texture showing someone who looks like this, in this style from js/styles3d.js. Each is taken once.
  of(textures, style, look) {
    const key = ['portrait', style.label, ...Object.values(look)].join('-'), { size, r, dots } = PORTRAIT;
    if (textures.exists(key)) return key;
    const texture = textures.createCanvas(key, dots, dots), ctx = texture.getContext();
    Object.assign(texture.source[0], { width: size, height: size });
    texture.get().setSize(size, size);
    ctx.scale(dots / size, dots / size);
    circle(ctx, size / 2, size / 2, r);
    ctx.fillStyle = radial(ctx, size / 2, size / 2, 4, r, [[0, '#5a76a8'], [1, '#1a2748']], 0, -r * 0.4);
    ctx.fill();
    ctx.clip();
    ctx.drawImage(this.photograph(style, look), 0, 0, size, size);
    texture.refresh();
    return key;
  },

  // A studio apart from the arena's stage, so that no dusk, mist or shadow falls on them.
  photograph(style, look) {
    const { renderer, scene, camera } = (this.studio = this.studio || this.build());
    const person = new Person({ style, material: () => new THREE.MeshLambertMaterial({ vertexColors: true }), mesh: (geometry, material) => new THREE.Mesh(geometry, material) }, { look });
    person.root.rotation.y = 0.35;
    person.head.rotation.y = -0.2;
    person.arms.forEach(({ joint }, i) => { joint.rotation.z = i ? 0.14 : -0.14; });
    renderer.toneMappingExposure = style.finish ? style.finish.exposure : 1;
    scene.add(person.root);
    renderer.render(scene, camera);
    person.root.removeFromParent();
    person.material.dispose();
    return renderer.domElement;
  },
  build() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 10), sun = new THREE.DirectionalLight('#fff1d6', 3);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setSize(PORTRAIT.dots, PORTRAIT.dots, false);
    sun.position.set(3, 4, 5);
    scene.add(new THREE.HemisphereLight('#dbe8ff', '#6a6a60', 2.2), sun);
    camera.position.set(0, 1.52, 2.5);
    camera.lookAt(0, 1.41, 0);
    return { renderer, scene, camera };
  },
};
