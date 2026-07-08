import { useEffect, useState } from 'react'
import { exportLocalData, loadSampleData } from '../storage/dashboardRepository'
import { clearAllData } from '../storage/profileRepository'
import { getSettings, saveSettings } from '../storage/settingsRepository'
import { clearAnalysisFeedback } from '../storage/feedbackRepository'

function readableLabel(value: string): string {
  return value
    .replaceAll('_', ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^\w/, (letter) => letter.toUpperCase())
}

function readableValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not recorded'
  if (Array.isArray(value)) return value.length === 0 ? 'None' : value.join(', ')
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => `${readableLabel(key)}: ${readableValue(item)}`)
    .join('; ')
  return String(value)
}

function readableRecordValue(key: string, value: unknown): string {
  if (/^(openedAt|closedAt|createdAt|occurredAt)$/.test(key) && typeof value === 'number') {
    return new Date(value).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }
  return readableValue(value)
}

function createReadableReport(data: Record<string, unknown>): string {
  const lines = [
    'NUDGE — Personal Media Awareness Report',
    '========================================',
    `Exported: ${new Date(String(data.exportedAt)).toLocaleString()}`,
    '',
    'This report was generated locally in your browser.',
    '',
  ]

  for (const [sectionName, sectionValue] of Object.entries(data)) {
    if (sectionName === 'exportedAt') continue
    lines.push(readableLabel(sectionName).toUpperCase(), '-'.repeat(40))

    if (Array.isArray(sectionValue)) {
      if (sectionValue.length === 0) lines.push('No records.')
      sectionValue.forEach((record, index) => {
        lines.push(`Record ${index + 1}`)
        if (typeof record === 'object' && record !== null) {
          for (const [key, value] of Object.entries(record)) {
            lines.push(`  ${readableLabel(key)}: ${readableRecordValue(key, value)}`)
          }
        } else lines.push(`  ${readableValue(record)}`)
        lines.push('')
      })
    } else if (typeof sectionValue === 'object' && sectionValue !== null) {
      for (const [key, value] of Object.entries(sectionValue)) {
        lines.push(`${readableLabel(key)}: ${readableRecordValue(key, value)}`)
      }
    } else lines.push(readableValue(sectionValue))

    lines.push('')
  }

  return lines.join('\n')
}

function downloadFile(contents: BlobPart, type: string, filename: string): void {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function PrivacySettings({ latestDomain, onDataChanged }: { latestDomain: string | null; onDataChanged: () => Promise<void> }) {
  const [enabled, setEnabled] = useState(true)
  const [retention, setRetention] = useState(90)
  const [sensitivity, setSensitivity] = useState<'low' | 'medium' | 'high'>('medium')
  const [ignoredDomains, setIgnoredDomains] = useState<string[]>([])
  const [dataMessage, setDataMessage] = useState('')

  useEffect(() => { void getSettings().then((settings) => { setEnabled(settings.nudgesEnabled); setRetention(settings.dataRetentionDays); setSensitivity(settings.sensitivityLevel); setIgnoredDomains(settings.ignoredDomains) }) }, [])

  const persist = async (changes: Parameters<typeof saveSettings>[0]) => {
    const saved = await saveSettings(changes)
    setEnabled(saved.nudgesEnabled); setRetention(saved.dataRetentionDays); setSensitivity(saved.sensitivityLevel); setIgnoredDomains(saved.ignoredDomains)
  }

  const exportData = async () => {
    const report = createReadableReport(await exportLocalData())
    downloadFile(
      report,
      'text/plain;charset=utf-8',
      `nudge-report-${new Date().toISOString().slice(0, 10)}.txt`,
    )
  }

  const deleteData = async () => {
    if (!window.confirm('Delete all NUDGE data stored in this browser? This cannot be undone.')) return
    await clearAllData(); setEnabled(true); setRetention(90); setSensitivity('medium'); setIgnoredDomains([]); setDataMessage('All local data was deleted.'); await onDataChanged()
  }

  const loadSampleRecords = async () => {
    await loadSampleData()
    setDataMessage('Sample data loaded. Explore the dashboard sections above.')
    await onDataChanged()
  }

  const disableLatestDomain = async () => {
    if (!latestDomain || ignoredDomains.includes(latestDomain)) return
    await persist({ ignoredDomains: [...ignoredDomains, latestDomain] })
  }

  const resetCalibration = async () => {
    await clearAnalysisFeedback()
    setDataMessage('Local feedback calibration was reset.')
    await onDataChanged()
  }

  return (
    <section id="privacy" className="dashboard-section privacy-section">
      <div className="section-heading"><div><span>08</span><h2>Privacy Settings</h2></div><p>Control your local data and reminder preferences.</p></div>
      <div className="settings-card">
        <div className="setting-row"><div><strong>Pause NUDGE</strong><span>Stop reminders while continuing to keep your data local.</span></div><button className="switch" role="switch" aria-checked={!enabled} onClick={() => void persist({ nudgesEnabled: !enabled })}><span /></button></div>
        <div className="setting-row"><div><strong>Disable nudges on this site</strong><span>{latestDomain ? `Most recently viewed: ${latestDomain}` : 'Visit an article first to identify a site.'}</span></div><button className="secondary-button" disabled={!latestDomain || ignoredDomains.includes(latestDomain)} onClick={() => void disableLatestDomain()}>{latestDomain && ignoredDomains.includes(latestDomain) ? 'Disabled' : 'Disable'}</button></div>
        <label className="setting-row"><div><strong>Data retention days</strong><span>Choose how long activity should be retained.</span></div><input type="number" min="1" max="365" value={retention} onChange={(event) => setRetention(Number(event.target.value))} onBlur={() => void persist({ dataRetentionDays: Math.min(365, Math.max(1, retention)) })} /></label>
        <label className="setting-row"><div><strong>Sensitivity level</strong><span>Adjust how readily NUDGE shows a reminder.</span></div><select value={sensitivity} onChange={(event) => { const value = event.target.value as 'low' | 'medium' | 'high'; setSensitivity(value); void persist({ sensitivityLevel: value }) }}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
        <div className="setting-row"><div><strong>Local feedback calibration</strong><span>Remove Helpful and Not relevant ratings without deleting other history.</span></div><button className="secondary-button" onClick={() => void resetCalibration()}>Reset</button></div>
        <div className="setting-actions data-actions">
          <button className="secondary-button" onClick={() => void loadSampleRecords()}>Load sample data</button>
          <button className="secondary-button" onClick={() => void exportData()}>Export readable report</button>
          <button className="danger-button" onClick={() => void deleteData()}>Delete all local data</button>
        </div>
        {dataMessage && <p className="data-message" role="status">{dataMessage}</p>}
      </div>
    </section>
  )
}
