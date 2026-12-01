// An enclosure model (gen/device-28.glb or device-35.glb, exported by openride hardware/enclosure) with the firmware's screen and light
// edge on it. Part names are checked by scripts/manifest.mjs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const S = 10;                     // model is in metres: 10x makes the device about 1 unit tall
const cache = {};
const load = url => (cache[url] ||= new GLTFLoader().loadAsync(url));

// Shell finish per part (the export carries flat colours only).
const FINISH = {
  front_shell: { color: '#2b2e34', roughness: 0.55, metalness: 0.05 }, back_cover: { color: '#202226', roughness: 0.6 },
  nameplate: { roughness: 0.4 }, board: { roughness: 0.5 }, battery: { roughness: 0.35, metalness: 0.6 },
  plunger: { color: '#3a3d44', roughness: 0.5 }, mount: { color: '#1a1c1f', roughness: 0.7 },
};

// Light block: the colour of each fragment is the 12 logical positions blended along the edge (light.md §11 soft light).
// The export has no normals: the facet normal comes from screen-space derivatives.
const edgeVert = `varying vec3 vPos; varying vec3 vView;
void main(){ vPos = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const edgeFrag = `uniform vec4 led[12]; uniform float lut[65]; uniform vec2 c; uniform vec3 base; uniform float uAlpha; uniform float sigma;
varying vec3 vPos; varying vec3 vView;
void main(){
  float a = atan(vPos.y - c.y, vPos.x - c.x);
  float t = clamp((3.14159265 - a) / 3.14159265, 0.0, 1.0) * 64.0;
  int i = int(min(floor(t), 63.0));
  float s = mix(lut[i], lut[i + 1], t - float(i));
  vec3 glow = vec3(0.0); float wsum = 0.0;
  for (int k = 0; k < 12; k++) {
    float d = (s - (float(k) + 0.5) / 12.0) / sigma;
    float w = exp(-0.5 * d * d);
    glow += w * led[k].rgb * led[k].a; wsum += w;
  }
  glow /= max(wsum, 1e-3);
  float shade = 0.55 + 0.45 * abs(normalize(cross(dFdx(vView), dFdy(vView))).z);
  gl_FragColor = vec4(base * shade + glow * 1.6, uAlpha);
}`;

function edgeLut(geo) {
  const p = geo.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
  const c = new THREE.Vector2((box.min.x + box.max.x) / 2, box.min.y);
  const bins = Array.from({ length: 65 }, () => [0, 0, 0]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.atan2(y - c.y, x - c.x);
    const b = Math.round(Math.min(Math.max((Math.PI - a) / Math.PI, 0), 1) * 64);
    bins[b][0] += x; bins[b][1] += y; bins[b][2]++;
  }
  const pts = bins.map((b, i) => b[2] ? { i, x: b[0] / b[2], y: b[1] / b[2] } : null).filter(Boolean);
  const len = [0];
  for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
  const total = len[len.length - 1] || 1, lut = new Array(65);
  for (let i = 0; i <= 64; i++) {   // arc length at each bin, linear between the bins that have vertices
    let k = pts.findIndex(q => q.i >= i);
    if (k <= 0) { lut[i] = k === 0 ? 0 : 1; continue; }
    const a = pts[k - 1], b = pts[k], f = (i - a.i) / (b.i - a.i);
    lut[i] = (len[k - 1] + f * (len[k] - len[k - 1])) / total;
  }
  return { c, lut };
}

export class Device3D {
  constructor(el, { hero = false } = {}) {
    this.el = el;
    this.hero = hero;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
    this.camera.position.set(hero ? 1.3 : 1.5, hero ? 0.05 : 0.2, hero ? 4.5 : 3.9);   // the 3.5 inch shell is 1.44 units tall
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 6;
    this.controls.enableZoom = !hero;   // the page scrolls over the hero
    const key = new THREE.DirectionalLight(0xfff1e0, 1.6); key.position.set(2, 3, 4);
    const rim = new THREE.DirectionalLight(0xff8a00, 0.9); rim.position.set(-3, 1, -2);
    this.scene.add(key, rim, new THREE.AmbientLight(0x404050, 0.6));
    this.zoneLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff6a00, 0, 1.2, 1.5); this.scene.add(l); return l; });
    this.explode = 0;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }

  async load(url) {
    const gltf = await load(url);
    if (this.root) this.scene.remove(this.root);
    const root = gltf.scene.clone(true);
    root.scale.setScalar(S);
    this.parts = {};
    root.traverse(o => {
      if (!o.isMesh) return;
      const name = o.parent && o.parent !== root && !o.parent.name.startsWith('world') ? o.parent.name : o.name;
      const key = name.replace(/_\d+$/, '');
      this.parts[key] = o;
      const src = o.material;
      const fin = FINISH[key] || FINISH[src.name] || { roughness: 0.6 };
      o.material = new THREE.MeshStandardMaterial({ color: fin.color ? new THREE.Color(fin.color) : src.color, roughness: fin.roughness, metalness: fin.metalness || 0, flatShading: true });
      o.userData.base = o.position.clone();
      o.userData.part = key;
    });
    // GLTFLoader names the mesh node after the glTF node; fall back on the material name for split meshes
    const byName = n => this.parts[n] || Object.values(this.parts).find(m => m.name === n);
    this.edge = byName('light_block');
    this.nameplate = byName('nameplate');
    this.lens = byName('lens');
    this.screen = byName('screen');
    if (this.lens) Object.assign(this.lens.material, { transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0 });
    for (const w of ['window_left', 'window_top', 'window_right'].map(byName).filter(Boolean))
      Object.assign(w.material, { transparent: true, opacity: 0.25 });
    if (this.edge) {
      const { c, lut } = edgeLut(this.edge.geometry);
      this.edgeU = {
        led: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, lut: { value: lut }, c: { value: c },
        base: { value: new THREE.Color(0x2a2c31) }, uAlpha: { value: 0.96 }, sigma: { value: 0.55 / 12 },
      };
      this.edge.material = new THREE.ShaderMaterial({ uniforms: this.edgeU, vertexShader: edgeVert, fragmentShader: edgeFrag, transparent: true });
      this.edge.geometry.computeBoundingBox();
      const b = this.edge.geometry.boundingBox;
      const z = b.max.z * S;
      this.zonePos = [[b.min.x, (b.min.y + b.max.y) / 2], [(b.min.x + b.max.x) / 2, b.max.y], [b.max.x, (b.min.y + b.max.y) / 2]]
        .map(([x, y]) => new THREE.Vector3(x * S, y * S, z + 0.08));
    }
    if (this.screen) this.addScreenPlane();
    // centre the device
    const box = new THREE.Box3().setFromObject(root), mid = box.getCenter(new THREE.Vector3());
    root.position.sub(mid);
    this.zonePos?.forEach(p => p.sub(mid));
    this.zonePos?.forEach((p, i) => this.zoneLights[i].position.copy(p));
    this.root = root;
    this.scene.add(root);
    this.controls.target.set(0, this.hero ? -0.08 : 0, 0);
    this.size = box.getSize(new THREE.Vector3());
    return this;
  }

  addScreenPlane() {
    const g = this.screen.geometry; g.computeBoundingBox();
    const b = g.boundingBox.clone();
    if (this.lens) { this.lens.geometry.computeBoundingBox(); b.max.z = Math.max(b.max.z, this.lens.geometry.boundingBox.max.z); }
    this.canvas = document.createElement('canvas');
    this.canvas.width = 320; this.canvas.height = 480;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, 320, 480);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.magFilter = THREE.NearestFilter;
    const w = b.max.x - b.min.x, h = b.max.y - b.min.y;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    plane.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z + 0.00005);
    plane.userData.part = 'screen';
    plane.userData.base = plane.position.clone();
    this.screen.parent.add(plane);
    this.screenPlane = plane;
  }

  setScreen(img) {
    if (!this.ctx) return;
    // three.js allocates the texture once at its first size: a new size needs a new allocation
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; this.tex.dispose(); }
    this.ctx.putImageData(img, 0, 0);
    this.tex.needsUpdate = true;
  }

  // px: 12 x [r, g, b (0..255), v (0..1)]
  setEdge(px) {
    if (!this.edgeU) return;
    px.forEach((p, i) => this.edgeU.led.value[i].set(p[0] / 255, p[1] / 255, p[2] / 255, p[3]));
    [[0, 4], [4, 8], [8, 12]].forEach(([a, b], z) => {
      let r = 0, g = 0, bl = 0, v = 0;
      for (let i = a; i < b; i++) { r += px[i][0] * px[i][3]; g += px[i][1] * px[i][3]; bl += px[i][2] * px[i][3]; v += px[i][3]; }
      const l = this.zoneLights[z];
      if (v > 0.001) l.color.setRGB(r / v / 255, g / v / 255, bl / v / 255);
      l.intensity = v / 4 * 0.6;
    });
  }

  setNameplate(hex) { this.nameplate?.material.color.set(hex); }
  setEdgeBase(hex, opacity) { if (this.edgeU) { this.edgeU.base.value.set(hex); this.edgeU.uAlpha.value = opacity; } }

  // 0..1: outer parts forward, back cover backward (the two shells and the outer parts come apart)
  setExplode(f) {
    const d = (this.size?.z || 0.3) * 1.4 * f / S;
    const off = { light_block: 1.6, nameplate: 1.6, window_left: 1.6, window_top: 1.6, window_right: 1.6, lens: 0.7, front_shell: 0.7,
                  als_window: 0.7, screen: 0.25, battery: -0.5, back_cover: -1.2, mount: -1.8 };
    this.root.traverse(o => {
      if (!o.userData.base) return;
      const p = o.userData.part;
      const k = off[p] ?? (p?.startsWith('plunger') ? 0.7 : 0);
      o.position.copy(o.userData.base).add(new THREE.Vector3(0, 0, k * d));
    });
    if (this.zonePos) this.zoneLights.forEach((l, i) => l.position.copy(this.zonePos[i]).add(new THREE.Vector3(0, 0, 1.6 * d * S)));
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole device in view on narrow screens
    this.camera.fov = w / h < 0.8 ? 42 : 30;
    this.camera.updateProjectionMatrix();
  }

  render(t) {
    if (this.hero && this.root) this.root.rotation.y = Math.sin(t / 4000) * 0.18;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

// Plain GLB viewer (the mainboard).
export class GlbView {
  constructor(el) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(1, 2, 3); this.scene.add(d);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }
  async load(url) {
    const gltf = await load(url);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root), dims = box.getSize(new THREE.Vector3()), size = dims.length();
    root.position.sub(box.getCenter(new THREE.Vector3()));
    this.scene.add(root);
    // look at the component side: KiCad's glTF is Y-up, the board's normal is its thinnest axis
    if (dims.y <= dims.z) this.camera.position.set(0, size * 1.45, size * 0.6);
    else this.camera.position.set(0, -size * 0.4, size * 1.0);
    this.camera.near = size / 100; this.camera.far = size * 10; this.camera.updateProjectionMatrix();
    this.controls.update();
    return this;
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  render() { this.controls.update(); this.renderer.render(this.scene, this.camera); }
}
