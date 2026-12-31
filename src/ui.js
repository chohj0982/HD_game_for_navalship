export function refresh(root, markup) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.key : null
  root.innerHTML = markup
  if (focused) {
    root.querySelector(`[data-key="${CSS.escape(focused)}"]:not(:disabled)`)?.focus({ preventScroll: true })
  }
}

const actionTaps = new WeakMap()

export function onAction(root, handler) {
  let pendingTap = null

  function control(event) {
    const button = event.target.closest('button[data-action]')
    return button && !button.disabled && root.contains(button) ? button : null
  }

  function click(event) {
    const button = control(event)
    const consumedTap = actionTaps.get(root)
    const duplicate = event.detail > 0 && consumedTap
      && event.timeStamp - consumedTap.time < 250
      && Math.hypot(event.clientX - consumedTap.x, event.clientY - consumedTap.y) < 9
    if (!button || duplicate) return
    handler(button.dataset)
  }

  function down(event) {
    if (!event.isPrimary) return
    actionTaps.delete(root)
    pendingTap = null
    if (event.pointerType !== 'touch') return
    const button = control(event)
    if (!button || Object.keys(button.dataset).some((key) => key.startsWith('drag'))) return
    pendingTap = { button, id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function up(event) {
    if (pendingTap?.id !== event.pointerId) return
    const { button, x, y } = pendingTap
    pendingTap = null
    if (control(event) !== button || Math.hypot(event.clientX - x, event.clientY - y) > 9) return
    event.preventDefault()
    // A touch can replace this root's handler before the browser sends its click.
    actionTaps.set(root, { x: event.clientX, y: event.clientY, time: event.timeStamp })
    handler(button.dataset)
  }

  function cancel(event) {
    if (pendingTap?.id === event.pointerId) pendingTap = null
  }

  root.addEventListener('click', click)
  root.addEventListener('pointerdown', down)
  root.addEventListener('pointerup', up)
  root.addEventListener('pointercancel', cancel)
  return () => {
    root.removeEventListener('click', click)
    root.removeEventListener('pointerdown', down)
    root.removeEventListener('pointerup', up)
    root.removeEventListener('pointercancel', cancel)
  }
}

export function coordinates(index, width = 5) {
  return String.fromCharCode(65 + index % width) + (1 + Math.floor(index / width))
}

export function placeByDrag(root, { items, targets, place }) {
  let active = null
  let releaseClick = false

  function clean() {
    if (!active) return
    active.hover?.classList.remove('drop-hover')
    active.ghost?.remove()
    active = null
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', cancel)
  }

  function move(event) {
    if (!active || event.pointerId !== active.id) return
    if (!root.isConnected) {
      clean()
      return
    }
    if (!active.ghost) {
      if (Math.hypot(event.clientX - active.x, event.clientY - active.y) < 7) return
      const ghost = active.item.cloneNode(true)
      ghost.className += ' drag-ghost'
      ghost.setAttribute('aria-hidden', 'true')
      ghost.inert = true
      ghost.style.width = Math.min(active.item.getBoundingClientRect().width, 180) + 'px'
      document.body.append(ghost)
      active.ghost = ghost
    }
    event.preventDefault()
    active.ghost.style.transform = `translate(${event.clientX}px,${event.clientY}px) translate(-50%,-50%)`
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest(targets)
    const target = hit && root.contains(hit) ? hit : null
    if (target !== active.hover) {
      active.hover?.classList.remove('drop-hover')
      target?.classList.add('drop-hover')
      active.hover = target
    }
  }

  function end(event) {
    if (!active || event.pointerId !== active.id) return
    const { ghost, item, hover } = active
    clean()
    if (!ghost && event.pointerType !== 'touch') return
    event.preventDefault()
    releaseClick = true
    setTimeout(() => { releaseClick = false }, 220)
    if (!ghost && root.contains(item)) item.click()
    if (ghost && hover && root.contains(hover)) place(item.dataset, hover.dataset)
  }

  function cancel(event) {
    if (event.pointerId === active?.id) clean()
  }

  function start(event) {
    if (active || !event.isPrimary || event.button !== 0) return
    releaseClick = false
    const item = event.target.closest(items)
    if (!item || item.disabled || !root.contains(item)) return
    active = { id: event.pointerId, item, x: event.clientX, y: event.clientY, hover: null, ghost: null }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
  }

  function swallow(event) {
    if (!releaseClick || event.detail === 0) return
    releaseClick = false
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  root.addEventListener('pointerdown', start)
  root.addEventListener('click', swallow, true)
  return () => {
    clean()
    root.removeEventListener('pointerdown', start)
    root.removeEventListener('click', swallow, true)
  }
}

export function pulse(root, label, state = 'warn') {
  root.className = `feedback feedback-short ${state}`
  root.textContent = label
}
