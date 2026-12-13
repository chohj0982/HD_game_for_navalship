import Matter from 'matter-js'

const { Bodies, Body, Composite, Engine, Events } = Matter
const tick = 1000 / 60
const padHeight = 6
const padWidth = 24
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

export const craneDock = {
  width: 1000, height: 400, rail: 50, rackX: 210, bayX: 680,
  supportY: 328, floor: 367, hoist: 128, rest: 139, padWidth,
}

export const craneLoads = [
  { part: 'base', width: 344, height: 38, spread: 104, ballast: 0 },
  { part: 'module', width: 282, height: 41, spread: 98, ballast: 18 },
  { part: 'cap', width: 222, height: 35, spread: 76, ballast: -12 },
]

export function ballastOf(load, orientation) {
  return orientation === 'lower' ? -load.ballast : load.ballast
}

export function rackPose(load) {
  return { x: craneDock.rackX, y: craneDock.supportY - load.height / 2, angle: 0 }
}

function rotate(x, y, angle) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

export function gripPoint(pose, load, grip) {
  const offset = rotate(grip, -load.height / 2, pose.angle)
  return { x: pose.x + offset.x, y: pose.y + offset.y }
}

export function gripOffset(pose, load, aimX) {
  return clamp(aimX - pose.x, -load.width * .35, load.width * .35)
}

export function createCrane() {
  return { x: craneDock.rackX, targetX: craneDock.rackX, y: craneDock.rest, targetY: craneDock.rest,
    sway: 0, swaySpeed: 0, angle: 0, spin: 0, grip: 0 }
}

export function steerCrane(rig, x) {
  rig.targetX = clamp(x, 66, craneDock.width - 66)
}

export function winchCrane(rig, y, lowest) {
  rig.targetY = clamp(y, 94, lowest)
}

export function advanceCrane(rig, seconds, load, orientation, reduced = false) {
  const before = rig.x
  rig.x += (rig.targetX - rig.x) * (1 - Math.exp(-11 * seconds))
  rig.y += (rig.targetY - rig.y) * (1 - Math.exp(-9 * seconds))
  if (!load) return

  rig.sway += (before - rig.x) * .44
  rig.swaySpeed -= (rig.sway * 36 + rig.swaySpeed * (reduced ? 10 : 5.4)) * seconds
  rig.sway += rig.swaySpeed * seconds

  const balance = Math.atan2(ballastOf(load, orientation) - rig.grip, load.height * 2.05)
  const target = clamp(balance + rig.sway / 205, -.58, .58)
  rig.spin += ((target - rig.angle) * 41 - rig.spin * 7.8) * seconds
  rig.angle += rig.spin * seconds
}

export function carriedPose(rig, load) {
  const offset = rotate(rig.grip, -load.height / 2, rig.angle)
  return { x: rig.x + rig.sway - offset.x, y: rig.y - offset.y, angle: rig.angle }
}

export function takeHold(rig, pose, load, grip) {
  const point = gripPoint(pose, load, grip)
  rig.grip = grip
  rig.y = point.y
  rig.sway = point.x - rig.x
  rig.swaySpeed = 0
  rig.angle = Math.atan2(Math.sin(pose.angle), Math.cos(pose.angle))
  rig.spin = 0
  rig.targetY = craneDock.hoist
}

function padsAt(yard, x, y, load) {
  const positions = [x - load.spread, x + load.spread]
  const pads = positions.map((cx) => Bodies.rectangle(cx, y + padHeight / 2, padWidth, padHeight,
    { isStatic: true, friction: .84, label: '접합판' }))
  Composite.add(yard.engine.world, pads)
  return { x, y, positions }
}

export function createYard() {
  const engine = Engine.create({ gravity: { x: 0, y: 1.24 }, positionIterations: 9, velocityIterations: 8 })
  const { width, height, rackX, supportY, floor } = craneDock
  const surface = [
    Bodies.rectangle(width / 2, floor + 18, width + 80, 36, { isStatic: true, friction: .8, label: 'deck' }),
    Bodies.rectangle(rackX, supportY + 7, 370, 14, { isStatic: true, friction: .72, label: 'rack' }),
    Bodies.rectangle(-16, height / 2, 32, height + 200, { isStatic: true }),
    Bodies.rectangle(width + 16, height / 2, 32, height + 200, { isStatic: true }),
  ]
  Composite.add(engine.world, surface)
  const yard = { engine, support: null, drop: null, clock: 0 }
  yard.support = padsAt(yard, craneDock.bayX, supportY, craneLoads[0])

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    const drop = yard.drop
    if (!drop) return
    for (const { bodyA, bodyB, collision } of pairs) {
      if (bodyA !== drop.body && bodyB !== drop.body) continue
      const point = collision.supports[0]
      const struck = (bodyA === drop.body ? bodyB : bodyA).label
      if (point) drop.strike = { x: point.x, y: point.y, id: (drop.strike?.id ?? 0) + 1, missed: struck === 'deck' || struck === 'rack' }
    }
  })
  return yard
}

export function loosePose(yard) {
  const { body } = yard.drop
  const [a, , c] = body.vertices
  return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, angle: body.angle }
}

export function releaseLoad(yard, load, pose, velocity, orientation) {
  const body = Bodies.rectangle(pose.x, pose.y, load.width, load.height, {
    angle: pose.angle, friction: .64, frictionStatic: .86, restitution: .25, frictionAir: .012,
  })
  Body.setCentre(body, rotate(ballastOf(load, orientation), 0, pose.angle), true)
  Body.setVelocity(body, { x: clamp(velocity.x, -820, 820) / 60, y: clamp(velocity.y, -170, 310) / 60 })
  Body.setAngularVelocity(body, clamp(velocity.angle, -5.5, 5.5) / 60)
  yard.clock = 0
  yard.drop = { body, elapsed: 0, calm: 0, strike: null }
  Composite.add(yard.engine.world, body)
}

function landingIssue(pose, support, load) {
  const bottomX = pose.x - Math.sin(pose.angle) * load.height / 2
  const nearSupport = Math.abs(pose.y + load.height / 2 - support.y) < 9
  const reach = Math.cos(pose.angle) * load.width / 2
  const left = bottomX - reach
  const right = bottomX + reach
  if (nearSupport && Math.abs(pose.angle) < .052 && left <= support.positions[0] + 3 && right >= support.positions[1] - 3) return null
  if (Math.abs(pose.angle) > .15 && Math.abs(pose.x - support.x) < load.width * .55) return 'tilt'
  return pose.x < support.x ? 'left' : 'right'
}

export function advanceDrop(yard, seconds, load, orientation, targetOrientation) {
  yard.clock += seconds * 1000
  const drop = yard.drop
  while (yard.clock >= tick) {
    yard.clock -= tick
    Engine.update(yard.engine, tick)
    drop.elapsed += tick
    const still = drop.body.speed < .25 && drop.body.angularSpeed < .008
    drop.calm = still ? drop.calm + tick : 0
  }
  if (!(drop.strike && drop.calm >= 230) && drop.elapsed < 3900) return null

  const pose = loosePose(yard)
  const support = yard.support
  const obstruction = landingIssue(pose, support, load)
  const issue = obstruction || (load.part === 'cap' && orientation !== targetOrientation ? 'notch' : null)
  Body.setStatic(drop.body, true)
  return { pose, issue, precise: !issue && Math.abs(pose.x - support.x) < 16 && Math.abs(pose.angle) < .027, strike: drop.strike }
}

export function removeLooseLoad(yard) {
  if (!yard.drop) return
  Composite.remove(yard.engine.world, yard.drop.body)
  yard.drop = null
}

export function fastenLoad(yard, pose, load, nextLoad) {
  yard.drop = null
  if (nextLoad) {
    yard.support = padsAt(yard, pose.x, pose.y - load.height / 2 - padHeight, nextLoad)
  }
}
