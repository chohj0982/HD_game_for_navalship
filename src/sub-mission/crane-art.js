import { ballastOf, craneDock, craneLoads } from '../crane-motion.js'

const palette = [
  ['#67b6d3', '#254e69', '#b6e3f0'],
  ['#85d3bb', '#2e6c63', '#c1f5e3'],
  ['#ffd08a', '#946339', '#fff0cc'],
]
function polygon(context, points, color) {
  context.beginPath()
  points.forEach(([x, y], index) => {
    if (index) context.lineTo(x, y)
    else context.moveTo(x, y)
  })
  context.closePath()
  context.fillStyle = color
  context.fill()
}

function line(context, x1, y1, x2, y2) {
  context.moveTo(x1, y1)
  context.lineTo(x2, y2)
}

function label(context, text, x, y) {
  context.font = '700 11px system-ui, sans-serif'
  context.textAlign = 'center'
  context.fillStyle = '#c1d8e2'
  context.fillText(text, x, y)
}

export function setupCraneCanvas(canvas) {
  const deviceScale = Math.min(window.devicePixelRatio || 1, 2)
  const bounds = canvas.getBoundingClientRect()
  const width = Math.max(1, bounds.width)
  const height = Math.max(1, bounds.height)
  canvas.width = Math.round(width * deviceScale)
  canvas.height = Math.round(height * deviceScale)
  const context = canvas.getContext('2d')
  context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0)
  const shade = context.createLinearGradient(0, 0, 0, height)
  shade.addColorStop(0, '#10283da0')
  shade.addColorStop(.65, '#132c4160')
  shade.addColorStop(1, '#102a3be8')
  return { context, width, height, shade }
}

function drawSystem(context, x, y, width, height, scene) {
  const center = x + width / 2
  const middle = y + height * .54
  const size = Math.min(height * .25, width * .09)
  const near = x + width * .22
  const far = x + width * .78
  context.strokeStyle = '#d2fbe8'
  context.lineWidth = 1.6
  context.beginPath()
  if (scene.theme === 'hull') {
    const hatch = scene.design.side === 'upper' ? near : far
    for (let ring = 0; ring < 6; ring += 1) {
      const rx = x + width * (.14 + ring * .144)
      line(context, rx, middle - size, rx, middle + size)
    }
    context.stroke()
    context.fillStyle = '#faf0b9'
    context.fillRect(hatch - size * .5, middle - size * .55, size, size * 1.1)
  } else if (scene.theme === 'general') {
    const battery = scene.design.battery.x === -2 ? near : x + width * .36
    context.fillStyle = '#ffb36b'
    for (let cell = 0; cell < 3; cell += 1) context.fillRect(battery - size + cell * size * .7, middle - size * .55, size * .5, size * 1.1)
    line(context, x + width * .12, middle + size, x + width * .88, middle + size)
    context.stroke()
  } else if (scene.theme === 'pipe') {
    const valve = scene.design.side === 'upper' ? near : far
    const offset = scene.design.side === 'upper' ? size * -1 : size
    context.moveTo(near, middle + offset)
    context.lineTo(center - size, middle + offset)
    context.lineTo(center + size, middle - offset)
    context.lineTo(far, middle - offset)
    context.stroke()
    context.beginPath()
    context.arc(valve, valve === near ? middle + offset : middle - offset, size * .71, 0, Math.PI * 2)
    context.fillStyle = '#287b6b'
    context.fill()
    context.stroke()
  } else if (scene.theme === 'noise') {
    const rotor = scene.design.slot === 'A' ? near + size : far - size
    context.arc(rotor, middle, size, 0, Math.PI * 2)
    context.stroke()
    context.beginPath()
    for (let blade = 0; blade < 3; blade += 1) {
      const angle = blade * 2 * Math.PI / 3
      line(context, rotor, middle, rotor + Math.cos(angle) * size, middle + Math.sin(angle) * size)
    }
    line(context, center - size, middle + size, center + size, middle + size)
    context.stroke()
  } else {
    const terminal = scene.device === 'lamp' ? near : far
    line(context, near, middle - size * .7, far, middle - size * .7)
    line(context, near, middle + size * .7, far, middle + size * .7)
    context.stroke()
    context.fillStyle = '#faf0b9'
    context.fillRect(terminal - 2, middle - size, 4, size * 2)
  }
}

function drawBlock(context, x, y, width, height, layer, orientation, scene, dim = false) {
  const [bright, dark, edge] = palette[layer]
  const lip = Math.min(6, height * .22)
  const slope = layer === 0 ? Math.min(16, width * .12) : 0
  const face = context.createLinearGradient(x, y, x, y + height)
  face.addColorStop(0, bright)
  face.addColorStop(.24, bright)
  face.addColorStop(1, dark)

  context.save()
  if (dim) context.globalAlpha = .78
  polygon(context, [[x, y + lip], [x + width, y + lip], [x + width - slope, y + height], [x + slope, y + height]], face)
  polygon(context, [[x, y + lip], [x + lip, y], [x + width - lip, y], [x + width, y + lip]], edge)
  context.fillStyle = dark
  context.fillRect(x + width * .17, y + height * .36, width * .66, height * .34)
  if (layer === 1) {
    drawSystem(context, x, y, width, height, scene)
  } else {
    for (let bolt = 1; bolt <= 5; bolt += 1) {
      context.fillStyle = edge
      context.fillRect(x + width * bolt / 6 - 1, y + height * .49, 2, 2)
    }
  }
  context.fillStyle = edge
  context.fillRect(x + slope + 3, y + height - 3, width - slope * 2 - 6, 1)
  if (layer === 2) {
    const joint = notchX(x + width / 2, width, orientation)
    context.fillStyle = '#261e25'
    context.fillRect(joint - 4, y + lip + 1, 8, height - lip - 4)
    context.fillStyle = '#fff4d4'
    context.fillRect(joint - 2, y + lip + 3, 4, height - lip - 7)
  }
  context.restore()
}

const notchX = (center, width, orientation) => center + (orientation === 'upper' ? -.28 : .28) * width

function drawPlatform(context) {
  const { width, height, rail, floor, rackX, bayX, supportY } = craneDock
  context.fillStyle = '#283e4f'
  context.fillRect(42, rail - 13, width - 84, 21)
  context.fillStyle = '#95a5ab'
  context.fillRect(42, rail - 13, width - 84, 2)
  context.fillStyle = '#bb9771'
  context.fillRect(42, rail + 4, width - 84, 4)
  context.strokeStyle = '#76909e'
  context.lineWidth = 1.8
  context.beginPath()
  for (let x = 50; x < width - 56; x += 22) line(context, x, rail + 1, x + 12, rail - 9)
  context.stroke()

  context.fillStyle = '#132a3c'
  context.fillRect(0, floor, width, height - floor)
  context.fillStyle = '#577e90'
  context.fillRect(0, floor, width, 4)
  context.strokeStyle = '#77969e59'
  context.setLineDash([9, 9])
  context.beginPath()
  line(context, 24, floor + 11, width - 24, floor + 11)
  context.stroke()
  context.setLineDash([])

  polygon(context, [[rackX - 185, supportY], [rackX + 185, supportY], [rackX + 163, floor], [rackX - 163, floor]], '#1c3b50')
  context.fillStyle = '#91afba'
  context.fillRect(rackX - 185, supportY, 370, 5)
  polygon(context, [[bayX - 147, floor], [bayX - 118, supportY + 9], [bayX + 118, supportY + 9], [bayX + 147, floor]], '#254456')
  context.fillStyle = '#608292'
  context.fillRect(bayX - 120, supportY + 9, 240, 5)
}

function drawLoad(context, pose, load, layer, orientation, run, active = false) {
  context.save()
  context.translate(pose.x, pose.y)
  context.rotate(pose.angle)
  drawBlock(context, -load.width / 2, -load.height / 2, load.width, load.height, layer, orientation, run)
  if (active) {
    const x = ballastOf(load, orientation)
    const y = -load.height / 2
    polygon(context, [[x - 13, y - 3], [x, y - 15], [x + 13, y - 3], [x, y + 6]], '#ffeba7')
    context.fillStyle = '#695833'
    context.fillRect(x - 2, y - 5, 4, 4)
  }
  context.restore()
}

function drawSupport(context, scene) {
  const { support, load, pose, phase } = scene
  if (!load) return
  const holding = phase === 'carry'
  const span = Math.cos(pose.angle) * load.width / 2
  for (const x of support.positions) {
    const covered = holding && Math.abs(pose.x - x) < span
    context.fillStyle = covered ? '#a4f6d8' : '#d6ad76'
    context.fillRect(x - craneDock.padWidth / 2, support.y, craneDock.padWidth, 5)
    context.fillStyle = '#3d5d61'
    context.fillRect(x - craneDock.padWidth / 2 + 3, support.y + 5, craneDock.padWidth - 6, 2)
  }
  if (load.part === 'cap') {
    const joint = notchX(support.x, load.width, scene.targetOrientation)
    context.fillStyle = '#f8e0a273'
    context.fillRect(joint - 4, support.y - load.height + 7, 8, load.height - 14)
  }
  if (!holding) return
  const mass = pose.x + Math.cos(pose.angle) * ballastOf(load, scene.orientation)
  const base = pose.y + load.height / 2
  context.strokeStyle = scene.centered ? '#adf1d1a8' : '#ddbb86aa'
  context.lineWidth = 2
  context.setLineDash([5, 6])
  context.beginPath()
  line(context, mass, base, mass, Math.min(craneDock.floor, support.y))
  context.stroke()
  context.setLineDash([])
}

function drawHoist(context, trolley, hook, holding) {
  const rail = craneDock.rail
  context.strokeStyle = '#c8dfed'
  context.lineWidth = 2.2
  context.beginPath()
  line(context, trolley - 4, rail + 7, hook.x - 4, hook.y - 14)
  line(context, trolley + 4, rail + 7, hook.x + 4, hook.y - 14)
  context.stroke()
  context.fillStyle = '#1a2c3a'
  context.fillRect(trolley - 19, rail - 12, 38, 21)
  context.fillStyle = '#e7ae69'
  context.fillRect(trolley - 16, rail - 10, 32, 13)
  context.fillStyle = '#765a49'
  context.fillRect(trolley - 9, rail - 7, 18, 6)
  context.fillStyle = '#ffe2a3'
  context.fillRect(trolley - 11, rail, 22, 2)

  const { x, y } = hook
  const jaw = holding ? 8 : 15
  const metal = holding ? '#c2f4db' : '#ffc98f'
  polygon(context, [[x - 13, y - 16], [x + 13, y - 16], [x + 8, y - 6], [x - 8, y - 6]], metal)
  context.strokeStyle = metal
  context.lineWidth = 3.4
  context.beginPath()
  for (const side of [-1, 1]) {
    context.moveTo(x + side * 7, y - 8)
    context.lineTo(x + side * jaw, y + 1)
    context.lineTo(x + side * (jaw - 4), y + 3)
  }
  context.stroke()
}

function drawStrike(context, strike, reduced) {
  if (!strike || strike.age >= 1) return
  const color = strike.kind === 'missed' ? '#ff9d81' : strike.kind === 'precise' ? '#d0ffe3' : '#ffe1a4'
  const reach = reduced ? 12 : 6 + strike.age * 31
  context.save()
  context.globalAlpha = 1 - strike.age
  context.strokeStyle = color
  context.lineWidth = 3
  context.beginPath()
  line(context, strike.x - reach, strike.y, strike.x + reach, strike.y)
  if (!reduced) {
    for (let i = -2; i <= 2; i += 1) {
      const x = strike.x + i * reach / 2
      const y = strike.y - (19 - Math.abs(i) * 3) * strike.age
      line(context, x, y, x + i * 3, y - 6)
    }
  }
  context.stroke()
  context.restore()
}

function drawFault(context, fault, support, load, orientation, target) {
  if (!fault) return
  const notch = fault.issue === 'notch'
  const side = fault.issue === 'left' ? 1 : 0
  const x = notch ? notchX(fault.pose.x, load.width, orientation) : fault.strike?.x ?? fault.pose.x
  const y = notch ? fault.pose.y : fault.strike?.y ?? fault.pose.y + load.height / 2
  const goal = notch ? notchX(support.x, load.width, target) : support.positions[side]
  const goalY = notch ? y : support.y
  context.strokeStyle = '#ff9d81'
  context.lineWidth = 2.5
  context.beginPath()
  context.ellipse(x, y, 12, 8, 0, 0, 2 * Math.PI)
  context.stroke()
  context.setLineDash([6, 5])
  context.beginPath()
  line(context, x, y + 8, goal, goalY + 8)
  context.stroke()
  context.setLineDash([])
  context.fillStyle = '#ff9d81'
  context.fillRect(goal - 7, goalY - 3, 14, 6)
}

// 잠수함판: 조립대 뒤에 압력선체 링 단면을 그려, 링 블록 안에 갑판과 설비를 먼저 앉히는(선행 의장) 장면으로 보이게 한다.
function drawRing(context) {
  const { bayX, supportY } = craneDock
  const cx = bayX
  const cy = supportY - 92
  const radius = 214
  context.save()
  context.beginPath()
  context.rect(0, 60, craneDock.width, craneDock.floor - 60)
  context.clip()
  context.lineWidth = 16
  context.strokeStyle = '#7fb8cc2e'
  context.beginPath()
  context.arc(cx, cy, radius, 0, Math.PI * 2)
  context.stroke()
  context.lineWidth = 2
  context.strokeStyle = '#a6deef55'
  context.beginPath()
  context.arc(cx, cy, radius - 9, 0, Math.PI * 2)
  context.stroke()
  context.setLineDash([6, 8])
  context.beginPath()
  context.arc(cx, cy, radius + 9, 0, Math.PI * 2)
  context.stroke()
  context.setLineDash([])
  context.restore()
  context.font = '700 12px system-ui, sans-serif'
  context.textAlign = 'center'
  context.fillStyle = '#a6deefaa'
  context.fillText('압력선체 링 단면', cx, cy - radius + 30)
}

export function drawCrane({ context, width, height, shade }, scene) {
  context.clearRect(0, 0, width, height)
  context.fillStyle = shade
  context.fillRect(0, 0, width, height)
  context.save()
  context.scale(width / craneDock.width, height / craneDock.height)
  drawPlatform(context)
  drawRing(context)
  for (const [index, layer] of scene.placed.entries()) {
    drawLoad(context, layer.pose, craneLoads[index], index, layer.orientation, scene.run)
  }
  drawSupport(context, scene)
  if (scene.load) {
    drawLoad(context, scene.pose, scene.load, scene.placed.length, scene.orientation, scene.run, scene.phase !== 'loose')
    drawFault(context, scene.fault, scene.support, scene.load, scene.orientation, scene.targetOrientation)
  }
  drawHoist(context, scene.trolley, scene.hook, scene.phase === 'carry')
  drawStrike(context, scene.strike, scene.reduced)
  context.restore()
  label(context, '적재대', width * craneDock.rackX / craneDock.width, height - 8)
  label(context, '링 블록 조립대', width * craneDock.bayX / craneDock.width, height - 8)
}

export function mountCompletedHull(canvas, run) {
  function paint() {
    const { context, width, height, shade } = setupCraneCanvas(canvas)
    context.fillStyle = shade
    context.fillRect(0, 0, width, height)
    const base = run.assembly.layers[0].pose
    const water = height * .79
    context.strokeStyle = '#75bbcd60'
    context.beginPath()
    for (let ripple = 0; ripple < 3; ripple += 1) {
      const spread = width * (.29 + ripple * .046)
      line(context, width / 2 - spread, water + ripple * 5, width / 2 + spread, water + ripple * 5)
    }
    context.stroke()
    context.save()
    context.translate(width / 2, water)
    context.scale(width / 580, height / 180)
    context.translate(-base.x, -base.y - craneLoads[0].height / 2)
    for (const [index, layer] of run.assembly.layers.entries()) {
      drawLoad(context, layer.pose, craneLoads[index], index, layer.orientation, run)
    }
    context.restore()
  }
  const observer = new ResizeObserver(paint)
  observer.observe(canvas)
  paint()
  return () => observer.disconnect()
}
