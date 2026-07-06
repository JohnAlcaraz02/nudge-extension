import type { SettingsRecord } from './db'

declare const chrome: {
  runtime: { lastError?: { message?: string } }
  storage: {
    local: {
      get(key: string, callback: (items: Record<string, unknown>) => void): void
      set(items: Record<string, unknown>, callback?: () => void): void
      remove(key: string, callback?: () => void): void
    }
  }
}

const SETTINGS_ID = 'default'
const SETTINGS_KEY = 'nudgeSettings'

export const DEFAULT_SETTINGS: SettingsRecord = {
  id: SETTINGS_ID,
  nudgesEnabled: true,
  ignoredDomains: [],
  sensitivityLevel: 'medium',
  dataRetentionDays: 90,
  debugMode: false,
}

export async function getSettings(): Promise<SettingsRecord> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(SETTINGS_KEY, (items) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message ?? 'Unable to read settings'))
        return
      }
      resolve({
        ...DEFAULT_SETTINGS,
        ...(items[SETTINGS_KEY] as Partial<SettingsRecord> | undefined),
        id: SETTINGS_ID,
      })
    })
  })
}

export async function saveSettings(
  changes: Partial<Omit<SettingsRecord, 'id'>>,
): Promise<SettingsRecord> {
  const settings = { ...(await getSettings()), ...changes, id: SETTINGS_ID }
  await new Promise<void>((resolve, reject) => {
    chrome.storage.local.set({ [SETTINGS_KEY]: settings }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message ?? 'Unable to save settings'))
      } else resolve()
    })
  })
  return settings
}

export async function clearSettings(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    chrome.storage.local.remove(SETTINGS_KEY, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message ?? 'Unable to clear settings'))
      } else resolve()
    })
  })
}
