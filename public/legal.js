(() => {
  const settingsKey = 'sozle:v1:settings'

  const readSettings = () => {
    try {
      return JSON.parse(localStorage.getItem(settingsKey) || '{}')
    } catch {
      return {}
    }
  }

  const systemTheme = () =>
    window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'

  const applyTheme = (theme) => {
    const resolved = theme === 'light' || theme === 'dark' ? theme : systemTheme()
    document.documentElement.dataset.theme = resolved
    document.documentElement.style.colorScheme = resolved
    return resolved
  }

  let currentTheme = applyTheme(readSettings().theme)

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('[data-theme-toggle]')
    if (!toggle) return

    const updateToggle = () => {
      const nextLabel = currentTheme === 'dark' ? 'İşıqlı görünüşə keç' : 'Qaranlıq görünüşə keç'
      toggle.setAttribute('aria-label', nextLabel)
      toggle.setAttribute('title', nextLabel)
      toggle.textContent = currentTheme === 'dark' ? '☀' : '☾'
    }

    toggle.addEventListener('click', () => {
      currentTheme = applyTheme(currentTheme === 'dark' ? 'light' : 'dark')
      try {
        localStorage.setItem(settingsKey, JSON.stringify({ ...readSettings(), theme: currentTheme }))
      } catch {
        // Theme still works for this visit when storage is unavailable.
      }
      updateToggle()
    })

    updateToggle()
  })
})()
