import { useEffect, useState } from 'react'
import { exportLocalData } from '../storage/dashboardRepository'
import { clearAllData } from '../storage/profileRepository'
import { getSettings, saveSettings } from '../storage/settingsRepository'

export function PrivacySettings({ latestDomain, onDataChanged }: { latestDomain: string | null; onDataChanged: () => Promise<void> }) {
  const [enabled, setEnabled] = useState(true)
  const [retention, setRetention] = useState(90)
  const [sensitivity, setSensitivity] = useState<'low' | 'medium' | 'high'>('medium')
  const [ignoredDomains, setIgnoredDomains] = useState<string[]>([])

  useEffect(() => { void getSettings().then((settings) => { setEnabled(settings.nudgesEnabled); setRetention(settings.dataRetentionDays); setSensitivity(settings.sensitivityLevel); setIgnoredDomains(settings.ignoredDomains) }) }, [])

  const persist = async (changes: Parameters<typeof saveSettings>[0]) => {
    const saved = await saveSettings(changes)
    setEnabled(saved.nudgesEnabled); setRetention(saved.dataRetentionDays); setSensitivity(saved.sensitivityLevel); setIgnoredDomains(saved.ignoredDomains)
  }

  const exportData = async () => {
    const blob = new Blob([JSON.stringify(await exportLocalData(), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = `nudge-export-${new Date().toISOString().slice(0, 10)}.json`; link.click()
    URL.revokeObjectURL(url)
  }

  const deleteData = async () => {
    if (!window.confirm('Delete all NUDGE data stored in this browser? This cannot be undone.')) return
    await clearAllData(); setEnabled(true); setRetention(90); setSensitivity('medium'); setIgnoredDomains([]); await onDataChanged()
  }

  const disableLatestDomain = async () => {
    if (!latestDomain || ignoredDomains.includes(latestDomain)) return
    await persist({ ignoredDomains: [...ignoredDomains, latestDomain] })
  }

  return (
    <section id="privacy" className="dashboard-section privacy-section">
      <div className="section-heading"><div><span>08</span><h2>Privacy Settings</h2></div><p>Control your local data and reminder preferences.</p></div>
      <div className="settings-card">
        <div className="setting-row"><div><strong>Pause NUDGE</strong><span>Stop reminders while continuing to keep your data local.</span></div><button className="switch" role="switch" aria-checked={!enabled} onClick={() => void persist({ nudgesEnabled: !enabled })}><span /></button></div>
        <div className="setting-row"><div><strong>Disable nudges on this site</strong><span>{latestDomain ? `Most recently viewed: ${latestDomain}` : 'Visit an article first to identify a site.'}</span></div><button className="secondary-button" disabled={!latestDomain || ignoredDomains.includes(latestDomain)} onClick={() => void disableLatestDomain()}>{latestDomain && ignoredDomains.includes(latestDomain) ? 'Disabled' : 'Disable'}</button></div>
        <label className="setting-row"><div><strong>Data retention days</strong><span>Choose how long activity should be retained.</span></div><input type="number" min="1" max="365" value={retention} onChange={(event) => setRetention(Number(event.target.value))} onBlur={() => void persist({ dataRetentionDays: Math.min(365, Math.max(1, retention)) })} /></label>
        <label className="setting-row"><div><strong>Sensitivity level</strong><span>Adjust how readily NUDGE shows a reminder.</span></div><select value={sensitivity} onChange={(event) => { const value = event.target.value as 'low' | 'medium' | 'high'; setSensitivity(value); void persist({ sensitivityLevel: value }) }}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
        <div className="setting-actions"><button className="secondary-button" onClick={() => void exportData()}>Export my data</button><button className="danger-button" onClick={() => void deleteData()}>Delete all local data</button></div>
      </div>
    </section>
  )
}
