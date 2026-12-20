import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const $ = (id) => document.getElementById(id),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(39, 1, 0.1, 140),
  r = new T.WebGLRenderer({ antialias: true }),
  canvas = r.domElement
document.body.append(canvas)
r.shadowMap.enabled = true
r.shadowMap.type = T.PCFSoftShadowMap
const controls = new OrbitControls(cam, canvas)
controls.target.set(0, 0, 0)
cam.position.set(4, 11, 17)
controls.minDistance = 6
controls.maxDistance = 36
controls.maxPolarAngle = 1.43
controls.enablePan = false
onresize = () => {
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  r.setSize(innerWidth, innerHeight)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
onresize()
const sun = new T.DirectionalLight(0xffdfaa, 2.25),
  ambient = new T.HemisphereLight(0xfff9e6, 0x838d98, 1.65)
sun.position.set(-15, 17, -8)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 })
sun.shadow.normalBias = 0.026
scene.add(sun, ambient)
scene.background = new T.Color(0xe1e4cd)
scene.fog = new T.FogExp2(0xe1e4cd, 0.015)
let seed = 928
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  pick = (a) => a[Math.floor(rand() * a.length)],
  { sin, cos, abs, max, min, hypot } = Math
const river = (z) => -6 + 1.3 * sin(z * 0.34),
  H = (x, z) => {
    let d = abs(x - river(z))
    return (
      min(0.25, (d - 2.3) * 0.58) +
      (0.07 * sin(x) + 0.08 * cos(z * 0.7)) * min(1, abs(d - 2.3)) +
      max(0, hypot(x, z) - 10) * (0.22 + 0.13 * sin(x * 0.44) * cos(z * 0.28))
    )
  }
const ground = new T.PlaneGeometry(100, 100, 180, 180).rotateX(-Math.PI / 2),
  p = ground.attributes.position,
  col = []
for (let i = 0; i < p.count; i++) {
  let x = p.getX(i),
    z = p.getZ(i),
    y = H(x, z)
  p.setY(i, y)
  let c = new T.Color(
    y < 0.11
      ? 0xc1ac78
      : hypot(x, z) < 2.25 + rand() * 0.4
        ? 0xa68358
        : 0x9a994f,
  ).lerp(
    new T.Color(0x345d38),
    max(0, 0.32 + 0.28 * sin(z * 1.3 + x) + rand() * 0.19),
  )
  col.push(c.r, c.g, c.b)
}
ground.setAttribute('color', new T.Float32BufferAttribute(col, 3))
ground.computeVertexNormals()
const land = new T.Mesh(
  ground,
  new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
)
land.receiveShadow = true
scene.add(land)
let parts = []
const rock = new T.IcosahedronGeometry(1, 0),
  cone = new T.ConeGeometry(1, 1, 8).toNonIndexed(),
  box = new T.BoxGeometry().toNonIndexed()
function shape(g, c, x, y, z, w, h, d, a = 0, b = 0, parent = null) {
  if (parent) {
    let m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color: c, flatShading: true }),
    )
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(0, b, a)
    m.castShadow = true
    parent.add(m)
    return m
  }
  let q = g.clone().scale(w, h, d).rotateZ(a).rotateY(b).translate(x, y, z),
    color = new T.Color(c),
    v = []
  for (let i = 0; i < q.attributes.position.count; i++)
    v.push(color.r, color.g, color.b)
  q.setAttribute('color', new T.Float32BufferAttribute(v, 3))
  parts.push(q)
}

const time = { value: 0 }
function flush(wind = false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
  })
  if (wind)
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.clock = time
      shader.vertexShader =
        'uniform float clock;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 vec3 transformed=position;
 float gust=sin(position.x*.88+position.z*.51-clock*1.9)+.4*sin(position.z*3.+clock*3.);
 transformed.x+=gust*.075*step(.5,uv.y);
 `,
        )
    }
  const mesh = new T.Mesh(mergeGeometries(parts), mat)
  mesh.castShadow = !wind
  mesh.receiveShadow = true
  scene.add(mesh)
  parts = []
}
// Grain, moss, soil and passing patches of shade in world space.
land.material.onBeforeCompile = (shader) => {
  shader.uniforms.clock = time
  shader.vertexShader =
    'varying vec2 field;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfield=position.xz;',
    )
  shader.fragmentShader =
    `varying vec2 field; uniform float clock;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float noise2(vec2 p){
 vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float grain=noise2(field*13.)*.27+noise2(field*4.)*.31+noise2(field*45.)*.17;
 diffuseColor.rgb*=.62+grain;
 diffuseColor.rgb*=.73+.38*smoothstep(.18,.68,noise2(field*.105+clock*.035));
 `,
    )
}
for (let i = 0; i < 510; i++) {
  const x = rand() * 56 - 28,
    z = rand() * 56 - 28,
    y = H(x, z),
    s = 0.6 + rand() * 1.02
  if (y < 0.15 || hypot(x, z) < 8.6 || (z > 0 && z < 16 && abs(x) < 9)) continue
  const pine = rand() < 0.58
  shape(box, 0x56392a, x, y + 1.85 * s, z, 0.24 * s, 3.9 * s, 0.24 * s)
  const palette = pine
    ? [0x173d32, 0x25563d, 0x397048, 0x648444]
    : pick([
        [0x45532b, 0x687a32, 0x97a33e, 0xb1ad4e],
        [0x713b1b, 0xa4551f, 0xcf802a, 0xe6a03a],
      ])
  for (let j = 0; j < 10; j++) {
    const angle = j * 2.4 + x,
      spread = (pine ? 1 - j * 0.085 : 0.8) * s,
      dx = cos(angle) * spread,
      dz = sin(angle) * spread,
      h = y + s * (1.65 + j * 0.31)
    if (j % 2 === 0)
      shape(
        box,
        0x513622,
        x + dx * 0.5,
        h - 0.2 * s,
        z + dz * 0.5,
        spread * 1.35,
        0.105 * s,
        0.105 * s,
        0.48,
        -angle,
      )
    shape(
      pine ? cone : rock,
      palette[Math.floor(j / 3)],
      x + dx,
      h,
      z + dz,
      spread * 1.2,
      1.16 * s,
      spread * 0.93,
      0.27,
      -angle,
    )
  }
  if (pine)
    shape(cone, 0x568146, x, y + 4.72 * s, z, 0.58 * s, 1.9 * s, 0.58 * s)
}
flush()
for (let i = 0; i < 480; i++) {
  let z = rand() * 44 - 22,
    x =
      i < 300
        ? river(z) + (rand() < 0.5 ? -1 : 1) * (1.65 + rand() * 1.2)
        : rand() * 44 - 22,
    s = rand() ** 3 * 0.65 + 0.06
  if (hypot(x, z) < 7) s *= 0.26
  shape(
    rock,
    pick([0x747269, 0x887e6d, 0xa39d89]),
    x,
    H(x, z),
    z,
    s,
    s * 0.77,
    s * 1.4,
    rand(),
    rand(),
  )
}
const blade = new T.BufferGeometry()
blade.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [-1, -0.5, 0, 1, -0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, -0.5, -1, 0, 0.5, 0],
    3,
  ),
)
blade.setAttribute(
  'uv',
  new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1], 2),
)
blade.computeVertexNormals()
for (let i = 0; i < 8000; i++) {
  let x = rand() * 34 - 17,
    z = rand() * 34 - 17,
    y = H(x, z)
  if (y < 0.1 || hypot(x, z) < 2.5) continue
  let s = 0.1 + rand() * 0.4,
    c = pick([0x799339, 0xa9b748, 0x547436, 0xb3ac49])
  for (let j = -1; j <= 1; j++)
    shape(blade, c, x + j * 0.06, y + s * 0.29, z, 0.05, s, 0.045, -j * 0.44)
  if (rand() < 0.08)
    shape(
      rock,
      pick([0xffcf42, 0xfff4ce, 0xa790d9]),
      x,
      y + s * 0.86,
      z,
      0.078,
      0.06,
      0.078,
    )
}
flush(true)
for (let i = 0; i < 13; i++) {
  let x = cos(i * 0.483) * 0.88,
    z = sin(i * 0.483) * 0.88
  shape(rock, 0x766d65, x, H(x, z) + 0.09, z, 0.28, 0.22, 0.28, 0, i)
}
flush()
const water = new T.Mesh(
  new T.PlaneGeometry(100, 100).rotateX(-Math.PI / 2),
  new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, light: { value: 1 } },
    vertexShader:
      'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform float time,light;void main(){float x=v.x,z=v.z,d=abs(x+6.-1.3*sin(z*.34));float u=x+6.-1.3*sin(z*.34);
float flow=z-time*.58;
float a=sin(flow*12.+sin(u*6.+time)+sin(z*3.))+sin(u*9.+flow*9.+sin(z*6.));
float band=sin(26.*u+sin(flow*3.)+sin(7.*flow+u));
vec3 c=mix(vec3(.012,.106,.132),vec3(.15,.48,.405),smoothstep(.1,2.4,d+.12*a));
float foam=smoothstep(2.02,2.32,d+.055*band)*(.28+.13*a);
gl_FragColor=vec4((c+.013*a+.014*band+.32*smoothstep(1.82,2.,a)+foam)*light,1.);
#include <colorspace_fragment>
}`,
  }),
)
scene.add(water)
function human(x, z, color) {
  const g = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    limbs = []
  scene.add(g)
  g.position.set(x, H(x, z), z)
  g.add(body)
  body.add(head)
  head.position.y = 1.69
  const skin = 0xbb754a,
    hair = 0x34231f
  const part = (parent, c, x, y, z, w, h, d, a = 0, geo = rock) =>
    shape(geo, c, x, y, z, w, h, d, a, 0, parent)
  part(body, skin, 0, 1.13, 0, 0.34, 0.46, 0.24)
  part(body, color, 0, 0.85, 0, 0.405, 0.52, 0.36, 0, cone)
  part(body, 0x462b20, 0, 0.94, 0, 0.335, 0.077, 0.27)
  part(body, color, 0, 1.23, 0.18, 0.15, 0.41, 0.09, -0.64)
  part(body, 0xeabcd0, 0, 1.26, 0.277, 0.05, 0.09, 0.04)
  part(head, skin, 0, 0, 0, 0.29, 0.34, 0.275)
  part(head, hair, 0, 0.16, -0.05, 0.34, 0.3, 0.33)
  part(head, hair, 0, -0.13, 0.134, 0.26, 0.24, 0.185)
  part(head, skin, 0, -0.035, 0.27, 0.065, 0.075, 0.066)
  for (let i = 0; i < 8; i++)
    part(
      head,
      hair,
      0.24 * sin(i * 0.785),
      0.16 + 0.04 * cos(i * 4),
      0.245 * cos(i * 0.785),
      0.118,
      0.175,
      0.116,
    )
  for (let j of [-1, 1]) {
    part(head, 0x281619, j * 0.103, 0.017, 0.237, 0.031, 0.04, 0.032)
    part(head, skin, j * 0.275, 0, 0, 0.058, 0.078, 0.055)
    const leg = new T.Group(),
      arm = new T.Group()
    g.add(leg)
    body.add(arm)
    limbs.push(leg, arm)
    leg.position.set(j * 0.137, 0.756, 0)
    arm.position.set(j * 0.325, 1.36, 0)
    part(leg, skin, 0, -0.32, 0, 0.13, 0.405, 0.137)
    part(leg, 0x57321d, 0, -0.57, 0, 0.124, 0.166, 0.137)
    part(leg, 0x452b20, 0, -0.678, 0.051, 0.13, 0.09, 0.21)
    part(arm, skin, 0, -0.29, 0, 0.118, 0.372, 0.123)
    part(arm, 0x623b23, 0, -0.49, 0, 0.121, 0.082, 0.125)
    part(arm, skin, 0, -0.614, 0.04, 0.098, 0.14, 0.119)
  }
  const load = new T.Group()
  body.add(load)
  load.position.set(0, 1.11, 0.55)
  for (let i = 0; i < 3; i++)
    part(
      load,
      0x6e4125,
      0,
      0.14 * (i % 2),
      0.085 * (i - 1),
      1.15,
      0.135,
      0.136,
      0,
      box,
    )
  load.visible = false
  g.userData = { limbs, load, body, head }
  return g
}
const man = human(1.7, 1, 0x784225),
  friend = human(4, -9, 0x8b3422)
friend.visible = false
let logs = [],
  wood = 0,
  lit = false,
  joined = false,
  dusk = false,
  target = null,
  t = 0
for (let [x, z] of [
  [-1.6, -3],
  [4, -2],
  [3.4, 4],
  [-1.3, 3.6],
  [6, 1],
  [1, -5.5],
  [6, -4],
  [0, 5],
  [5.8, 3.5],
]) {
  let g = new T.Group()
  g.position.set(x, H(x, z), z)
  scene.add(g)
  for (let j = -1; j <= 1; j++)
    shape(
      box,
      0x613620,
      0,
      0.15 + j * 0.045,
      j * 0.23,
      1.45,
      0.22,
      0.22,
      j * 0.12,
      0.32 * j,
      g,
    )
  let mark = shape(
    new T.OctahedronGeometry(0.2),
    0xffcd60,
    0,
    1,
    0,
    1,
    1,
    1,
    0,
    0,
    g,
  )
  mark.material.emissive.set(0xffa421)
  logs.push({ g, mark, x, z })
}
// Settlement orders begin only once both villagers are at the fire.
const circle = (radius, color) => {
  const m = new T.Mesh(
    new T.RingGeometry(radius - 0.045, radius, 48),
    new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      depthTest: false,
      transparent: true,
      opacity: 0.88,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 3
  m.visible = false
  scene.add(m)
  return m
}
const workers = [man, friend].map((g, i) => ({
  g,
  i,
  selected: true,
  ring: circle(0.55, 0xffdc84),
  job: 'Idle',
  auto: false,
  pile: null,
  dest: null,
  delay: 0,
}))
const huts = [],
  stock = [],
  guide = circle(1.55, 0x94ffae)
let placing = false,
  project = null,
  preview = null,
  hover = null,
  notice = '',
  until = 0
const gap = (a, b) => hypot(a.x - b.x, a.z - b.z)
const selected = () => workers.filter((w) => w.selected)
const available = () => logs.filter((p) => p.g.visible && !p.owner)
const bank = (p) => abs(p.z) < 6.9 && p.x < 7.5 && p.x > river(p.z) + 2.82
function message(s) {
  notice = s
  until = t + 2
  campUI()
}
let lastUI = ''
function campUI() {
  const state = [
    wood,
    placing,
    huts.length,
    Math.floor((project?.progress || 0) * 100),
    available().length,
    t < until ? notice : '',
    ...workers.map((w) => [w.selected, w.job, w.auto].join()),
  ].join('|')
  if (state === lastUI) return
  lastUI = state
  const group = selected(),
    n = group.length
  $('count').textContent =
    '2 people  ·  ' + wood + ' wood  ·  ' + huts.length + ' / 2 huts'
  $('stage').textContent = placing
    ? 'Choose a site'
    : project
      ? 'Construction  ·  ' + Math.floor(project.progress * 100) + '%'
      : huts.length === 2
        ? 'Settlement complete'
        : huts.length
          ? 'A home for each villager'
          : 'First settlement'
  $('goal').textContent =
    t < until
      ? notice
      : placing
        ? 'Place on green ground'
        : project
          ? 'Raising the thatch'
          : huts.length === 2
            ? 'Two homes by the fire'
            : wood >= 3
              ? !n
                ? 'Select a villager'
                : group.some((w) => ['Idle', 'Moving'].includes(w.job))
                  ? 'Place a thatched shelter'
                  : 'Wait for an idle builder'
              : 'Gather wood for a shelter'
  $('act').textContent = 'Gather'
  $('act').disabled =
    !n ||
    placing ||
    !available().length ||
    group.every((w) => w.auto || w.job === 'Building')
  $('build').disabled =
    !placing &&
    (wood < 3 ||
      !!project ||
      !n ||
      !group.some((w) => w.job === 'Idle' || w.job === 'Moving'))
  $('build').textContent = placing ? 'Cancel' : 'Hut · 3 wood'
  $('stop').disabled = !group.some(
    (w) => w.auto || ['Moving', 'Gathering'].includes(w.job),
  )
  $('all').textContent = n + ' selected'
  $('jobs').textContent = workers
    .map(
      (w) =>
        (w.selected ? '◆ ' : '◇ ') + (w.i ? 'River' : 'Ash') + ' · ' + w.job,
    )
    .join('     ')
}
function settle() {
  wood = 0
  target = null
  sunset(false)
  controls.mouseButtons.LEFT = null
  controls.mouseButtons.MIDDLE = T.MOUSE.ROTATE
  controls.mouseButtons.RIGHT = null
  $('chapter').textContent = '02   /   River camp'
  for (const id of ['build', 'stop', 'all', 'jobs']) $(id).hidden = false
  $('help').innerHTML =
    'Drag to select · Right-click to order<br>Middle drag to orbit · Space to select both'
  document.body.classList.add('camp')
  campUI()
}
function release(w) {
  w.auto = false
  if (w.job === 'Hauling' || w.job === 'Building') return false
  if (w.pile) w.pile.owner = null
  w.job = 'Idle'
  w.dest = w.pile = null
  w.delay = 0
  return true
}
function assign(w, p) {
  if (!p) return
  p.owner = w
  w.pile = p
  w.auto = true
  w.dest = p
  w.job = 'Gathering'
}
function nearest(w) {
  return available().sort(
    (a, b) => gap(w.g.position, a) - gap(w.g.position, b),
  )[0]
}
function gather(p = null) {
  if (!selected().length) return message('Select a villager first')
  if (p?.owner) return message('A villager is already collecting that bundle')
  for (const w of selected()) {
    if (w.job === 'Hauling') {
      w.auto = true
      continue
    }
    if (!release(w)) continue
    assign(w, p || nearest(w))
    p = null
  }
  campUI()
}
$('all').onclick = () => {
  workers.forEach((w) => (w.selected = true))
  campUI()
}
$('stop').onclick = () => {
  selected().forEach(release)
  campUI()
}
function makeHut() {
  const g = new T.Group()
  const add = (geo, c, x, y, z, a, b, d, angle = 0) =>
    shape(geo, c, x, y, z, a, b, d, angle, 0, g)
  for (let j = 0; j < 22; j++) {
    const a = (j * Math.PI) / 11
    if (cos(a) < 0.89)
      add(
        box,
        j % 2 ? 0x835533 : 0x693f26,
        sin(a) * 1.08,
        0.47,
        cos(a) * 1.08,
        0.34,
        1.42,
        0.34,
      )
  }
  for (let j = 0; j < 4; j++)
    add(
      cone,
      [0x865021, 0xb87b34, 0xd39743, 0xffcc6a][j],
      0,
      1.85 + j * 0.235,
      0,
      1.62 - j * 0.28,
      1.78 - j * 0.24,
      1.62 - j * 0.28,
    )
  for (let j of [-1, 1]) {
    add(box, 0x442718, j * 0.53, 0.65, 1, 0.14, 1.46, 0.16)
    add(box, 0x5d3c23, j * 0.13, 2.89, 0, 0.1, 0.97, 0.1, j * 0.43)
  }
  add(box, 0x492c18, 0, 1.28, 1.05, 1.46, 0.16, 0.16)
  scene.add(g)
  return g
}
function fits(p) {
  return (
    p &&
    gap(p, { x: 1.65, z: -1 }) > 2.12 &&
    hypot(p.x, p.z) > 3.33 &&
    hypot(p.x, p.z) < 6.6 &&
    p.x > river(p.z) + 4.35 &&
    huts.every((h) => gap(h, p) > 3.55) &&
    workers.every((w) => gap(w.g.position, p) > 1.7) &&
    logs.every((l) => !l.g.visible || gap(l, p) > 2.15)
  )
}
function cancel() {
  placing = false
  guide.visible = false
  if (preview) preview.visible = false
  hover = null
  campUI()
}
$('build').onclick = () => {
  if (placing) return cancel()
  placing = true
  notice = ''
  until = 0
  if (!preview) {
    preview = makeHut()
    for (const m of preview.children) {
      m.material.transparent = true
      m.material.opacity = 0.48
      m.castShadow = false
    }
  }
  campUI()
}
function showSite(p) {
  hover = p
  guide.visible = preview.visible = !!p
  if (!p) return
  preview.position.set(p.x, H(p.x, p.z), p.z)
  guide.position.copy(preview.position)
  const c = fits(p) ? 0x91ffa6 : 0xff5440
  guide.material.color.set(c)
  for (const m of preview.children) m.material.color.set(c)
}
function place(p) {
  const w = selected().find((w) => ['Idle', 'Moving'].includes(w.job))
  if (!w || wood < 3) return cancel()
  if (!fits(p)) return message('Leave space around the river, wood and camp')
  release(w)
  wood -= 3
  for (let i = 0; i < 3; i++) stock.pop().visible = false
  const g = makeHut()
  g.position.set(p.x, H(p.x, p.z), p.z)
  g.scale.y = 0.06
  project = { x: p.x, z: p.z, g, progress: 0 }
  w.job = 'Building'
  w.dest = { x: p.x, z: p.z + 1.47 }
  cancel()
}
// Build a small visibility graph around the circular obstacles only when a
// destination or the set of buildings changes.
function route(from, to) {
  const obstacles = [
    { x: 0, z: 0, r: 1.02 },
    ...[...huts, project].filter(Boolean).map((h) => ({ ...h, r: 1.33 })),
  ]
  function clear(a, b) {
    const x = b.x - a.x,
      z = b.z - a.z
    return obstacles.every((c) => {
      const f = max(
        0,
        min(1, ((c.x - a.x) * x + (c.z - a.z) * z) / (x * x + z * z || 1)),
      )
      return hypot(a.x + x * f - c.x, a.z + z * f - c.z) >= c.r - 0.001
    })
  }
  if (clear(from, to)) return []
  const nodes = [from, to]
  for (const c of obstacles)
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6,
        r = c.r * 1.06
      const p = { x: c.x + r * cos(angle), z: c.z + r * sin(angle) }
      if (p.x > river(p.z) + 2.83) nodes.push(p)
    }
  const dist = nodes.map(() => Infinity),
    prev = [],
    done = new Set()
  dist[0] = 0
  while (true) {
    let k = -1
    for (let i = 0; i < nodes.length; i++)
      if (!done.has(i) && dist[i] < (k < 0 ? Infinity : dist[k])) k = i
    if (k < 0) return []
    if (k === 1) break
    done.add(k)
    nodes.forEach((p, i) => {
      const d = dist[k] + gap(nodes[k], p)
      if (d < dist[i] && clear(nodes[k], p)) {
        prev[i] = k
        dist[i] = d
      }
    })
  }
  const path = []
  for (let k = prev[1]; k > 0; k = prev[k]) path.unshift(nodes[k])
  return path
}
function travel(w, dt) {
  const n = huts.length + Number(!!project)
  if (w.dest !== w.lastDest || w.obstacles !== n) {
    w.path = route(w.g.position, w.dest)
    w.lastDest = w.dest
    w.obstacles = n
  }
  if (!w.path.length) return walk(w.g, w.dest, dt)
  if (walk(w.g, w.path[0], dt)) w.path.shift()
  return false
}

function tickCamp(dt) {
  if (placing) showSite(hover)
  for (const w of workers) {
    const { g, dest } = w
    let moving = false,
      bend = 0
    if (dest) {
      moving = !travel(w, dt)
      if (!moving) {
        if (w.job === 'Gathering') {
          w.delay += dt
          bend = sin(w.delay * 4)
          if (w.delay >= 0.75) {
            w.delay = 0
            w.pile.g.visible = false
            w.pile.owner = null
            w.pile = null
            w.job = 'Hauling'
            g.userData.load.visible = true
            w.dest = { x: w.i ? -1.35 : 1.35, z: 0.93 }
          }
        } else if (w.job === 'Hauling') {
          g.userData.load.visible = false
          stock.push(
            shape(
              box,
              0x955526,
              1.65,
              0.43 + Math.floor(wood / 3) * 0.24,
              -1.3 + (wood % 3) * 0.29,
              1.35,
              0.22,
              0.26,
              0,
              0,
              scene,
            ),
          )
          wood++
          w.dest = null
          w.job = 'Idle'
          if (w.auto) assign(w, nearest(w))
          if (!w.dest) w.auto = false
        } else if (w.job === 'Building') {
          g.rotation.y = Math.PI
          bend = 0.45 + 0.42 * sin(t * 8)
          project.progress = min(1, project.progress + dt / 4)
          project.g.scale.y = 0.06 + 0.94 * project.progress
          if (project.progress >= 1) {
            huts.push(project)
            project = null
            w.job = 'Idle'
            w.dest = null
          }
        } else {
          w.job = 'Idle'
          w.dest = null
        }
      }
    }
    const sit = !w.dest && hypot(g.position.x, g.position.z) < 1.8
    if (sit) g.rotation.y = Math.atan2(-g.position.x, -g.position.z)
    pose(g, moving, bend, sit)
    w.ring.visible = w.selected
    w.ring.position.copy(g.position)
    w.ring.position.y += 0.04
  }
  campUI()
}
function cast(e) {
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  )
  return ray.intersectObject(land)[0]?.point
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointermove = (e) => {
  if (!joined) return
  if (placing) return showSite(cast(e))
  if (!start || start[2] !== 0 || e.pointerType === 'touch') return
  let [x, y] = start
  Object.assign($('drag').style, {
    display: 'block',
    left: min(x, e.clientX) + 'px',
    top: min(y, e.clientY) + 'px',
    width: abs(x - e.clientX) + 'px',
    height: abs(y - e.clientY) + 'px',
  })
}
canvas.onpointercancel = () => {
  start = null
  $('drag').style.display = 'none'
}
function order(e) {
  const [x, y, b] = start
  start = null
  $('drag').style.display = 'none'
  if (b === 1) return
  if (placing && hypot(e.clientX - x, e.clientY - y) > 5) return
  if (placing) return b === 2 ? cancel() : place(cast(e))
  if (hypot(e.clientX - x, e.clientY - y) > 5) {
    if (b !== 0 || e.pointerType === 'touch') return
    for (const w of workers) {
      const v = w.g.position.clone()
      v.y += 1
      v.project(cam)
      const a = ((v.x + 1) * innerWidth) / 2,
        c = ((1 - v.y) * innerHeight) / 2
      w.selected =
        (a - x) * (a - e.clientX) <= 0 && (c - y) * (c - e.clientY) <= 0
    }
    return campUI()
  }
  const p = cast(e)
  const unit = workers.find((w) => ray.intersectObject(w.g).length)
  if (unit && b === 0) {
    for (const w of workers)
      w.selected = e.shiftKey
        ? unit === w
          ? !w.selected
          : w.selected
        : unit === w
    return campUI()
  }
  const pile = logs.find((l) => l.g.visible && ray.intersectObject(l.g).length)
  if (pile) return gather(pile)
  if (
    !p ||
    !bank(p) ||
    hypot(p.x, p.z) < 1.1 ||
    [...huts, project].some((h) => h && gap(h, p) < 1.4)
  )
    return message('Choose open ground in the clearing')
  if (!selected().length) return message('Select a villager first')
  selected().forEach((w, i) => {
    if (!release(w)) return
    const offset = { x: p.x + (p.x > 6 ? -1 : 1), z: p.z }
    w.job = 'Moving'
    w.dest =
      i &&
      gap(offset, { x: 0, z: 0 }) > 1.1 &&
      [...huts, project].every((h) => !h || gap(offset, h) > 1.4)
        ? offset
        : { x: p.x, z: p.z }
  })
}
window.onkeydown = (e) => {
  if (!joined || e.repeat) return
  if (e.key === 'Escape') cancel()
  if (e.code === 'Space') {
    e.preventDefault()
    $('all').click()
  }
  if (e.code === 'KeyB') $('build').click()
  if (e.code === 'KeyG') $('act').click()
}

let gathering = 0
const busy = () => !!(target?.g || target?.delivery || target?.fire)
function ui() {
  if (joined) return campUI()
  $('act').disabled = busy()

  $('count').textContent = lit
    ? joined
      ? '2 people'
      : '1 person'
    : 'Wood  ' + wood + ' / 3'
  $('stage').textContent = joined
    ? 'Tribe founded'
    : lit
      ? 'Smoke on the wind'
      : wood === 3
        ? 'Spark'
        : 'The first night'
  $('goal').textContent = target?.delivery
    ? 'Carrying wood to the hearth'
    : target?.g
      ? 'Collecting wood…'
      : target?.fire
        ? 'Returning to the hearth…'
        : joined
          ? 'Two people share the first fire.'
          : lit
            ? 'Someone saw your smoke…'
            : wood === 3
              ? 'Return to the stone circle'
              : 'Gather three bundles of wood'
  $('act').textContent = joined
    ? 'Play again'
    : wood === 3
      ? 'Light fire'
      : 'Gather'
  $('act').hidden = lit && !joined
}
ui()
const flame = new T.PointLight(0xff721c, 0, 10)
flame.position.y = 1.35
scene.add(flame)
let sparks = []
for (let i = 0; i < 50; i++) {
  let m = new T.Mesh(
    i < 9 ? cone : rock,
    new T.MeshBasicMaterial({ color: i < 5 ? 0xff7220 : 0xffdc67 }),
  )
  scene.add(m)
  m.visible = false
  sparks.push(m)
}
function sunset(v) {
  dusk = v
  sun.intensity = v ? 0.27 : 2.25
  ambient.intensity = v ? 0.55 : 1.65
  ambient.color.set(v ? 0x7492e1 : 0xfff9e6)
  scene.background.set(v ? 0x5c6083 : 0xe1e4cd)
  scene.fog.color.copy(scene.background)
  water.material.uniforms.light.value = v ? 0.22 : 1
  $('sky').textContent = v ? 'Daylight' : 'Sunset'
}
$('sky').onclick = () => sunset(!dusk)
$('reset').onclick = () => location.reload()
const distance = (o) => hypot(o.x - man.position.x, o.z - man.position.z)
$('act').onclick = () => {
  if (joined) return gather()
  if (busy() || lit) return
  target =
    wood === 3
      ? { x: 1.1, z: 0.6, fire: true }
      : logs
          .filter((o) => o.g.visible)
          .sort((a, b) => distance(a) - distance(b))[0]
  ui()
}
let start,
  ray = new T.Raycaster()
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  start = [e.clientX, e.clientY, e.button]
}
canvas.onpointerup = (e) => {
  if (joined && start) return order(e)
  if (lit) return
  if (busy() || !start || hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
    return
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  )
  if (!lit && wood < 3)
    for (let o of logs)
      if (o.g.visible && ray.intersectObject(o.g).length) {
        target = o
        ui()
        return
      }
  let hit = ray.intersectObject(land)[0]
  if (!hit) return
  let { x, z } = hit.point
  if (!lit && wood === 3 && hypot(x, z) < 1.5) {
    $('act').click()
    return
  }
  if (abs(z) > 7 || x > 8 || x < river(z) + 2.8) {
    $('goal').textContent = 'Stay in the clearing on this bank'
    setTimeout(ui, 1700)
    return
  }
  target = { x, z }
}
function walk(g, o, dt) {
  let p = g.position,
    dx = o.x - p.x,
    dz = o.z - p.z,
    d = hypot(dx, dz),
    step = min(d, dt * 3.5)
  if (d > 0.1) {
    g.rotation.y = Math.atan2(dx, dz)
    p.z += (dz / d) * step
    p.x = max(river(p.z) + 2.77, p.x + (dx / d) * step)
    p.y = H(p.x, p.z)
  }

  return d <= 0.1
}
function pose(g, moving, bend, seated) {
  const { body, limbs, head, load } = g.userData
  const step = moving ? sin(t * 12) : 0
  body.position.y =
    (seated ? -0.53 : 0) + abs(step) * 0.045 + 0.018 * sin(3 * t) - bend * 0.36
  body.rotation.x = bend * 0.55 + (moving ? 0.09 : 0)
  head.rotation.y = moving ? 0 : 0.22 * sin(t * 1.33)
  head.rotation.x = seated ? 0.19 : 0
  for (let i = 0; i < 4; i += 2) {
    const stride = step * (i === 0 ? 1 : -1)
    limbs[i].position.y = seated ? 0.226 : 0.756
    limbs[i].rotation.x = seated ? -1.36 : stride * 0.57
    limbs[i + 1].rotation.x = load.visible
      ? -1.13
      : seated
        ? -0.68
        : -stride * 0.53 - bend * 0.38
  }
}
const birds = []
for (let i = 0; i < 6; i++) {
  const g = new T.Group()
  scene.add(g)
  for (let j of [-1, 1])
    shape(rock, 0x302e28, j * 0.14, 0, 0, 0.19, 0.033, 0.077, 0, 0, g)
  birds.push(g)
}
const smoke = Array.from({ length: 14 }, () => {
  const m = new T.Mesh(
    rock,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      color: 0xa9b2bc,
    }),
  )
  scene.add(m)
  return m
})
function wildlife() {
  birds.forEach((b, i) => {
    const a = 0.34 * t + i * 0.19
    b.position.set(-5 + 3 * cos(a), 3 + 0.4 * sin(i * 8), -6 + 4 * sin(a))
    b.rotation.y = -a
    b.children.forEach((w, j) => {
      w.rotation.z = (j ? 1 : -1) * 0.72 * sin(t * 10 + i)
      w.position.y = 0.1 * sin(t * 10 + i)
    })
  })
  smoke.forEach((m, i) => {
    m.visible = lit
    if (!lit) return
    const f = (i / 14 + t * 0.24) % 1
    m.position.set(
      f * f * 1.8 + 0.12 * sin(t + f * 7),
      1.55 + f * 4,
      0.18 * sin(f * 6 - t),
    )
    m.scale.setScalar(0.16 + f * 0.48)
    m.material.opacity = 0.18 * (1 - f)
  })
}
let last = performance.now()
function draw(now) {
  let dt = max(0, min(0.1, (now - last) / 1000))
  last = now
  t += dt
  water.material.uniforms.time.value = t
  for (let o of logs) {
    o.mark.position.y = 1 + sin(t * 3 + o.x) * 0.1
    o.mark.visible = joined ? !o.owner : wood < 3
  }

  time.value = t
  wildlife()
  let walking = false
  if (!joined && target) {
    walking = !walk(man, target, dt)
    if (!walking) {
      if (target.g) {
        gathering += dt
        if (gathering >= 0.68) {
          gathering = 0
          target.g.visible = false
          man.userData.load.visible = true
          target = { x: 1.14, z: 0.65, delivery: true }
          ui()
        }
      } else {
        if (target.delivery) {
          man.userData.load.visible = false
          shape(
            box,
            0x48271b,
            0,
            0.46 + wood * 0.13,
            0,
            1.22,
            0.2,
            0.25,
            0,
            wood * 2,
            scene,
          )
          wood++
        }
        if (target.fire) {
          lit = friend.visible = true
          sunset(true)
        }
        target = null
        ui()
      }
    }
  }
  const sitting = lit && !target && hypot(man.position.x, man.position.z) < 1.65
  if (sitting) man.rotation.y = Math.atan2(-man.position.x, -man.position.z)
  if (!joined) pose(man, walking, sin((gathering / 0.68) * Math.PI), sitting)
  if (lit) {
    if (!joined && walk(friend, { x: -1.28, z: -0.8 }, dt)) {
      joined = true
      settle()
      friend.rotation.y = Math.atan2(1.28, 0.8)
      ui()
    }
    if (joined) tickCamp(dt)
    else pose(friend, true, 0, false)
    flame.intensity = 18 + 2 * sin(t * 12) + sin(t * 25)
    sparks.forEach((m, i) => {
      m.visible = true
      let f = (i * 0.314 + t * 0.66) % 1,
        s = i < 9 ? 0.21 : 0.036 * (1 - f)
      m.position.set(
        sin(i * 7) * 0.29 + (i < 9 ? 0 : f * f),
        i < 9 ? 1.13 + sin(t * 7 + i) * 0.13 : 0.93 + f * 3,
        cos(i) * 0.3,
      )
      m.scale.set(s, i < 9 ? 1 + 0.5 * sin(t * 11 + i) : s, s)
      m.rotation.z = 0.18 * sin(t * 6 + i)
    })
  }
  controls.update()
  r.render(scene, cam)
  requestAnimationFrame(draw)
}
draw(last)
