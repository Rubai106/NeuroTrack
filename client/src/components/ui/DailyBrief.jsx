import { useEffect, useState } from 'react'
import { insightsApi } from '../../services/api'
import { Sun } from 'lucide-react'

export default function DailyBrief() {
  const [brief, setBrief] = useState(null)
  const [loading, setLoading] = useState(true)
  const [dismissed, setDismissed] = useState(() => {
    const d = localStorage.getItem('nt_brief_dismissed')
    return d === new Date().toDateString()
  })

  useEffect(() => {
    if (dismissed) { setLoading(false); return }
    insightsApi.getDailyBrief()
      .then(r => setBrief(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [dismissed])

  const dismiss = () => {
    localStorage.setItem('nt_brief_dismissed', new Date().toDateString())
    setDismissed(true)
  }

  if (dismissed || loading || !brief) return null
  const actions = brief.actions || []

  return (
    <div className="card p-5 border-l-4 border-l-sage-500 mb-5 fade-in relative">
      <button onClick={dismiss} aria-label="Dismiss daily brief"
        className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 text-lg leading-none">×</button>

      <p className="text-xs text-gray-400 font-medium tracking-wide uppercase">{brief.date}</p>
      <h3 className="text-sm font-semibold text-gray-900 mt-1 flex items-center gap-1.5">
        <Sun size={16} className="text-amber-500" />
        {brief.greeting} — your daily brief
        {brief.streak > 0 && <span className="text-xs font-normal text-gray-400">· {brief.streak}-day streak</span>}
        {brief.examDays !== null && brief.examDays !== undefined && (
          <span className="text-xs font-normal text-amber-600">· {brief.examDays} day{brief.examDays !== 1 ? 's' : ''} to exam</span>
        )}
      </h3>

      {actions.length === 0 ? (
        <p className="text-sm text-gray-500 mt-3">
          No plan yet — log a study session or a quiz result and your brief will build itself from your data.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {actions.map((a, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="text-base leading-none mt-0.5">{a.icon}</span>
              <div>
                <p className="text-sm font-medium text-gray-800 leading-snug">{a.text}</p>
                {a.reason && <p className="text-xs text-gray-400">{a.reason}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
