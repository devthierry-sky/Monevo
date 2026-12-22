export const LOCAL_PREFERENCE_KEYS = {
  settings: 'monevo_settings',
  hideValues: 'monevo_hide_values'
}

export function readPreferences() {
  try {
    const raw = localStorage.getItem(LOCAL_PREFERENCE_KEYS.settings)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePreferences(settings) {
  const current = readPreferences()
  localStorage.setItem(
    LOCAL_PREFERENCE_KEYS.settings,
    JSON.stringify({ ...current, ...settings })
  )
}
