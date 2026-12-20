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
let gathering = 0
const busy = () => !!(target?.g || target?.delivery || target?.fire)
function ui() {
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
  if (joined) return location.reload()
  if (busy()) return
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
canvas.onpointerdown = (e) => (start = [e.clientX, e.clientY])
canvas.onpointerup = (e) => {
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
    o.mark.visible = wood < 3
  }

  time.value = t
  wildlife()
  let walking = false
  if (target) {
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
  pose(man, walking, sin((gathering / 0.68) * Math.PI), sitting)
  if (lit) {
    if (!joined && walk(friend, { x: -1.28, z: -0.8 }, dt)) {
      joined = true
      friend.rotation.y = Math.atan2(1.28, 0.8)
      ui()
    }
    pose(friend, !joined, 0, joined)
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
