import { Head } from '@inertiajs/react';

type Area = { name: string; rainfall: number; risk: 'low' | 'medium' | 'high' };

type DashboardProps = {
  areas: Area[];
};

export default function Dashboard({ areas }: DashboardProps) {
  const riskLabels = { low: 'Low', medium: 'Watch', high: 'Danger' };

  return (
    <>
      <Head title="Dashboard" />

      <header className="topbar">
        <h2>Dashboard</h2>
        <span>Cebu City</span>
      </header>

      <section className="content">
        <div className="grid">
          <div className="card">
            <div className="label">Areas monitored</div>
            <div className="value">{areas.length}</div>
          </div>
          <div className="card">
            <div className="label">High risk</div>
            <div className="value">{areas.filter((a) => a.risk === 'high').length}</div>
          </div>
          <div className="card">
            <div className="label">Avg rainfall (mm)</div>
            <div className="value">
              {Math.round(areas.reduce((s, a) => s + a.rainfall, 0) / areas.length)}
            </div>
          </div>
        </div>

        <div className="card">
          <table>
            <thead>
              <tr><th>Area</th><th>Rainfall</th><th>Risk</th></tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.name}>
                  <td data-label="Area">{a.name}</td>
                  <td data-label="Rainfall">{a.rainfall} mm</td>
                  <td data-label="Risk"><span className={`badge ${a.risk}`}>{riskLabels[a.risk]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}