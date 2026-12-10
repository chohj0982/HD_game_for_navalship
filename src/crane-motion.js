export const craneDock = { pickup: .21, target: .68, pickupRadius: .10 }

export const craneLoads = [
  { part: 'base', width: .38, tolerance: .075, sway: .014 },
  { part: 'module', width: .31, tolerance: .046, sway: .038 },
  { part: 'cap', width: .24, tolerance: .029, sway: .059 },
]

const clamp = (position) => Math.max(.08, Math.min(.92, position))

export function createCrane() {
  return { target: craneDock.pickup, trolley: craneDock.pickup, swing: 0, phase: 0 }
}

export function steerCrane(crane, position) {
  crane.target = clamp(position)
}

export function advanceCrane(crane, seconds, load, steady) {
  const before = crane.trolley
  crane.trolley += (crane.target - crane.trolley) * (1 - Math.exp(-seconds * 11))
  const drag = (before - crane.trolley) * (steady ? .2 : .53)
  crane.swing = (crane.swing + drag) * Math.exp(-seconds * (steady ? 9 : 3.7))
  crane.phase += seconds * 3.45
  const naturalSway = Math.sin(crane.phase) * (load?.sway ?? 0) * (steady ? .22 : 1)
  return clamp(crane.trolley + (load ? crane.swing + naturalSway : 0))
}

export function canLift(crane) {
  return Math.abs(crane.trolley - craneDock.pickup) <= craneDock.pickupRadius
}

export function reviewCraneDrop(load, position, orientation, targetOrientation) {
  const offset = position - craneDock.target
  if (Math.abs(offset) > load.tolerance) return { issue: offset < 0 ? 'left' : 'right' }
  if (load.part === 'cap' && orientation !== targetOrientation) return { issue: 'notch' }
  return { issue: null }
}
