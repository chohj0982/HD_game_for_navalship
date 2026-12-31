import { polygon, round, stroke } from './canvas-shapes.js'

const sheets = [
  {
    title: '원해경비함', tint: '#9ce8d1', beam: 18, stern: 311,
    superstructure: [[58, 58], [69, 40], [77, 30], [130, 30], [149, 45], [168, 45], [172, 58]],
    bridge: [82, 34, 42], mast: [122, 23, 146, 11], funnel: [169, 43],
    aft: '구조정 운용대', aftShape: [[215, 57], [220, 47], [257, 47], [268, 53], [255, 57]],
    aftDeck: [208, -10, 69, 20],
  },
  {
    title: '호위함', tint: '#ffd592', beam: 21, stern: 326,
    superstructure: [[55, 58], [73, 33], [88, 24], [131, 24], [154, 44], [176, 44], [196, 58]],
    bridge: [92, 28, 35], mast: [134, 18, 155, 6], funnel: [179, 40],
    aft: '비행갑판', landingDeck: true, aftShape: [[201, 58], [213, 43], [247, 43], [255, 56], [309, 56], [309, 58]],
    aftDeck: [250, -13, 61, 26],
  },
  {
    title: '구축함', tint: '#a6d5ff', beam: 25, stern: 337,
    superstructure: [[48, 58], [68, 47], [86, 21], [144, 21], [160, 36], [176, 38], [195, 58]],
    bridge: [93, 25, 47], mast: [135, 17, 161, 4], funnel: [194, 35],
    aft: '헬기 격납고', aftShape: [[222, 58], [235, 40], [280, 40], [292, 58]],
    aftDeck: [231, -15, 56, 30],
  },
]

const ink = '#b9dedf'
const guide = '#6cacc09c'

function outline(ctx, points, fill, color = ink) {
  polygon(ctx, points, fill)
  stroke(ctx, [...points, points[0]], color, 1.25)
}

function label(ctx, text, x, y, color = ink, size = 12) {
  ctx.font = `700 ${size}px system-ui, sans-serif`
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

function sideView(ctx, ship) {
  const { stern, superstructure, bridge: [bridgeX, bridgeY, bridgeWidth], mast: [mastX, mastY, mastEnd, mastTop],
    funnel: [funnelX, funnelY], aftShape, tint } = ship
  ctx.setLineDash([5, 3])
  stroke(ctx, [[0, 67], [342, 67]], guide)
  ctx.setLineDash([])
  outline(ctx, [[3, 48], [43, 58], [stern, 58], [stern - 2, 68], [stern - 15, 77], [37, 77], [18, 67]], '#36677d', tint)
  stroke(ctx, [[28, 69], [stern - 6, 69]], '#d4e5dc92')
  outline(ctx, superstructure, '#254f68')
  outline(ctx, [[funnelX - 3, 58], [funnelX + 3, funnelY], [funnelX + 22, funnelY], [funnelX + 25, 58]], '#2e5870')
  outline(ctx, aftShape, '#2e5870')
  ctx.fillStyle = '#92bdd0'
  ctx.fillRect(bridgeX, bridgeY, bridgeWidth, 6)
  for (let dx = 5; dx < bridgeWidth; dx += 6) stroke(ctx, [[bridgeX + dx, bridgeY], [bridgeX + dx, bridgeY + 6]], '#21475f')
  stroke(ctx, [[mastX, mastY + 8], [mastEnd, mastTop], [mastEnd + 14, mastY + 15]], ink, 1.4)
  stroke(ctx, [[mastEnd - 12, mastTop + 1], [mastEnd + 14, mastTop + 1]], tint, 2)
  stroke(ctx, [[mastX + 8, mastY], [mastEnd + 8, mastY]], guide)
  for (let x = 61; x < stern - 12; x += 18) stroke(ctx, [[x, 61.5], [x + 5, 61.5]], '#99c1cc', 1.3)
  stroke(ctx, [[271, 45], [290, 25], [335, 25]], guide)
  label(ctx, ship.aft, 262, 20, tint, 10)
}

function deckView(ctx, ship) {
  const { stern, beam, bridge, funnel, aftDeck: [aftX, aftY, aftWidth, aftHeight], tint } = ship
  outline(ctx, [[3, 0], [24, -beam * .58], [61, -beam], [stern - 15, -beam * .84], [stern, -beam * .6],
    [stern, beam * .6], [stern - 15, beam * .84], [61, beam], [24, beam * .58]], '#285570', tint)
  ctx.setLineDash([8, 4, 2, 4])
  stroke(ctx, [[0, 0], [342, 0]], guide)
  ctx.setLineDash([])
  outline(ctx, [[bridge[0] - 10, -beam * .68], [bridge[0] + 41, -beam * .61], [bridge[0] + 56, -beam * .3],
    [bridge[0] + 56, beam * .3], [bridge[0] + 41, beam * .61], [bridge[0] - 10, beam * .68]], '#40778b')
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.15
  ctx.strokeRect(funnel[0], -beam * .41, 23, beam * .82)
  ctx.strokeRect(aftX, aftY, aftWidth, aftHeight)
  if (ship.landingDeck) {
    ctx.beginPath()
    ctx.arc(aftX + aftWidth * .56, 0, 10, 0, Math.PI * 2)
    ctx.strokeStyle = ship.tint
    ctx.stroke()
    stroke(ctx, [[aftX + 30, -6], [aftX + 30, 6]], ship.tint)
    stroke(ctx, [[aftX + 30, 0], [aftX + 39, 0]], ship.tint)
    stroke(ctx, [[aftX + 39, -6], [aftX + 39, 6]], ship.tint)
  } else {
    stroke(ctx, [[aftX + 7, 0], [aftX + aftWidth - 7, 0]], tint)
  }
  stroke(ctx, [[61, -beam - 4], [61, beam + 4]], guide)
  stroke(ctx, [[217, -beam - 4], [217, beam + 4]], guide)
}

export function makeBlueprintSheets() {
  return sheets.map((ship) => {
    const sheet = document.createElement('canvas')
    sheet.width = 752
    sheet.height = 428
    const ctx = sheet.getContext('2d')
    ctx.scale(2, 2)
    round(ctx, 0, 0, 376, 214, 7, '#112f49')
    round(ctx, 4, 4, 368, 206, 5, '#1c4764')
    ctx.strokeStyle = '#6bacc669'
    ctx.lineWidth = 1
    ctx.strokeRect(12, 33, 352, 167)
    for (let x = 23; x < 361; x += 14) stroke(ctx, [[x, 34], [x, 199]], '#6da6bf24')
    for (let y = 45; y < 198; y += 14) stroke(ctx, [[13, y], [363, y]], '#6da6bf24')
    label(ctx, ship.title, 14, 24, '#e0f6ee', 15)
    label(ctx, '일반 배치도', 291, 23, ship.tint, 11)
    ctx.save()
    ctx.translate(17, 41)
    sideView(ctx, ship)
    label(ctx, '측면도', 0, 91, '#9bc3cf', 10)
    ctx.translate(0, 126)
    deckView(ctx, ship)
    label(ctx, '갑판 평면도', 0, 28, '#9bc3cf', 10)
    ctx.restore()
    return sheet
  })
}
