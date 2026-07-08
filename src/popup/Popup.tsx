import { useCallback, useEffect, useState } from 'react'
import { DASHBOARD_PATH, EXTENSION_NAME } from '../shared/constants'
import type {
  BackgroundResponse,
  BackgroundMessage,
  CurrentPageAnalysis,
  DebugTabStatus,
  ManipulationLensStatus,
  FeedbackRating,
} from '../shared/types'
import {
  getTodayPopupSummary,
  type TodayPopupSummary,
} from '../storage/profileRepository'
import { getSettings, saveSettings } from '../storage/settingsRepository'
import { CurrentArticleLab } from './CurrentArticleLab'
import './popup.css'

declare const chrome: {
  runtime: {
    lastError?: { message?: string }
    sendMessage(
      message: BackgroundMessage,
      callback?: (response?: BackgroundResponse) => void,
    ): void
  }
  tabs: {
    query(
      queryInfo: { active: boolean; currentWindow: boolean },
      callback: (tabs: Array<{ id?: number }>) => void,
    ): void
    sendMessage(
      tabId: number,
      message: unknown,
      callback?: (
        response?: DebugTabStatus | ManipulationLensStatus | BackgroundResponse,
      ) => void,
    ): void
  }
}

const EMPTY_SUMMARY: TodayPopupSummary = {
  articlesViewed: 0,
  averageReadDepth: 0,
  fastShareAttempts: 0,
  mostCommonEmotionalFrame: 'None yet',
  topSensitiveTopic: 'None yet',
}

function readableLabel(value: string): string {
  if (value === 'None yet') return value
  return value
    .replace('us-vs-them', 'Us vs. them')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function Popup() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [nudgesEnabled, setNudgesEnabled] = useState(true)
  const [debugMode, setDebugMode] = useState(false)
  const [tabStatus, setTabStatus] = useState<DebugTabStatus | null>(null)
  const [lensStatus, setLensStatus] = useState<ManipulationLensStatus | null>(null)
  const [lensMessage, setLensMessage] = useState('')
  const [pageAnalysis, setPageAnalysis] = useState<CurrentPageAnalysis | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [feedbackSaving, setFeedbackSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    void Promise.all([getTodayPopupSummary(), getSettings()])
      .then(([today, settings]) => {
        if (!mounted) return
        setSummary(today)
        setNudgesEnabled(settings.nudgesEnabled)
        setDebugMode(settings.debugMode)
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const readStatus = () => {
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (tab?.id === undefined) return
        chrome.tabs.sendMessage(tab.id, { type: 'GET_DEBUG_STATUS' }, (status) => {
          if (!chrome.runtime.lastError && status && 'isArticle' in status) {
            setTabStatus(status)
          }
        })
        chrome.tabs.sendMessage(tab.id, { type: 'GET_MANIPULATION_LENS_STATUS' }, (status) => {
          if (!chrome.runtime.lastError && status && 'available' in status) {
            setLensStatus(status)
          }
        })
      })
    }
    readStatus()
    if (debugMode) {
      const interval = window.setInterval(readStatus, 2000)
      return () => window.clearInterval(interval)
    }
  }, [debugMode])

  const requestCurrentAnalysis = useCallback(() => {
    setAnalysisLoading(true)
    setAnalysisError('')
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id === undefined) {
        setAnalysisLoading(false)
        setAnalysisError('Current tab is unavailable.')
        return
      }
      chrome.tabs.sendMessage(tab.id, { type: 'GET_CURRENT_PAGE_ANALYSIS' }, (response) => {
        setAnalysisLoading(false)
        if (chrome.runtime.lastError || !response || !('ok' in response)) {
          setAnalysisError('Refresh the article to analyze it locally.')
          return
        }
        if (!response.ok || !response.analysis) {
          setAnalysisError(response.error ?? 'Current-page analysis is unavailable.')
          return
        }
        setPageAnalysis(response.analysis)
      })
    })
  }, [])

  useEffect(() => {
    if (!tabStatus?.isArticle) {
      setPageAnalysis(null)
      setAnalysisError('')
      return
    }
    requestCurrentAnalysis()
  }, [requestCurrentAnalysis, tabStatus?.isArticle])

  const submitAnalysisFeedback = (rating: FeedbackRating) => {
    if (!pageAnalysis) return
    setFeedbackSaving(true)
    const message: BackgroundMessage = {
      type: 'RECORD_ANALYSIS_FEEDBACK',
      payload: {
        articleSessionId: pageAnalysis.articleSessionId,
        context: 'article-lab',
        topic: pageAnalysis.topic,
        frame: pageAnalysis.dominantFrame,
        rating,
        occurredAt: Date.now(),
      },
    }
    chrome.runtime.sendMessage(message, (response) => {
      setFeedbackSaving(false)
      if (chrome.runtime.lastError || !response?.ok) {
        setAnalysisError('Unable to save local feedback.')
        return
      }
      requestCurrentAnalysis()
    })
  }

  const openDashboard = () => {
    window.open(DASHBOARD_PATH, '_blank', 'noopener,noreferrer')
  }

  const toggleNudges = async () => {
    const nextValue = !nudgesEnabled
    setNudgesEnabled(nextValue)
    try {
      await saveSettings({ nudgesEnabled: nextValue })
    } catch {
      setNudgesEnabled(!nextValue)
    }
  }

  const toggleDebugMode = async () => {
    const nextValue = !debugMode
    setDebugMode(nextValue)
    try {
      await saveSettings({ debugMode: nextValue })
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (tab?.id !== undefined) {
          chrome.tabs.sendMessage(tab.id, {
            type: 'SET_DEBUG_MODE',
            payload: { enabled: nextValue },
          }, () => void chrome.runtime.lastError)
        }
      })
    } catch {
      setDebugMode(!nextValue)
    }
  }

  const toggleLens = () => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id === undefined) return
      chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_MANIPULATION_LENS' }, (status) => {
        if (chrome.runtime.lastError || !status || !('available' in status)) {
          setLensMessage('Refresh the article and try again.')
          return
        }
        setLensStatus(status)
        setLensMessage(
          status.enabled
            ? `${status.totalMatches} framing signal${status.totalMatches === 1 ? '' : 's'} highlighted.`
            : status.available
              ? 'No matching framing phrases were found.'
              : 'Open a detected article first.',
        )
      })
    })
  }

  return (
    <main className="popup-shell" aria-busy={isLoading}>
      <header className="popup-header">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div>
          <h1>{EXTENSION_NAME}</h1>
          <p>Today’s reading snapshot</p>
        </div>
      </header>

      <section className="stats-grid" aria-label="Today's activity">
        <article className="stat-card">
          <span>Articles viewed</span>
          <strong>{isLoading ? '—' : summary.articlesViewed}</strong>
        </article>
        <article className="stat-card">
          <span>Average read depth</span>
          <strong>{isLoading ? '—' : `${summary.averageReadDepth}%`}</strong>
        </article>
        <article className="stat-card">
          <span>Fast share intents</span>
          <strong>{isLoading ? '—' : summary.fastShareAttempts}</strong>
        </article>
      </section>

      <dl className="insight-list">
        <div>
          <dt>Common emotional frame</dt>
          <dd>{isLoading ? 'Loading…' : readableLabel(summary.mostCommonEmotionalFrame)}</dd>
        </div>
        <div>
          <dt>Top sensitive topic</dt>
          <dd>{isLoading ? 'Loading…' : readableLabel(summary.topSensitiveTopic)}</dd>
        </div>
      </dl>

      <div className={`page-status ${tabStatus?.isArticle ? 'page-status-active' : ''}`}>
        <span className="page-status-dot" aria-hidden="true" />
        <div>
          <strong>{tabStatus?.isArticle ? 'Article detected' : 'No article detected'}</strong>
          <span>{tabStatus?.domain || 'Open an individual article and refresh the page.'}</span>
        </div>
      </div>

      {tabStatus?.isArticle && (
        <CurrentArticleLab
          analysis={pageAnalysis}
          loading={analysisLoading}
          error={analysisError}
          onRefresh={requestCurrentAnalysis}
          onFeedback={submitAnalysisFeedback}
          feedbackSaving={feedbackSaving}
        />
      )}

      <section className="lens-card" aria-label="Manipulation Lens">
        <div>
          <strong>Manipulation Lens</strong>
          <span>Reveal emotional framing directly in the article.</span>
        </div>
        <button
          type="button"
          className="lens-button"
          disabled={!tabStatus?.isArticle || !lensStatus?.available}
          aria-pressed={lensStatus?.enabled === true}
          onClick={toggleLens}
        >
          {lensStatus?.enabled ? 'Turn off lens' : 'Reveal framing'}
        </button>
        {lensMessage && <p role="status">{lensMessage}</p>}
      </section>

      <div className="nudge-setting">
        <div>
          <strong>Nudges</strong>
          <span>{nudgesEnabled ? 'On' : 'Off'}</span>
        </div>
        <button
          type="button"
          className="toggle"
          role="switch"
          aria-checked={nudgesEnabled}
          aria-label="Enable nudges"
          disabled={isLoading}
          onClick={() => void toggleNudges()}
        >
          <span />
        </button>
      </div>

      <div className="nudge-setting debug-setting">
        <div>
          <strong>Debug mode</strong>
          <span>{debugMode ? 'Development logging on' : 'Off by default'}</span>
        </div>
        <button
          type="button"
          className="toggle"
          role="switch"
          aria-checked={debugMode}
          aria-label="Enable debug mode"
          disabled={isLoading}
          onClick={() => void toggleDebugMode()}
        >
          <span />
        </button>
      </div>

      {debugMode && (
        <section className="debug-panel" aria-label="Current tab debug status">
          <div className="debug-panel-title"><strong>Current tab</strong><span>{tabStatus?.isArticle ? 'Article detected' : 'No article detected'}</span></div>
          <p title={tabStatus?.title}>{tabStatus?.domain || 'Status unavailable'}</p>
          <dl>
            <div><dt>Reading</dt><dd>{tabStatus?.readingSeconds ?? 0}s</dd></div>
            <div><dt>Scroll</dt><dd>{tabStatus?.scrollDepthPercent ?? 0}%</dd></div>
            <div><dt>Read estimate</dt><dd>{tabStatus?.estimatedReadPercent ?? 0}%</dd></div>
          </dl>
        </section>
      )}

      <button type="button" className="dashboard-button" onClick={openDashboard}>
        Open Dashboard
      </button>
    </main>
  )
}
