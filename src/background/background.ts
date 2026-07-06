import { routeEvent } from './eventRouter'
import { tabSessionManager } from './tabSessionManager'

interface MessageSender {
  tab?: { id?: number }
}

interface ChromeRuntime {
  onInstalled: { addListener(callback: () => void): void }
  onMessage: {
    addListener(
      callback: (
        message: unknown,
        sender: MessageSender,
        sendResponse: (response: unknown) => void,
      ) => boolean | void,
    ): void
  }
}

declare const chrome: {
  runtime: ChromeRuntime
  tabs: { onRemoved: { addListener(callback: (tabId: number) => void): void } }
}

chrome.runtime.onInstalled.addListener(() => {
  // IndexedDB is opened lazily by the storage layer. Do not keep critical
  // state only here because Manifest V3 workers can be suspended at any time.
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id

  // Returning true keeps the response channel open while local classification
  // and IndexedDB writes finish.
  void routeEvent(message, tabId)
    .then(sendResponse)
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : 'Unknown background error'
      sendResponse({ ok: false, error: detail })
    })

  return true
})

chrome.tabs.onRemoved.addListener((tabId) => {
  tabSessionManager.remove(tabId)
})
