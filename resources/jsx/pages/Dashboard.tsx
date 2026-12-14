import { Head } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type Area = { name: string; rainfall: number; risk: 'low' | 'medium' | 'high' };

type DashboardProps = {
  areas?: Area[];
};

type RainHour = {
  forecast_time: string;
  precipitation_mm: number | null;
  probability_percent: number | null;
  level: 'none' | 'light' | 'moderate' | 'heavy' | 'intense' | 'unknown';
};

type RainResponse = {
  current: {
    precipitation_mm: number | null;
    observed_at: string;
  } | null;
  next_12_hours: RainHour[];
  fetched_at: string | null;
  source: string;
  status: 'fresh' | 'stale' | 'no_data';
};

const getRainLevel = (millimeters: number | null): RainHour['level'] => {
  if (millimeters === null) return 'unknown';
  if (millimeters < 0.1) return 'none';
  if (millimeters < 2.5) return 'light';
  if (millimeters < 7.5) return 'moderate';
  if (millimeters < 15) return 'heavy';
  return 'intense';
};

const rainLevelLabels: Record<RainHour['level'], string> = {
  none: 'None',
  light: 'Light',
  moderate: 'Moderate',
  heavy: 'Heavy',
  intense: 'Intense',
  unknown: 'Unknown',
};

export default function Dashboard({ areas = [] }: DashboardProps) {
  const [rain, setRain] = useState<RainResponse | null>(null);
  const [rainLoading, setRainLoading] = useState(true);
  const [rainError, setRainError] = useState(false);
  const [saliReply, setSaliReply] = useState('');
  const [saliLoading, setSaliLoading] = useState(false);
  const [saliError, setSaliError] = useState(false);

  useEffect(() => {
    let active = true;

    const loadRain = async () => {
      try {
        setRainError(false);
        const response = await fetch('/api/weather/rain', {
          headers: { Accept: 'application/json' },
        });
        if (! response.ok) throw new Error('Rain data unavailable');
        const data = await response.json() as RainResponse;
        if (active) setRain(data);
      } catch {
        if (active) setRainError(true);
      } finally {
        if (active) setRainLoading(false);
      }
    };

    loadRain();
    const interval = window.setInterval(loadRain, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const riskLabels = {
    low: { label: 'Low', icon: '✓' },
    medium: { label: 'Watch', icon: '!' },
    high: { label: 'Danger', icon: '!' },
  };
  const currentRisk = areas.some((area) => area.risk === 'high')
    ? riskLabels.high
    : areas.some((area) => area.risk === 'medium')
      ? riskLabels.medium
      : riskLabels.low;
  const currentRiskClass = areas.some((area) => area.risk === 'high')
    ? 'danger'
    : areas.some((area) => area.risk === 'medium')
      ? 'watch'
      : 'low';
  const averageRainfall = areas.length
    ? Math.round(areas.reduce((sum, area) => sum + area.rainfall, 0) / areas.length)
    : 0;
  const activeAlerts = areas.filter((area) => area.risk !== 'low').length;
  const minutesAgo = rain?.fetched_at
    ? Math.max(0, Math.floor((Date.now() - new Date(rain.fetched_at).getTime()) / 60000))
    : null;

  const explainRain = async () => {
    setSaliLoading(true);
    setSaliError(false);
    setSaliReply('');
    try {
      const response = await fetch('/sali/chat', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Explain the current rain' }],
        }),
      });
      if (!response.ok) throw new Error('Sali unavailable');
      const data = await response.json() as { reply?: string };
      setSaliReply(data.reply ?? '');
    } catch {
      setSaliError(true);
    } finally {
      setSaliLoading(false);
    }
  };

  return (
    <>
      <Head title="Dashboard" />

      <div className="dashboard-blobs" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="dashboard-page">
        <header className="topbar">
          <h1>Dashboard</h1>
          <span>Cebu City</span>
        </header>

        <section className="dashboard-summary" aria-label="Flood summary">
          <article className="dashboard-stat glass">
            <div className="dashboard-stat-label">Current risk level</div>
            <span className={`status-chip ${currentRiskClass}`}>
              <span className="status-chip-icon" aria-hidden="true">{currentRisk.icon}</span>
              {currentRisk.label}
            </span>
            <div className="dashboard-stat-detail">Across monitored areas</div>
          </article>

          <article className="dashboard-stat glass">
            <div className="dashboard-stat-number">{averageRainfall}<small> mm</small></div>
            <div className="label">Average rainfall</div>
            <div className="dashboard-stat-detail">Across monitored areas</div>
          </article>

          <article className="dashboard-stat glass">
            <div className="dashboard-stat-number">{activeAlerts}</div>
            <div className="label">Active alerts</div>
            <div className="dashboard-stat-detail">Require attention</div>
          </article>

          <article className="dashboard-stat glass">
            <div className="dashboard-stat-number">{areas.length}</div>
            <div className="label">Monitored areas</div>
            <div className="dashboard-stat-detail">Cebu City coverage</div>
          </article>
        </section>

        <section className="rain-grid" aria-label="Rain data" aria-live="polite">
          {rainLoading ? (
            <article className="rain-card glass-strong" aria-busy="true">
              <h2>Rain now</h2>
              <p className="rain-muted">Loading rain data...</p>
            </article>
          ) : rainError ? (
            <article className="rain-card glass-strong" role="alert">
              <h2>Rain now</h2>
              <p className="rain-muted">Rain data is unavailable.</p>
            </article>
          ) : rain?.status === 'no_data' ? (
            <article className="rain-card glass-strong">
              <h2>Rain now</h2>
              <p className="rain-no-data">No rain data yet</p>
            </article>
          ) : rain ? (
            <article className="rain-card glass-strong">
              <h2>Rain now</h2>
              {rain.status === 'stale' && (
                <p className="rain-warning">Data is old. It may not reflect current conditions.</p>
              )}
              {rain.current ? (
                <>
                  <div className="rain-now-value">
                    {rain.current.precipitation_mm === null
                      ? 'no data'
                      : <>{rain.current.precipitation_mm.toFixed(1)}<small> mm</small></>}
                  </div>
                  <div className="rain-level">{rainLevelLabels[getRainLevel(rain.current.precipitation_mm)]}</div>
                  {minutesAgo !== null && <p className="rain-muted">Updated {minutesAgo} minutes ago</p>}
                </>
              ) : (
                <p className="rain-muted">No rain data yet</p>
              )}
            </article>
          ) : null}

          {rainLoading ? (
            <article className="rain-card rain-forecast glass-strong" aria-busy="true">
              <h2>Next 12 hours</h2>
              <p className="rain-muted">Loading forecast...</p>
            </article>
          ) : rainError ? (
            <article className="rain-card rain-forecast glass-strong" role="alert">
              <h2>Next 12 hours</h2>
              <p className="rain-muted">Rain data is unavailable.</p>
            </article>
          ) : rain?.status === 'no_data' ? (
            <article className="rain-card rain-forecast glass-strong">
              <h2>Next 12 hours</h2>
              <p className="rain-no-data">No rain data yet</p>
            </article>
          ) : rain ? (
            <article className="rain-card rain-forecast glass-strong">
              <h2>Next 12 hours</h2>
              {rain.next_12_hours.length === 0 ? (
                <p className="rain-muted">No rain data yet</p>
              ) : (
                <div className="rain-hours">
                  {rain.next_12_hours.map((hour) => {
                    const date = new Date(hour.forecast_time);
                    const hourLabel = new Intl.DateTimeFormat('en-PH', {
                      hour: 'numeric',
                      hour12: true,
                      timeZone: 'Asia/Manila',
                    }).format(date);
                    const mm = hour.precipitation_mm;
                    const barWidth = mm === null ? 0 : Math.min(100, Math.max(4, mm * 8));
                    return (
                      <div className="rain-hour" key={hour.forecast_time}>
                        <div className="rain-hour-meta">
                          <span>{hourLabel}</span>
                          <strong>{mm === null ? 'no data' : `${mm.toFixed(1)} mm`}</strong>
                        </div>
                        <div className="rain-hour-bar" aria-hidden="true">
                          <span style={{ width: `${barWidth}%` }} />
                        </div>
                        <span className="rain-hour-chance">
                          {hour.probability_percent === null
                            ? 'chance no data'
                            : `${hour.probability_percent}% chance`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          ) : null}
        </section>

        <footer className="rain-disclaimer">
          <p>Rain is a forecast estimate, not a flood report</p>
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Weather data by Open-Meteo.com
          </a>
        </footer>

        <section className="sali-rain-card glass-strong" aria-live="polite">
          <button
            type="button"
            className="btn-secondary"
            onClick={explainRain}
            disabled={saliLoading}
          >
            {saliLoading ? 'Sali is responding...' : 'Explain the current rain'}
          </button>
          {saliReply && <p>{saliReply}</p>}
          {saliError && <p role="alert">Sali is offline. For emergencies, call 911.</p>}
        </section>
      </div>
    </>
  );
}