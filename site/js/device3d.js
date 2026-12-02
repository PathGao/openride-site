// The v4 draft enclosure in 3D (img/shell-v4.glb, scripts/v4glb.py) with the firmware's screen on its display and its
// light engine in the chin band. Every view draws through one shared WebGL context into a 2D canvas of its own, so the
// page can have a view in every section without running out of contexts or uploading the model more than once.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// The hero's opening pose: turned so the shoulders, the side keys and the band's bevel show. scripts/render.html
// renders the poster in this pose, so the 3D view takes over from the poster without a jump.
export const HERO_POSE = { rotY: -0.38, rotX: 0.16, explode: 0 };
// front views (light edge, plugins, play): seen a little from below, as a rider looks at it, so the band's bevel shows
export const FRONT_POSE = { rotY: 0, rotX: 0.12, explode: 0 };

const S = 10;   // model is in metres: 10x makes the 126 mm device about 1.26 units tall
const COARSE = matchMedia('(pointer: coarse)').matches;

// ---------- shared renderer and quality ----------
// cap: device pixel ratio limit (phones start lower); scale drops when frames get slow (watch()).
export const quality = { cap: COARSE ? 1.5 : 2, scale: 1 };
const views = new Set();
let R = null, ENV = null;
function renderer() {
  if (R) return R;
  R = new THREE.WebGLRenderer({ antialias: !COARSE, alpha: true });
  R.setPixelRatio(1);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.setClearColor(0x000000, 0);
  R.setScissorTest(true);
  ENV = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
  return R;
}
// three.js needs WebGL 2; asking a spare canvas first keeps three.js from logging its own errors when there is none
export const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2') && !!renderer(); } catch { return false; } };

// Called once per animation frame with its length while a 3D view is on screen: after about two seconds of frames
// slower than 30 per second the views drop to a lower resolution, down to half.
let slow = 0;
export function watch(dt) {
  slow = dt > 34 ? slow + 1 : Math.max(0, slow - 2);
  if (slow < 120 || quality.scale <= 0.5) return;
  slow = 0;
  quality.scale = Math.max(0.5, quality.scale * 0.75);
  views.forEach(v => v.resize());
}

// ---------- the model ----------
const cache = {};
// creased normals: the curved shoulders and fillets shade smooth, the edges stay sharp; the mood piece gets a planar UV
const loadGlb = url => (cache[url] ||= new GLTFLoader().loadAsync(url).then(g => {
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    o.geometry = toCreasedNormals(o.geometry, 0.5);
    if (o.name === 'mood') {
      const p = o.geometry.attributes.position, b = new THREE.Box3().setFromBufferAttribute(p), uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) - b.min.x) / (b.max.x - b.min.x); uv[2 * i + 1] = (p.getY(i) - b.min.y) / (b.max.y - b.min.y); }
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
  });
  return g;
}));

// one mood picture for every view (mood.js draws it); main.js swaps it
let moodTex = null;
export function setMood(canvas) {
  if (!moodTex) { moodTex = new THREE.CanvasTexture(canvas); moodTex.colorSpace = THREE.SRGBColorSpace; moodTex.anisotropy = 4; }
  moodTex.image = canvas; moodTex.needsUpdate = true;
  views.forEach(v => { if (v.mood) { v.mood.material.map = moodTex; v.mood.material.needsUpdate = true; } v.dirty = true; });
}

// Parts that move together when the device comes apart. Every other part is its own layer.
const group = k => /^led_|^board$/.test(k) ? 'board' : /^gnss/.test(k) ? 'gnss' : /^key_/.test(k) ? 'keys' : /^(outlet|outlet_holes|als)$/.test(k) ? 'front_shell'
  : /^(mount|usb_cap|screws)$/.test(k) ? 'back_cover' : /^(glass|screen)$/.test(k) ? 'glass' : k;
const FINISH = {
  front_shell: { roughness: 0.72 }, back_cover: { roughness: 0.78 }, keys: { roughness: 0.6 }, mount: { roughness: 0.7 },
  outlet: { roughness: 0.8 }, usb_cap: { roughness: 0.85 }, screws: { roughness: 0.35, metalness: 0.8 },
  board: { roughness: 0.5 }, battery: { roughness: 0.4, metalness: 0.3 }, lcm: { roughness: 0.4 }, gnss: { roughness: 0.5 },
};

// The chin band: smoked translucent plastic lit from inside by the 12 LEDs on the board's lower edge. Each fragment
// takes the LEDs of its own zone (the ribs between the zones leak a tenth, light.md soft.zone_leak), spread like a
// diffuser: a soft peak around each LED and a long faint tail, brightest just under the top face where they shine in.
const SEAMS = [3.5, 7.5];
function bandMaterial(ledPos, pitch, yTop) {
  const seam = SEAMS.map(s => (ledPos[Math.floor(s)].x + ledPos[Math.ceil(s)].x) / 2);
  const u = {
    led: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, ledPos: { value: ledPos },
    pitch: { value: pitch }, yTop: { value: yTop }, seams: { value: new THREE.Vector2(...seam) },
  };
  const m = new THREE.MeshPhysicalMaterial({ color: 0x2c2f35, roughness: 0.28, metalness: 0, transparent: true, opacity: 0.86,
    clearcoat: 0.6, clearcoatRoughness: 0.15, toneMapped: false });   // LED colours keep their hue (tone mapping turns red orange)
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vLoc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
    sh.fragmentShader = 'varying vec3 vLoc; uniform vec4 led[12]; uniform vec3 ledPos[12]; uniform float pitch; uniform float yTop; uniform vec2 seams;\n' +
      sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // how far this fragment is inside each zone, in LED pitches (negative: outside it); the rib fades over a pitch
      vec3 inZone = vec3(seams.x - vLoc.x, min(vLoc.x - seams.x, seams.y - vLoc.x), vLoc.x - seams.y) / pitch;
      vec3 zw = 0.1 + 0.9 * smoothstep(-0.35, 0.35, inZone);
      vec3 glow = vec3(0.0);
      for (int k = 0; k < 12; k++) {
        float dx = (vLoc.x - ledPos[k].x) / pitch;
        float w = exp(-0.5 * dx * dx / 0.81) + 0.12 * exp(-abs(dx) / 2.5);
        glow += w * zw[k / 4] * led[k].rgb * led[k].a;
      }
      float seam = min(abs(vLoc.x - seams.x), abs(vLoc.x - seams.y)) / pitch;
      glow *= mix(0.55, 1.0, smoothstep(0.0, 0.3, seam));
      glow *= 0.45 + 0.75 * exp(-0.4 * max(yTop - vLoc.y, 0.0) / pitch);
      totalEmissiveRadiance += glow * 0.95;
      diffuseColor.a = mix(diffuseColor.a, 1.0, clamp(dot(glow, vec3(0.4)), 0.0, 1.0));`);
  };
  return { m, u };
}
const lin = c => Math.pow(c / 255, 2.2);

export class Shell3D {
  // frame: 'device' (the whole device, fov 30, as the hero), 'front' (the whole device, narrow fov, for front views
  //   where buttons sit beside the keys), 'chin' (the light band filling the width).
  // widen: the canvas is that many times the element's width (CSS places it), so a turned device is not cut off at the
  //   sides; the vertical framing stays the same.
  constructor(el, { interactive = false, widen = 1, frame = 'device', pose = { rotY: 0, rotX: 0, explode: 0 }, pad = 0.06 } = {}) {
    renderer();
    this.el = el; this.widen = widen; this.frame = frame; this.pad = pad;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'v3d';
    el.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.scene = new THREE.Scene();
    this.scene.environment = ENV;
    this.scene.environmentIntensity = 0.45;
    this.camera = new THREE.PerspectiveCamera(frame === 'device' ? 30 : 16, 1, 0.01, 60);
    if (interactive) {
      this.controls = new OrbitControls(this.camera, this.canvas);
      Object.assign(this.controls, { enableDamping: true, enablePan: false, minDistance: 1.2, maxDistance: 7 });
    }
    const key = new THREE.DirectionalLight(0xfff4e8, 1.7); key.position.set(2, 3, 4);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); fill.position.set(-3, 0.5, 2);
    const rim = new THREE.DirectionalLight(0xff8a00, 0.6); rim.position.set(-3, 1, -2);
    this.scene.add(key, fill, rim, new THREE.AmbientLight(0x505058, 0.5));
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.pose = { ...pose };
    this.loads = 0;
    this.dirty = true;
    this.w = this.h = 0;
    views.add(this);
    new ResizeObserver(() => this.resize()).observe(el);
  }

  async load(url) {
    const gen = ++this.loads;   // two loads in flight: only the latest one is put on screen
    const gltf = await loadGlb(url);
    if (gen !== this.loads) return this;
    if (this.root) this.pivot.remove(this.root);
    const root = gltf.scene.clone(true);
    root.scale.setScalar(S);
    this.parts = {};
    root.traverse(o => {
      if (!o.isMesh) return;
      const key = o.name;
      this.parts[key] = o;
      const fin = FINISH[key] || FINISH[group(key)] || { roughness: 0.6 };
      o.material = new THREE.MeshStandardMaterial({ color: o.material.color, roughness: fin.roughness, metalness: fin.metalness || 0 });
      o.userData.part = group(key);
    });
    const p = this.parts;
    if (p.glass) p.glass.material = new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05 });
    if (p.mood) { this.mood = p.mood; p.mood.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, map: moodTex }); }
    if (p.led_0) for (let i = 0; i < 12; i++) p[`led_${i}`].material = new THREE.MeshStandardMaterial({ color: 0xf0b030, emissive: 0x000000, roughness: 0.4 });
    root.updateMatrixWorld(true);
    const center = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    if (p.band && p.led_0) {
      const inBand = v => p.band.worldToLocal(v);
      const ledPos = Array.from({ length: 12 }, (_, i) => inBand(center(p[`led_${i}`])));
      p.band.geometry.computeBoundingBox();
      const bb = p.band.geometry.boundingBox;
      const { m, u } = bandMaterial(ledPos, ledPos[1].x - ledPos[0].x, bb.max.y);
      p.band.material = m;
      p.band.renderOrder = 2;
      this.bandU = u;
      // three lights just in front of the band, one per zone, that tint what is around it
      this.zoneLights = [0, 1, 2].map(z => {
        const l = new THREE.PointLight(0xff8a00, 0, 0.5, 2);
        const a = ledPos[4 * z], b = ledPos[4 * z + 3];
        l.position.set((a.x + b.x) / 2, (bb.min.y + bb.max.y) / 2, bb.max.z + 0.004);
        p.band.add(l);
        return l;
      });
    }
    if (p.screen) this.addScreenPlane();
    const box = new THREE.Box3().setFromObject(root), mid = box.getCenter(new THREE.Vector3());
    root.position.sub(mid);
    for (const o of Object.values(p)) o.userData.base = o.position.clone();
    if (this.screenPlane) this.screenPlane.userData.base = this.screenPlane.position.clone();
    // exploded view: each part's place in the front-to-back order, spaced evenly about the middle
    const cz = {};
    for (const o of Object.values(p)) (cz[o.userData.part] ||= []).push(center(o).z);
    const order = Object.entries(cz).map(([k, zs]) => [k, zs.reduce((a, b) => a + b) / zs.length]).sort((a, b) => a[1] - b[1]).map(e => e[0]);
    this.layer = Object.fromEntries(order.map((k, i) => [k, i - (order.length - 1) / 2]));
    this.root = root;
    this.pivot.add(root);
    this.size = box.getSize(new THREE.Vector3());
    this.setPose(this.pose);
    this.resize();
    return this;
  }

  addScreenPlane() {
    const s = this.parts.screen, g = s.geometry;
    g.computeBoundingBox();
    const b = g.boundingBox;
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 320; this.screenCanvas.height = 480;
    this.sctx = this.screenCanvas.getContext('2d');
    this.sctx.fillStyle = '#05070a'; this.sctx.fillRect(0, 0, 320, 480);
    this.tex = new THREE.CanvasTexture(this.screenCanvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(b.max.x - b.min.x, b.max.y - b.min.y), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    plane.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z + 0.00002);
    plane.userData.part = 'glass';
    s.parent.add(plane);
    this.screenPlane = plane;
  }

  setScreen(img) {
    if (!this.sctx || !img) return;
    // three.js allocates the texture once at its first size: a new size needs a new allocation
    if (this.screenCanvas.width !== img.width) { this.screenCanvas.width = img.width; this.screenCanvas.height = img.height; this.tex.dispose(); }
    this.sctx.putImageData(img, 0, 0);
    this.tex.needsUpdate = true;
    this.dirty = true;
  }

  // px: 12 x [r, g, b (0..255), v (0..1)], the firmware's light engine output, left to right along the band
  setEdge(px) {
    if (!this.bandU) return;
    const key = px.map(q => q.join()).join();
    if (key === this.lastEdge) return;
    this.lastEdge = key;
    px.forEach((q, i) => this.bandU.led.value[i].set(lin(q[0]), lin(q[1]), lin(q[2]), q[3]));
    for (let i = 0; i < 12; i++) this.parts[`led_${i}`].material.emissive.setRGB(lin(px[i][0]) * px[i][3], lin(px[i][1]) * px[i][3], lin(px[i][2]) * px[i][3]);
    this.zoneLights.forEach((l, z) => {
      let r = 0, g = 0, b = 0, v = 0;
      for (let i = 4 * z; i < 4 * z + 4; i++) { r += px[i][0] * px[i][3]; g += px[i][1] * px[i][3]; b += px[i][2] * px[i][3]; v += px[i][3]; }
      if (v > 0.001) l.color.setRGB(r / v / 255, g / v / 255, b / v / 255, THREE.SRGBColorSpace);
      l.intensity = v / 4 * 0.06;
    });
    this.dirty = true;
  }

  // turn about the vertical axis, tilt, and 0..1 apart (front to back, in stacking order)
  setPose({ rotY = this.pose.rotY, rotX = this.pose.rotX, explode = this.pose.explode }) {
    this.pose = { rotY, rotX, explode };
    this.dirty = true;
    this.pivot.rotation.set(rotX, rotY, 0);
    if (!this.root) return;
    const step = (this.size.z * 0.55 * explode) / S;
    for (const o of [...Object.values(this.parts), this.screenPlane].filter(Boolean)) {
      o.position.copy(o.userData.base);
      o.position.z += (this.layer[o.userData.part] || 0) * step;
    }
  }

  resize() {
    const dpr = Math.min(devicePixelRatio, quality.cap) * quality.scale;
    let w = this.el.clientWidth * this.widen * dpr, h = this.el.clientHeight * dpr;
    if (!w || !h) return;
    const k = Math.min(1, Math.sqrt(4.2e6 / (w * h)));   // at most about 4 megapixels a view
    w = Math.round(w * k); h = Math.round(h * k);
    if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; }
    this.camera.aspect = w / h;
    this.fit();
    this.dirty = true;
  }

  // the camera distance that keeps the framed thing inside the element (not the widened canvas)
  fit() {
    if (!this.size) { this.camera.updateProjectionMatrix(); return; }
    const a = this.camera.aspect / this.widen, t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    let target = new THREE.Vector3(), fw = this.size.x, fh = this.size.y;
    if (this.frame === 'chin' && this.parts.band) {
      this.pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(this.parts.band);
      target = b.getCenter(new THREE.Vector3());
      fw = b.max.x - b.min.x; fh = b.max.y - b.min.y;
    }
    const d = Math.max(fh / 2 * (1 + 2 * this.pad) / t, fw / 2 * (1 + 2 * this.pad) / (t * a)) + this.size.z / 2;
    if (this.controls && this.placed) { this.camera.position.setLength(Math.max(this.camera.position.length(), d)); }
    else this.camera.position.set(target.x, target.y, d);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.placed = true;
    this.home = d;
  }
  // interactive views: back to the framing distance, looking straight on (the pivot carries the pose)
  reset(dist = this.home) { this.camera.position.set(0, 0, dist); this.controls?.target.set(0, 0, 0); this.controls?.update(); this.dirty = true; }

  // where a part's centre lands in the element, as fractions of its width and height (front views place buttons by it)
  where(name) {
    const o = this.parts?.[name];
    if (!o) return null;
    this.pivot.updateMatrixWorld(true);
    const q = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).project(this.camera);
    const x = (q.x + 1) / 2 * this.widen - (this.widen - 1) / 2;
    return [x, (1 - q.y) / 2];
  }
  // a part's projected box in the element: [x, y, w, h] fractions
  rect(name) {
    const o = this.parts?.[name];
    if (!o) return null;
    this.pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), xs = [], ys = [];
    for (let i = 0; i < 8; i++) {
      const q = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.camera);
      xs.push((q.x + 1) / 2 * this.widen - (this.widen - 1) / 2); ys.push((1 - q.y) / 2);
    }
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
  }

  // draws only when something changed: the page keeps several of these alive
  render() {
    if (this.controls?.update()) this.dirty = true;
    if (!this.dirty || !this.w) return;
    const r = renderer(), c = r.domElement;
    if (c.width < this.w || c.height < this.h) r.setSize(Math.max(c.width, this.w), Math.max(c.height, this.h), false);
    r.setViewport(0, 0, this.w, this.h);
    r.setScissor(0, 0, this.w, this.h);
    r.render(this.scene, this.camera);
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.ctx.drawImage(c, 0, c.height - this.h, this.w, this.h, 0, 0, this.w, this.h);
    this.dirty = false;
  }
}

// Plain GLB viewer (the boards), its own context: made only when a board is picked.
export class GlbView {
  constructor(el) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, quality.cap));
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
    this.loads = 0;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }
  async load(url) {
    const gen = ++this.loads;   // only the latest request is shown
    const gltf = await new GLTFLoader().loadAsync(url);
    if (gen !== this.loads) return this;
    if (this.root) this.scene.remove(this.root);
    const root = this.root = gltf.scene;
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
