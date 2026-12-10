export const craneDock = { pickup: .21, target: .68, pickupRadius: .10 }

export const craneLoads = [
  { part: 'base', width: .38, tolerance: .075, sway: .014 },
  { part: 'module', width: .31, tolerance: .046, sway: .038 },
  { part: 'cap', width: .24, tolerance: .029, sway: .059 },
]

const clamp = (position) => Math.max(.08, Math.min(.92, position))

export function createCrane() {
  return { target: craneDock.pickup, trolley: craneDock.pickup, swing: 0, swingSpeed: 0, phase: 0 }
}

export function steerCrane(crane, position) {
  crane.target = clamp(position)
}

export function advanceCrane(crane, seconds, load, steady) {
  const before = crane.trolley
  crane.trolley += (crane.target - crane.trolley) * (1 - Math.exp(-seconds * 11))
  if (!load) {
    crane.swing = 0
    crane.swingSpeed = 0
    crane.phase = 0
    return crane.trolley
  }

  const spring = steady ? 55 : 34
  const damping = steady ? 12 : 5.6
  crane.swing += (before - crane.trolley) * (steady ? .18 : .5)
  crane.swingSpeed -= (spring * crane.swing + damping * crane.swingSpeed) * seconds
  crane.swing += crane.swingSpeed * seconds
  crane.phase += seconds * 3.45
  const naturalSway = Math.sin(crane.phase) * load.sway * (steady ? .22 : 1)
  return clamp(crane.trolley + crane.swing + naturalSway)
}

export function canLift(crane) {
  return Math.abs(crane.trolley - craneDock.pickup) <= craneDock.pickupRadius
}

export function reviewCraneDrop(load, position, orientation, targetOrientation) {
  const offset = position - craneDock.target
  if (Math.abs(offset) > load.tolerance) return { issue: offset < 0 ? 'left' : 'right' }
  if (load.part === 'cap' && orientation !== targetOrientation) return { issue: 'notch' }
  return { issue: null, precise: Math.abs(offset) <= load.tolerance * .35 }
}
