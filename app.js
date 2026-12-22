const pane = document.querySelector('#pane').getContext('2d')
const weather = document.querySelector('#weather').getContext('2d')
const outside = document.querySelector('.outside')
const interior = document.querySelectorAll('.interior > *')
const control = document.querySelector('#motion')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const random = (min, max) => min + Math.random() * (max - min)
const {width, height} = pane.canvas

// Short slanted streaks behind the window, with longer streaks nearest the glass.
const rain = Array.from({length: 290}, () => ({
  x: random(0, width), y: random(0, height), speed: random(260, 680)
}))

// Coordinates are relative to the street image, before the camera offset.
const pools = [
  [807, 552, 24, 31, '255,197,100'], [511, 527, 9, 28, '255,78,43'],
  [548, 527, 9, 27, '255,78,43'], [649, 543, 55, 78, '255,196,160'],
  [1010, 643, 31, 44, '255,182,88'], [395, 601, 38, 52, '250,184,115']
]
const ripples = Array.from({length: 100}, (_, i) => ({
  pool: pools[i % pools.length], phase: Math.random(), rate: random(.65, 2.3)
}))
function drawWeather(dt, time) {
  weather.clearRect(0, 0, width, height)
  weather.lineWidth = .85
  weather.strokeStyle = 'rgba(251,237,217,.22)'
  weather.beginPath()
  for (const r of rain) {
    r.y += dt * r.speed
    r.x -= dt * r.speed * .09
    if (r.y > height || r.x < 0) { r.y = 0; r.x = random(0,width) }
    weather.moveTo(r.x, r.y)
    weather.lineTo(r.x + r.speed * .0018, r.y - r.speed * .02)
  }
  weather.stroke()
  for (const ripple of ripples) {
    const [x,y,w,h,rgb] = ripple.pool
    ripple.phase += dt * ripple.rate
    if (ripple.phase >= 1 || !ripple.x) {
      ripple.phase %= 1
      ripple.x = x + random(-w,w)
      ripple.y = y + random(-h,h)
    }
    const strength = Math.sin(Math.PI * ripple.phase)
    weather.fillStyle = 'rgba(' + rgb + ',' + strength * .47 + ')'
    weather.fillRect(ripple.x, ripple.y, strength * 8, 1.2)
  }
  // Warm reflections from the tram lamp and the two brake lights.
  for(const [x,y,r,colour] of [[805,493,40,'255,178,85'],[509,470,19,'255,63,23'],[546,470,19,'255,63,23']]){
    const halo = weather.createRadialGradient(x,y,0,x,y,r)
    halo.addColorStop(0,'rgba('+colour+','+(.4+.1*Math.sin(time*1.6+x))+')')
    halo.addColorStop(1,'rgba('+colour+',0)')
    weather.fillStyle = halo
    weather.fillRect(x-r,y-r,r*2,r*2)
  }
}

// Beads gather on the pane, break free and leave a fading, irregular track.
const drops = Array.from({length: 65}, () => makeDrop(true))
function makeDrop(initial) {
  return {
    x: random(0,width), y: random(0,height*.85), radius: random(1,3.1),
    age: initial ? random(0,4) : 0, release: random(1.8,6.6),
    speed: 0, life: random(1.4,4.3), path: []
  }
}
function drawGlass(dt, time){
  pane.clearRect(0,0,width,height)
  for (const drop of drops){
    drop.age += dt
    const slide = drop.age - drop.release
    if (slide > drop.life || drop.y > height+6) {
      Object.assign(drop, makeDrop(false))
      continue
    }
    if (slide > 0) {
      const force = 30 + 55 * Math.sin(slide*5 + drop.radius*3)
      drop.speed = Math.max(0,drop.speed + dt*(force*drop.radius - drop.speed*1.6))
      drop.x += Math.sin(time*6 + drop.y*.09)*dt*drop.speed*.075
      drop.y += dt*drop.speed
      drop.path.push([drop.x,drop.y])
      if (drop.path.length > 22) drop.path.shift()
    }
    const {x,y,speed,path} = drop
    const radius = drop.radius * Math.min(1,drop.age/1.2)
    pane.globalAlpha = Math.min(1,(drop.life-slide)*2,drop.age)
    if(path.length>1){
      const trail = pane.createLinearGradient(x,path[0][1],x,y)
      trail.addColorStop(0,'#faead200')
      trail.addColorStop(1,'#faead25e')
      pane.strokeStyle = trail
      pane.lineWidth = 1.25
      pane.beginPath()
      for(const [px,py] of path) pane.lineTo(px,py)
      pane.stroke()
    }
    const bead = pane.createRadialGradient(x,y-radius*.4,0,x,y,radius*1.15)
    bead.addColorStop(0,'#180e0670')
    bead.addColorStop(.62,'#25160642')
    bead.addColorStop(.87,'#fff3d78a')
    bead.addColorStop(1,'#f5efe600')
    pane.fillStyle = bead
    pane.beginPath()
    pane.ellipse(x,y,radius,radius*(1.13+speed*.004),0,0,Math.PI*2)
    pane.fill()
    pane.fillStyle = '#fff5dbcc'
    pane.fillRect(x-radius*.5,y+radius*.52,radius*.76,.85)
  }
}

let targetX=0, targetY=0, x=0, y=0
window.addEventListener('pointermove', event => {
  if(event.pointerType !== 'mouse') return
  targetX = event.clientX / innerWidth - .5
  targetY = event.clientY / innerHeight - .5
})
document.documentElement.addEventListener('pointerleave', () => { targetX=targetY=0 })

let playing = !reduced.matches
let frame, previous, elapsed = 0
function tick(now){
  frame = requestAnimationFrame(tick)
  const delta = now - previous
  if(delta < 1000/32) return
  previous = now
  const dt = Math.min(.065,delta/1000)
  elapsed += dt
  x += (targetX-x)*(1-Math.exp(-dt*4))
  y += (targetY-y)*(1-Math.exp(-dt*4))
  // Keep the glass in the street's blending context, even during parallax.
  for (const layer of interior) layer.style.transform = 'translate3d('+(-x*14)+'px,'+(-y*7)+'px,0)'
  outside.style.transform = 'translate3d('+(-x*3)+'px,'+(-y*2)+'px,0)'
  drawWeather(dt,elapsed)
  drawGlass(dt,elapsed)
}

function update(){
  cancelAnimationFrame(frame)
  control.classList.toggle('paused', !playing)
  control.title = playing ? 'Pause motion' : 'Play motion'
  control.setAttribute('aria-label', control.title)
  if(playing && !document.hidden){
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }
}
control.onclick = () => { playing = !playing; update() }
document.addEventListener('visibilitychange',update)
reduced.onchange = () => { playing = !reduced.matches; update() }
update()

// Project the street photograph onto a shallow 3D street. The camera moves
// along the rails while the window, rain on glass and interface stay on board.
async function startRide() {
  const photo = document.querySelector('#street')
  const track = document.querySelector('#track')
  const replay = document.querySelector('#replay')
  replay.disabled = true
  await Promise.all([...document.images].map(image => image.decode()))
  const gl = track.getContext('webgl2', {alpha:false, antialias:false})
  if (!gl) return

  const program = gl.createProgram()
  function shader(type, source) {
    const part = gl.createShader(type)
    gl.shaderSource(part, '#version 300 es\n' + source)
    gl.compileShader(part)
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
    gl.attachShader(program, part)
  }

  shader(gl.VERTEX_SHADER, `
    layout(location=0) in vec3 world;
    uniform vec3 camera;
    out vec2 uv;
    const vec2 size = vec2(1585.,992.);
    const vec2 horizon = vec2(1032.,587.);
    const float focal = 1070.;
    void main() {
      uv = (horizon + world.xy * focal / world.z) / size;
      vec3 p = world - camera;
      vec2 projected = horizon + p.xy * focal / p.z;
      vec2 ndc = (projected / size * 2. - 1.) * vec2(1.,-1.);
      gl_Position = vec4(ndc * p.z, p.z - 2., p.z);
    }`)
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D street;
    uniform sampler2D wet;
    in vec2 uv;
    out vec4 pixel;
    void main() {
      vec3 scene = texture(street, uv).rgb;
      vec2 windowUV = (uv*vec2(1585.,992.)-vec2(400.,184.))/vec2(1185.,706.);
      vec4 rain = texture(wet, windowUV);
      pixel = vec4(scene * (1.-rain.a) + rain.rgb, 1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)

  // Intersect camera rays with the road and shop fronts. Estimated distances
  // in metres, using the wheel contact lines for the two vehicle fronts.
  function distanceAt(u, v) {
    // The two fences meet the pavement at different angles in the photograph.
    const ground = v-587
    // The overhead cross-wire hangs above the street, at one distance.
    const wire = Math.max(0, 1 - Math.abs(v-304)/105) *
      Math.max(0, Math.min(1, (u-833)/92, (1300-u)/94))
    const left = (1050-u)*.49
    const right = (u-1070)*.46
    let depth = Math.max(7, ground, left, right)
    depth += (64-depth)*wire
    // Blend the transition around the roof and sides, keeping the fronts rigid.
    const tramEdge = Math.max(1121-u, u-1255, 495-v, (1168-u)*.74+493-v)
    const taxiEdge = Math.max(902-u, u-965, 630-v)
    const blend = d => Math.max(0, Math.min(1, 1-d/55))
    const front = 125 - Math.max(0,1150-u)*.78
    depth += Math.max(0,front-depth)*blend(tramEdge)
    depth += Math.max(0,88-depth)*blend(taxiEdge)
    return 1070*3.5/depth
  }

  const vertices = [], triangles = []
  const cols = 317, rows = 248
  for (let j=0; j<=rows; j++) {
    for (let i=0; i<=cols; i++) {
      const u = i*5, v = j*4, z = distanceAt(u,v)
      vertices.push((u-1032)*z/1070, (v-587)*z/1070, z)
      if (j && i) {
        const d = j*(cols+1)+i, b = d-cols-1
        triangles.push(b-1,b,d, b-1,d,d-1)
      }
    }
  }
  gl.bindVertexArray(gl.createVertexArray())
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(triangles),gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  function texture(name,unit,source) {
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE)
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    gl.uniform1i(gl.getUniformLocation(program,name),unit)
  }
  texture('street',0,photo)
  texture('wet',1,weather.canvas)
  const camera = gl.getUniformLocation(program,'camera')
  const duration = 12
  let start = elapsed, last = -1

  // Use the rain clock so pausing, background tabs and reduced motion freeze
  // the whole scene together. Never reverse the route to fake an endless loop.
  function render() {
    if (elapsed !== last) {
      last = elapsed
      const t = Math.min(1,(elapsed-start)/duration)
      const travel = 2.85 * (t - Math.sin(2*Math.PI*t)/(2*Math.PI))
      const speed = Math.sin(t*Math.PI)**2
      const bounce = .003 * speed * (Math.sin(travel*8)+.35*Math.sin(travel*22))
      gl.uniform3f(camera, .008 * speed * Math.sin(travel*3.7),bounce,travel)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,weather.canvas)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_INT,0)
    }
    if (playing && !document.hidden) pending = requestAnimationFrame(render)
  }

  // The existing weather canvas now supplies the street's wet reflections.
  weather.canvas.hidden = true
  track.hidden = false
  replay.disabled = false
  let pending
  function resume() {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(render)
  }
  replay.onclick = () => {
    if (!playing) control.click()
    start = elapsed
    last = -1
  }
  control.addEventListener('click',resume)
  document.addEventListener('visibilitychange',resume)
  reduced.addEventListener('change',resume)
  track.addEventListener('webglcontextlost', () => {
    track.hidden = true
    weather.canvas.hidden = false
    replay.disabled = true
  })
  render()
}
startRide()

// The old street stays live behind this second view through the same glass.
const windowView = document.querySelector('#destination')
const stops = document.querySelectorAll('.route a[data-scene]')
const hero = document.querySelector('.hero')
const scenes = new Map()
let trip, frameId, deadline

function loadScene(link) {
  if (!scenes.has(link)) {
    const photo = new Image()
    photo.src = 'assets/tram/' + link.dataset.scene + '.webp'
    scenes.set(link, photo.decode().then(() => photo, () => null))
  }
  return scenes.get(link)
}

// Project camera rays onto a road and a row of buildings. Their intersection
// follows the kerb, so the pavement travels faster than the distant windows.
function buildCamera() {
  const gl = windowView.getContext('webgl2', { alpha:false, antialias:false })
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, source) {
    const part = gl.createShader(type)
    gl.shaderSource(part, '#version 300 es\n' + source)
    gl.compileShader(part)
    gl.attachShader(program, part)
  }
  attach(gl.VERTEX_SHADER, `
    out vec2 screen;
    void main() {
      screen = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(screen * 2. - 1., 0., 1.);
    }
  `)
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    in vec2 screen;
    uniform sampler2D street;
    uniform float t;
    uniform vec3 lens;
    uniform vec2 kerb;
    out vec4 colour;
    void main() {
      // Metres, with the lens 3.5 m above the road, looking slightly right.
      vec2 size = vec2(1586., 992.);
      vec2 centre = vec2(.5, kerb.y);
      vec2 ray = (vec2(screen.x, 1.-screen.y) - .5) * lens.z + lens.xy - centre;
      ray *= size / 1110.;
      vec3 eye = vec3(-1.06, 0., 1.05) * t;
      vec3 direction = vec3(ray, 1.);
      float wall = (12. - eye.x - kerb.x * eye.z) / max(.01, ray.x + kerb.x);
      float road = 3.5 / max(.01, ray.y);
      vec3 point = eye + direction * min(85., min(wall, road));
      vec2 uv = centre + (point.xy / point.z) * 1110. / size;
      colour = texture(street, uv);
    }
  `)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  const travel = gl.getUniformLocation(program,'t')
  const lens = gl.getUniformLocation(program,'lens')
  const kerb = gl.getUniformLocation(program,'kerb')
  const streets = {
    market:[.55,.58], electronics:[.63,.60], office:[.47,.62], studio:[.57,.55]
  }
  return (photo, scene) => {
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo)
    gl.uniform2f(kerb,...streets[scene])
    // The portrait window cuts a narrower strip out of the same stage.
    const portrait = matchMedia('(max-aspect-ratio:2/3)').matches
    const field = portrait ? Math.min(1.46, .69 * innerHeight / innerWidth) : .91
    const centre = portrait ? .72 - field * (.28 - .2 * innerWidth / innerHeight) : .545
    gl.uniform3f(lens, centre, portrait ? .47 : .50, field)
    return progress => {
      gl.uniform1f(travel,1 - (1-progress)**2)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
}

let camera
function resetTrip() {
  cancelAnimationFrame(frameId)
  clearTimeout(deadline)
  hero.classList.remove('departing')
  if (trip) trip.link.removeAttribute('data-selected')
  trip = null
}

async function depart(event) {
  const link = event.currentTarget
  if (event.defaultPrevented || event.button || event.shiftKey || event.altKey ||
      event.metaKey || event.ctrlKey || reduced.matches || !playing) return
  event.preventDefault()
  if (trip) return
  const current = trip = { link }
  link.dataset.selected = ''
  const go = () => location.assign(link.href)
  // Never block the actual case study if a texture is unavailable.
  deadline = setTimeout(go, 2000)
  const photo = await loadScene(link)
  if (trip !== current) return
  if (!photo || reduced.matches || !playing) return go()
  if (camera === undefined) camera = buildCamera()
  if (!camera) return go()
  const draw = camera(photo, link.dataset.scene)
  const start = performance.now()
  hero.classList.add('departing')
  function render(now) {
    const t = Math.max(0, (now - start - 155) / 1390)
    draw(Math.min(t, 1))
    if (t < 1) frameId = requestAnimationFrame(render)
  }
  render(start)
  clearTimeout(deadline)
  deadline = setTimeout(go, 1540)
}

for (const link of stops) {
  link.addEventListener('click', depart)
  link.addEventListener('pointerenter', () => { if (!reduced.matches) loadScene(link) })
  link.addEventListener('focus', () => { if (!reduced.matches) loadScene(link) })
}
window.addEventListener('pageshow', event => { if (event.persisted) resetTrip() })
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && trip) resetTrip()
})

// Only start music on request. The tram controls work independently.
const music = document.querySelector('audio')
const sound = document.querySelector('#music')
function syncSound() {
  sound.setAttribute('aria-pressed', String(!music.paused))
  sound.title = music.paused ? 'Play background music' : 'Pause background music'
}
sound.addEventListener('click', () => {
  if (music.paused) {
    music.play().catch(() => {
      syncSound()
      if (music.error) sound.title = 'Music unavailable'
    })
  } else {
    music.pause()
  }
})
music.addEventListener('play', syncSound)
music.addEventListener('pause', syncSound)
window.addEventListener('pagehide', () => {
  music.pause()
  syncSound()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.pause()
})
