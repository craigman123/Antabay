import { Head } from '@inertiajs/react';

type Area = { name: string; rainfall: number; risk: 'low' | 'medium' | 'high' };

type DashboardProps = {
  areas?: Area[];
};

export default function Dashboard({ areas = [] }: DashboardProps) {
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
      : 'safe';
  const averageRainfall = areas.length
    ? Math.round(areas.reduce((sum, area) => sum + area.rainfall, 0) / areas.length)
    : 0;
  const activeAlerts = areas.filter((area) => area.risk !== 'low').length;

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
      </div>
    </>
  );
}