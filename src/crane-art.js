import { craneDock, craneLoads } from './crane-motion.js'

const trackY = .13
const hoistY = .34
const layerHeight = .111
const deckY = .849
const palette = [
  ['#56abce', '#2e6380', '#9cdaed'],
  ['#80d0ba', '#368371', '#b5f2dd'],
  ['#ffd08a', '#c28548', '#ffebbc'],
]

export const craneHeight = (index) => deckY - (index + 1) * layerHeight

function path(context, points, color) {
  context.beginPath()
  points.forEach(([x, y], index) => {
    if (index) context.lineTo(x, y)
    else context.moveTo(x, y)
  })
  context.closePath()
  context.fillStyle = color
  context.fill()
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
  return { context, width, height }
}

function drawBlock(context, x, y, width, height, layer, orientation, dim = false) {
  const [bright, dark, edge] = palette[layer]
  const lip = Math.min(6, height * .23)
  const slope = layer === 0 ? Math.min(12, width * .09) : 0
  context.save()
  if (dim) context.globalAlpha = .7
  path(context, [[x, y + lip], [x + width, y + lip], [x + width - slope, y + height], [x + slope, y + height]], dark)
  path(context, [[x, y + lip], [x + lip, y], [x + width - lip, y], [x + width, y + lip]], bright)
  context.fillStyle = edge
  context.fillRect(x + slope + 4, y + height - 4, width - slope * 2 - 8, 2)
  for (let line = 1; line < 5; line += 1) {
    const joint = x + width * line / 5
    context.fillStyle = '#0b2b3b40'
    context.fillRect(joint, y + lip, 1, height - lip - 4)
  }
  if (layer === 2) {
    const keyX = orientation === 'upper' ? x + width * .22 : x + width * .78
    context.fillStyle = '#f9eee4'
    context.fillRect(keyX - 3, y + height * .28, 6, height * .44)
  }
  context.restore()
}

function assetText(context, text, x, y, color = '#b3cfe0') {
  context.font = '700 11px system-ui, sans-serif'
  context.textAlign = 'center'
  context.fillStyle = color
  context.fillText(text, x, y)
}

export function drawCrane({ context, width, height }, scene) {
  const rail = height * trackY
  const deck = height * deckY
  const center = width * craneDock.target
  const pickup = width * craneDock.pickup
  const blockHeight = height * layerHeight - 3
  const trolley = scene.trolley * width
  const layer = scene.placed.length
  const load = craneLoads[layer]
  const x = scene.blockX * width
  const y = height * (scene.blockY ?? hoistY)

  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#0d2339')
  sky.addColorStop(.72, '#17364a')
  sky.addColorStop(1, '#1b4b5c')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)

  context.lineWidth = 1
  context.beginPath()
  for (let row = 18; row < height; row += 18) {
    context.moveTo(0, row)
    context.lineTo(width, row)
  }
  for (let column = 16; column < width; column += 18) {
    context.moveTo(column, 0)
    context.lineTo(column, height)
  }
  context.strokeStyle = '#8dc6d315'
  context.stroke()
  context.fillStyle = '#102b3e'
  context.fillRect(0, deck + 9, width, height - deck)
  context.fillStyle = '#5c8193'
  context.fillRect(0, deck, width, 8)

  context.fillStyle = '#233e60'
  context.fillRect(width * .055, rail - 4, width * .016, deck - rail)
  context.fillRect(width * .93, rail - 4, width * .016, deck - rail)
  context.fillStyle = '#647f97'
  context.fillRect(width * .06, rail - 7, width * .88, 8)
  context.fillStyle = '#c49a68'
  context.fillRect(width * .06, rail + 2, width * .88, 3)
  context.fillStyle = '#f2b978'
  context.fillRect(trolley - 11, rail - 12, 22, 18)
  context.fillStyle = '#3c3b42'
  context.fillRect(trolley - 5, rail - 7, 10, 6)

  context.save()
  context.setLineDash([4, 4])
  context.strokeStyle = '#849db96f'
  context.beginPath()
  context.moveTo(center, rail + 10)
  context.lineTo(center, deck + 10)
  context.stroke()
  context.restore()

  if (load) {
    context.fillStyle = scene.canLift ? '#7baea3' : '#4f6c81'
    context.fillRect(pickup - width * .18, deck - 2, width * .36, 6)
  }
  context.fillStyle = '#94b9c9'
  context.fillRect(center - width * .205, deck - 2, width * .41, 6)
  assetText(context, '적재대', pickup, deck + 24)
  assetText(context, '조립대', center, deck + 24)

  scene.placed.forEach(({ orientation }, index) => {
    const fitted = craneLoads[index]
    drawBlock(context, center - fitted.width * width / 2, craneHeight(index) * height, fitted.width * width, blockHeight, index, orientation)
  })

  if (load) {
    const dockY = craneHeight(layer) * height
    const half = load.width * width / 2
    const isAligned = scene.alignment === 'ready'
    const targetColor = isAligned ? '#9ff7d6' : '#82c8df'
    context.fillStyle = isAligned ? '#90edb834' : '#69b3d624'
    context.fillRect(center - half, dockY, half * 2, blockHeight)
    context.save()
    context.setLineDash(isAligned ? [] : [5, 4])
    context.strokeStyle = targetColor
    context.lineWidth = isAligned ? 2 : 1
    context.strokeRect(center - half, dockY, half * 2, blockHeight)
    context.restore()

    if (layer === 2) {
      const notch = center + (scene.targetOrientation === 'upper' ? -.28 : .28) * half * 2
      context.fillStyle = '#b9f6e7'
      context.fillRect(notch - 4, dockY + 4, 8, blockHeight - 8)
    }

    if (scene.failure) {
      const missX = scene.failure.position * width
      const isNotch = scene.failure.issue === 'notch'
      const targetEdge = isNotch ? center + (scene.targetOrientation === 'upper' ? -.28 : .28) * half * 2
        : center + (scene.failure.issue === 'left' ? -half : half)
      const missedEdge = isNotch ? missX + (scene.targetOrientation === 'upper' ? .28 : -.28) * half * 2
        : missX + (scene.failure.issue === 'left' ? -half : half)
      context.strokeStyle = '#ff9d84'
      context.fillStyle = '#f1876730'
      context.fillRect(missX - half, dockY, half * 2, blockHeight)
      context.lineWidth = 1.4
      context.strokeRect(missX - half, dockY, half * 2, blockHeight)
      path(context, [[missedEdge - 4, dockY + blockHeight], [missedEdge + 4, dockY + blockHeight], [missedEdge, dockY + blockHeight + 6]], '#ff9d84')
      context.beginPath()
      context.moveTo(missedEdge, dockY + blockHeight + 5)
      context.lineTo(targetEdge, dockY + blockHeight + 5)
      context.stroke()
      context.beginPath()
      context.arc(targetEdge, dockY + blockHeight + 5, 3.5, 0, Math.PI * 2)
      context.fillStyle = '#ff9d84'
      context.fill()
    }

    if (scene.phase === 'pickup') {
      drawBlock(context, pickup - half, deck - blockHeight, half * 2, blockHeight, layer, scene.orientation, !scene.canLift)
    } else {
      if (scene.phase === 'carry') {
        context.save()
        context.strokeStyle = isAligned ? '#b0f9de9c' : '#b5cfe16b'
        context.setLineDash([3, 4])
        context.beginPath()
        context.moveTo(x, y + blockHeight)
        context.lineTo(x, dockY)
        context.stroke()
        context.restore()
      }
      drawBlock(context, x - half, y, half * 2, blockHeight, layer, scene.orientation)
    }
  }

  const pulleyX = scene.phase === 'pickup' || scene.phase === 'complete' ? trolley : x
  const pulleyY = scene.phase === 'pickup' || scene.phase === 'complete' ? height * .38 : y
  context.strokeStyle = '#d6e1e9'
  context.lineWidth = 1.4
  context.beginPath()
  context.moveTo(trolley, rail + 6)
  context.lineTo(pulleyX, pulleyY - 4)
  context.stroke()
  path(context, [[pulleyX - 9, pulleyY - 5], [pulleyX + 9, pulleyY - 5], [pulleyX + 5, pulleyY + 2], [pulleyX - 5, pulleyY + 2]], scene.canLift ? '#a3e3b5' : '#f3c184')
}

export const craneHoist = hoistY
