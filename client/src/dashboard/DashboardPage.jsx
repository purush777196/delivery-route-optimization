import { BarChart3, Database, Inbox, Layers3 } from 'lucide-react';

const ACCENT_STYLES = {
  blue: {
    icon: 'bg-blue-50 text-blue-600 ring-blue-100',
    dot: 'bg-blue-500',
  },
  indigo: {
    icon: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    dot: 'bg-indigo-500',
  },
};

function KpiCard({ item, accent }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{item.label}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">—</p>
        </div>
        <span className={`mt-1 h-2.5 w-2.5 rounded-full ${accent.dot}`} aria-hidden="true" />
      </div>
      <p className="mt-2 text-xs text-slate-400">{item.detail}</p>
    </article>
  );
}

function WorkspacePanel({ item, icon: Icon }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-500">{item.detail}</p>
      {item.chart ? (
        <div className="mt-5 min-h-32 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
          <div className="flex h-24 items-center justify-center border-b border-l border-slate-200" aria-hidden="true">
            <svg viewBox="0 0 240 80" className="h-full w-full text-slate-200" fill="none">
              <path d="M0 20H240M0 40H240M0 60H240M60 0V80M120 0V80M180 0V80" stroke="currentColor" strokeDasharray="3 5" />
            </svg>
          </div>
          <p className="mt-3 text-center text-xs font-medium text-slate-400">Chart ready for connected data</p>
        </div>
      ) : (
        <div className="mt-5 flex min-h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70">
          <div className="text-center">
            <Database className="mx-auto h-5 w-5 text-slate-300" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-slate-400">No records connected</p>
          </div>
        </div>
      )}
    </article>
  );
}

export default function DashboardPage({ dashboard }) {
  const accent = ACCENT_STYLES[dashboard.accent];
  const Icon = dashboard.icon;

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1600px]">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${accent.icon}`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Dashboard foundation</p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                    Phase 1
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  {dashboard.title}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{dashboard.description}</p>
              </div>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
              <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
              Awaiting data integration
            </div>
          </div>
        </section>

        <section aria-label={`${dashboard.title} key metrics`} className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {dashboard.kpis.map((item) => (
            <KpiCard key={item.label} item={item} accent={accent} />
          ))}
        </section>

        <section aria-label={`${dashboard.title} workspace`} className="mt-5 grid gap-5 xl:grid-cols-3">
          {dashboard.panels.map((item, index) => (
            <WorkspacePanel
              key={item.title}
              item={item}
              icon={[Inbox, BarChart3, Layers3][index % 3]}
            />
          ))}
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Operational records</h2>
              <p className="mt-1 text-xs text-slate-400">A reusable table foundation for connected workspace data.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">0 records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Owner</th>
                  <th className="px-5 py-3 font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="4" className="px-5 py-12 text-center text-sm text-slate-400">
                    Records will appear when this dashboard is connected to operational data.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

