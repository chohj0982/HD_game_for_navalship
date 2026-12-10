export function refresh(root, markup) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.key : null
  root.innerHTML = markup
  if (focused) {
    root.querySelector(`[data-key="${CSS.escape(focused)}"]:not(:disabled)`)?.focus({ preventScroll: true })
  }
}

export function onAction(root, handler) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]')
    if (button && !button.disabled && root.contains(button)) handler(button.dataset)
  })
}

export function signal(root, title, detail, state) {
  root.className = `feedback ${state}`
  root.replaceChildren()
  const heading = document.createElement('strong')
  heading.textContent = title
  const text = document.createElement('p')
  text.textContent = detail
  root.append(heading, text)
}

export function coordinates(index, width = 5) {
  return String.fromCharCode(65 + index % width) + (1 + Math.floor(index / width))
}
