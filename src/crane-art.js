import { craneDock, craneLoads } from './crane-motion.js'

const trackY = .13
export const craneLayerHeight = .111
const deckY = .849
const palette = [
  ['#67b6d3', '#254e69', '#b6e3f0'],
  ['#85d3bb', '#2e6c63', '#c1f5e3'],
  ['#ffd08a', '#946339', '#fff0cc'],
]
const fitColor = {
  precise: '#c6ffe5',
  contact: '#91ebce',
  missed: '#ff947b',
  moving: '#ffce8d',
}

export const craneHoist = .34
export const craneEmptyHook = .38
export const craneHeight = (index) => deckY - (index + 1) * craneLayerHeight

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

function drawDock({ context, width, height, shade }, rail, deck, pickup, center, ready) {
  context.clearRect(0, 0, width, height)
  context.fillStyle = shade
  context.fillRect(0, 0, width, height)

  const left = width * .043
  const span = width - 2 * left
  context.fillStyle = '#192b3c'
  context.fillRect(left, rail, 6, deck - rail)
  context.fillRect(width - left - 6, rail, 6, deck - rail)
  context.fillStyle = '#536b7a'
  context.fillRect(left, rail, 2, deck - rail)
  context.fillRect(width - left - 6, rail, 2, deck - rail)

  context.fillStyle = '#283e4f'
  context.fillRect(left, rail - 13, span, 20)
  context.fillStyle = '#95a5ab'
  context.fillRect(left, rail - 13, span, 2)
  context.fillStyle = '#bb9771'
  context.fillRect(left, rail + 3, span, 4)
  context.strokeStyle = '#76909e'
  context.lineWidth = 1
  context.beginPath()
  for (let start = left + 7; start + 8 < width - left; start += 16) {
    line(context, start, rail + 1, start + 8, rail - 9)
  }
  context.stroke()

  context.fillStyle = '#152737'
  context.fillRect(0, deck + 4, width, height - deck)
  context.fillStyle = '#4d6673'
  context.fillRect(0, deck, width, 6)
  context.fillStyle = '#29404e'
  context.fillRect(0, deck + 8, width, 2)
  context.save()
  context.strokeStyle = '#ba9262'
  context.lineWidth = 2
  context.setLineDash([7, 6])
  context.beginPath()
  line(context, left, deck + 11, width - left, deck + 11)
  context.stroke()
  context.restore()

  context.fillStyle = ready ? '#7db9a7' : '#607f8f'
  context.fillRect(pickup - width * .183, deck - 2, width * .366, 6)
  context.fillStyle = '#a6cbd0'
  context.fillRect(center - width * .206, deck - 2, width * .412, 6)
  label(context, '적재대', pickup, deck + 26)
  label(context, '조립대', center, deck + 26)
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
  if (scene.theme === 'pipe') {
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

function drawTarget(context, x, y, half, height, tolerance, color) {
  context.save()
  context.fillStyle = '#83c8e120'
  context.fillRect(x - half, y, 2 * half, height)
  context.strokeStyle = color
  context.lineWidth = 1
  context.setLineDash([4, 4])
  context.strokeRect(x - half, y, 2 * half, height)
  context.setLineDash([])
  context.lineWidth = 2
  context.beginPath()
  for (const side of [-1, 1]) {
    const edge = x + side * half
    line(context, edge, y, edge - side * 10, y)
    line(context, edge, y, edge, y + 7)
    line(context, edge, y + height, edge - side * 10, y + height)
    line(context, edge, y + height, edge, y + height - 7)
  }
  context.stroke()
  context.fillStyle = '#a3d3e181'
  context.fillRect(x - tolerance, y + height + 4, 2 * tolerance, 2)
  context.fillStyle = '#d5f7f1'
  context.fillRect(x - 1, y + height + 2, 2, 6)
  context.restore()
}

function drawProjection(context, x, y, dockY, half, height, color, joint) {
  context.save()
  context.strokeStyle = color
  context.globalAlpha = .55
  context.lineWidth = 1.2
  context.setLineDash([4, 5])
  context.beginPath()
  line(context, x - half, y + height, x - half, dockY)
  line(context, x + half, y + height, x + half, dockY)
  context.stroke()
  context.setLineDash([])
  context.globalAlpha = .17
  context.fillStyle = color
  context.fillRect(x - half, dockY, half * 2, height)
  context.globalAlpha = .9
  context.strokeRect(x - half, dockY, half * 2, height)
  if (joint !== null) context.strokeRect(joint - 3, dockY + 3, 6, height - 6)
  context.restore()
}

function drawMiss(context, failure, width, center, half, y, height, orientation) {
  const missX = failure.position * width
  const side = failure.issue === 'left' ? -1 : 1
  const differentNotch = failure.issue === 'notch'
  const intended = differentNotch ? notchX(center, half * 2, orientation) : center + side * half
  const actualNotch = orientation === 'upper' ? 'lower' : 'upper'
  const actual = differentNotch ? notchX(missX, half * 2, actualNotch) : missX + side * half
  const visibleActual = Math.max(6, Math.min(width - 6, actual))
  const seam = y + height + 5
  context.strokeStyle = fitColor.missed
  context.lineWidth = 1.8
  context.fillStyle = '#f1876746'
  context.fillRect(missX - half, y, half * 2, height)
  context.strokeRect(missX - half, y, half * 2, height)
  if (differentNotch) context.strokeRect(visibleActual - 3, y + 3, 6, height - 6)
  polygon(context, [[visibleActual - 4, seam + 6], [visibleActual + 4, seam + 6], [visibleActual, seam]], fitColor.missed)
  context.beginPath()
  line(context, visibleActual, seam, intended, seam)
  context.stroke()
  context.beginPath()
  context.arc(intended, seam, 3, 0, Math.PI * 2)
  context.fillStyle = fitColor.missed
  context.fill()
}

function drawHoist(context, trolley, rail, x, y, holding, ready) {
  context.strokeStyle = '#d6e2e7'
  context.lineWidth = 1.2
  context.beginPath()
  line(context, trolley - 3, rail + 7, x - 3, y - 9)
  line(context, trolley + 3, rail + 7, x + 3, y - 9)
  context.stroke()
  context.fillStyle = '#263543'
  context.fillRect(trolley - 14, rail - 11, 28, 19)
  context.fillStyle = '#ebac63'
  context.fillRect(trolley - 12, rail - 9, 24, 12)
  context.fillStyle = '#694d43'
  context.fillRect(trolley - 7, rail - 6, 14, 6)
  context.fillStyle = '#ffe3a4'
  context.fillRect(trolley - 10, rail, 20, 2)

  const spread = holding ? 6 : 11
  const metal = ready ? '#b2ebcc' : '#ffc881'
  polygon(context, [[x - 9, y - 11], [x + 9, y - 11], [x + 6, y - 3], [x - 6, y - 3]], metal)
  context.strokeStyle = metal
  context.lineWidth = 2.2
  context.beginPath()
  for (const side of [-1, 1]) {
    context.moveTo(x + side * 5, y - 5)
    context.lineTo(x + side * spread, y + 1)
    context.lineTo(x + side * (spread - 3), y + 2)
  }
  context.stroke()
}

function drawLanding(context, landing, width, height, blockHeight, reduce) {
  const { kind, layer, position, progress } = landing
  const color = fitColor[kind]
  const span = craneLoads[layer].width * width
  const x = position * width
  const y = craneHeight(layer) * height + blockHeight + 1
  context.save()
  context.strokeStyle = color
  context.globalAlpha = 1 - progress
  context.lineWidth = kind === 'precise' ? 3 : 2
  context.beginPath()
  line(context, x - span * .45, y, x + span * .45, y)
  context.stroke()
  if (!reduce && kind !== 'missed') {
    context.lineWidth = 1.5
    context.beginPath()
    for (let spark = -3; spark <= 3; spark += 1) {
      const start = x + spark * span / 7
      const rise = (18 + (3 - Math.abs(spark)) * 5) * progress
      line(context, start + spark * progress * 2.5, y - rise, start + spark * progress * 4, y - rise - 4)
    }
    context.stroke()
  }
  context.restore()
}

export function drawCrane(surface, scene) {
  const { context, width, height } = surface
  const rail = height * trackY
  const deck = height * deckY
  const center = width * craneDock.target
  const pickup = width * craneDock.pickup
  const blockHeight = height * craneLayerHeight - 3
  const trolley = scene.trolley * width
  const layer = scene.placed.length
  const load = craneLoads[layer]
  const x = scene.blockX * width
  const y = scene.blockY * height
  const parked = scene.phase === 'pickup' || scene.phase === 'complete'
  const holding = !parked && scene.phase !== 'gripping'

  drawDock(surface, rail, deck, pickup, center, scene.canLift && !holding)
  scene.placed.forEach(({ orientation }, index) => {
    const fitted = craneLoads[index]
    drawBlock(context, center - fitted.width * width / 2, craneHeight(index) * height, fitted.width * width, blockHeight, index, orientation, scene)
  })

  if (load) {
    const dockY = craneHeight(layer) * height
    const half = load.width * width / 2
    const fit = scene.judgement?.issue === null
    const guide = scene.judgement?.precise ? fitColor.precise : fitColor.contact
    drawTarget(context, center, dockY, half, blockHeight, load.tolerance * width, fit ? guide : scene.approaching ? fitColor.moving : '#94ccdf')
    if (layer === 2) {
      const joint = notchX(center, half * 2, scene.targetOrientation)
      context.fillStyle = '#b9f6e780'
      context.fillRect(joint - 4, dockY + 3, 8, blockHeight - 6)
    }
    if (scene.failure) drawMiss(context, scene.failure, width, center, half, dockY, blockHeight, scene.targetOrientation)
    if (holding) {
      if (scene.phase === 'carry' && !scene.failure) {
        const joint = layer === 2 ? notchX(x, half * 2, scene.orientation) : null
        drawProjection(context, x, y, dockY, half, blockHeight, fit ? guide : fitColor.moving, joint)
      }
      drawBlock(context, x - half, y, half * 2, blockHeight, layer, scene.orientation, scene)
    } else {
      const supplyY = craneHeight(0) * height
      drawBlock(context, pickup - half, supplyY, half * 2, blockHeight, layer, scene.orientation, scene, !scene.canLift)
      if (scene.canLift && scene.phase === 'pickup') {
        context.strokeStyle = '#e0fff05c'
        context.lineWidth = 1.4
        context.strokeRect(pickup - half - 3, supplyY - 3, half * 2 + 6, blockHeight + 6)
      }
    }
  }

  if (scene.landing) drawLanding(context, scene.landing, width, height, blockHeight, scene.reduce)
  const recentRelease = parked && scene.landing && scene.landing.kind !== 'missed'
  const restY = craneEmptyHook * height
  const releasedY = recentRelease ? craneHeight(scene.landing.layer) * height : restY
  const pulleyY = parked ? restY + (releasedY - restY) * (recentRelease ? (1 - scene.landing.progress) ** 2 : 0) : y
  drawHoist(context, trolley, rail, parked ? trolley : x, pulleyY, holding, scene.canLift || scene.judgement?.issue === null)
}

export function mountCompletedHull(canvas, run) {
  function paint() {
    const { context, width, height } = setupCraneCanvas(canvas)
    const water = height * .8
    const center = width / 2
    const scale = Math.min(width * 1.8, height * 4.5)
    const tierHeight = height * .2
    const backdrop = context.createLinearGradient(0, 0, 0, height)
    backdrop.addColorStop(0, '#14324828')
    backdrop.addColorStop(1, '#0c2638e6')
    context.fillStyle = backdrop
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#61a3bd50'
    context.fillRect(0, water - 1, width, 2)
    context.strokeStyle = '#75bbcd60'
    context.beginPath()
    for (let ripple = 1; ripple <= 3; ripple += 1) {
      const spread = scale * (.19 + ripple * .038)
      line(context, center - spread, water + ripple * 5, center + spread, water + ripple * 5)
    }
    context.stroke()
    run.assembly.layers.forEach(({ orientation, precise }, index) => {
      const span = craneLoads[index].width * scale
      const top = water - (index + 1) * tierHeight
      drawBlock(context, center - span / 2, top, span, tierHeight - 2, index, orientation, run)
      if (precise) {
        context.fillStyle = '#b9f9dd'
        context.fillRect(center - span * .25, top + tierHeight - 2, span * .5, 1.5)
      }
    })
  }
  const observer = new ResizeObserver(paint)
  observer.observe(canvas)
  paint()
  return () => observer.disconnect()
}
