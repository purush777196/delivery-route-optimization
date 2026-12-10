import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import RouteOptimizerWorkspace from '../App';
import DashboardPage from './DashboardPage';
import {
  DEFAULT_ROLE_ID,
  DEMO_ROLES,
  getAccessibleDashboards,
  getRole,
} from './dashboardConfig';

const ROLE_STORAGE_KEY = 'routeflow-demo-role';
const DASHBOARD_STORAGE_KEY = 'routeflow-active-dashboard';

function readStoredValue(key, fallback) {
  try {
    return window.sessionStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function storeValue(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Session storage can be unavailable in restricted browser contexts.
  }
}

function DemoLogin({ onLogin }) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200">
            <Truck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-slate-950">RouteFlow</p>
            <p className="text-xs font-medium text-slate-500">Delivery operations workspace</p>
          </div>
        </div>

        <section className="grid items-end gap-8 border-b border-slate-200 pb-10 lg:grid-cols-[1fr_420px]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Role-based demo access
            </span>
            <h1 className="mt-5 max-w-2xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              One workspace for every delivery operation.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-500">
              Choose a demo role to explore its dashboard navigation. This demo session does not
              authenticate users or create live records.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Demo session</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Role access is simulated locally. Existing route optimization APIs remain unchanged.
            </p>
          </div>
        </section>

        <section aria-labelledby="role-heading" className="py-10">
          <div className="mb-5">
            <h2 id="role-heading" className="text-xl font-bold text-slate-950">Choose a role</h2>
            <p className="mt-1 text-sm text-slate-500">Navigation updates to match the selected role.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {DEMO_ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => onLogin(role.id)}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                    {role.initials}
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-semibold text-slate-900">{role.name}</h3>
                <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">{role.description}</p>
                <p className="mt-4 text-xs font-semibold text-blue-600">
                  {role.dashboardIds.length} dashboards
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function Sidebar({ role, dashboards, activeDashboardId, onSelectDashboard, mobileOpen, onClose }) {
  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-950">RouteFlow</p>
              <p className="text-[11px] text-slate-400">Operations suite</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 py-4">
          <p className="px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {role.name}
          </p>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-1">
            {dashboards.map((dashboard) => {
              const Icon = dashboard.icon;
              const active = dashboard.id === activeDashboardId;
              return (
                <li key={dashboard.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDashboard(dashboard.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                    }`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} aria-hidden="true" />
                    <span className="truncate">{dashboard.shortTitle}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">Demo workspace</p>
            <p className="mt-1 text-[11px] leading-4 text-slate-400">
              Role access is local to this browser session.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

function Topbar({
  role,
  dashboards,
  activeDashboard,
  onOpenSidebar,
  onSelectDashboard,
  onChangeRole,
  onLogout,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const searchRef = useRef(null);

  const searchResults = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return [];
    return dashboards.filter((dashboard) =>
      `${dashboard.title} ${dashboard.description}`.toLowerCase().includes(normalized)
    );
  }, [dashboards, searchQuery]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const selectSearchResult = (dashboardId) => {
    onSelectDashboard(dashboardId);
    setSearchQuery('');
  };

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <button
        type="button"
        onClick={onOpenSidebar}
        className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="hidden min-w-0 sm:block">
        <p className="truncate text-sm font-semibold text-slate-900">{activeDashboard.title}</p>
        <p className="truncate text-xs text-slate-400">RouteFlow operations</p>
      </div>

      <div className="relative mx-auto w-full max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search dashboards..."
          aria-label="Search dashboards"
          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-16 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 md:block">
          Ctrl K
        </kbd>
        {searchQuery && (
          <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            {searchResults.length > 0 ? (
              searchResults.map((dashboard) => (
                <button
                  key={dashboard.id}
                  type="button"
                  onClick={() => selectSearchResult(dashboard.id)}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                >
                  <dashboard.icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span className="text-sm font-medium text-slate-700">{dashboard.title}</span>
                </button>
              ))
            ) : (
              <p className="px-3 py-4 text-center text-sm text-slate-400">No dashboards match your search.</p>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setNotificationsOpen((open) => !open);
            setProfileOpen(false);
          }}
          className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Notifications"
          aria-expanded={notificationsOpen}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
        </button>
        {notificationsOpen && (
          <div className="absolute right-0 top-12 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">
              No notifications. Alerts appear when operational data is connected.
            </p>
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setProfileOpen((open) => !open);
            setNotificationsOpen(false);
          }}
          className="flex items-center gap-2 rounded-xl p-1.5 text-left hover:bg-slate-50"
          aria-label="Open profile menu"
          aria-expanded={profileOpen}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
            {role.initials}
          </span>
          <span className="hidden md:block">
            <span className="block text-xs font-semibold text-slate-700">{role.name}</span>
            <span className="block text-[10px] text-slate-400">Demo role</span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" aria-hidden="true" />
        </button>
        {profileOpen && (
          <div className="absolute right-0 top-12 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
            <label className="block px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Demo role
            </label>
            <select
              value={role.id}
              onChange={(event) => {
                onChangeRole(event.target.value);
                setProfileOpen(false);
              }}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400"
            >
              {DEMO_ROLES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onLogout}
              className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Exit demo session
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default function DashboardShell() {
  const [roleId, setRoleId] = useState(() => readStoredValue(ROLE_STORAGE_KEY, ''));
  const [activeDashboardId, setActiveDashboardId] = useState(() =>
    readStoredValue(DASHBOARD_STORAGE_KEY, 'dispatch')
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = getRole(roleId || DEFAULT_ROLE_ID);
  const dashboards = useMemo(() => getAccessibleDashboards(role.id), [role.id]);
  const activeDashboard =
    dashboards.find((dashboard) => dashboard.id === activeDashboardId) || dashboards[0];

  useEffect(() => {
    if (!roleId) return;
    storeValue(ROLE_STORAGE_KEY, roleId);
  }, [roleId]);

  useEffect(() => {
    if (!roleId) return;
    storeValue(DASHBOARD_STORAGE_KEY, activeDashboard.id);
  }, [activeDashboard.id, roleId]);

  const handleLogin = (selectedRoleId) => {
    const selectedRole = getRole(selectedRoleId);
    setRoleId(selectedRole.id);
    setActiveDashboardId(selectedRole.dashboardIds[0]);
  };

  const handleRoleChange = (selectedRoleId) => {
    const selectedRole = getRole(selectedRoleId);
    setRoleId(selectedRole.id);
    if (!selectedRole.dashboardIds.includes(activeDashboardId)) {
      setActiveDashboardId(selectedRole.dashboardIds[0]);
    }
  };

  const handleLogout = () => {
    setRoleId('');
    setActiveDashboardId('dispatch');
    try {
      window.sessionStorage.removeItem(ROLE_STORAGE_KEY);
      window.sessionStorage.removeItem(DASHBOARD_STORAGE_KEY);
    } catch {
      // Session storage can be unavailable in restricted browser contexts.
    }
  };

  if (!roleId) {
    return <DemoLogin onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar
        role={role}
        dashboards={dashboards}
        activeDashboardId={activeDashboard.id}
        onSelectDashboard={(dashboardId) => {
          setActiveDashboardId(dashboardId);
          setMobileOpen(false);
        }}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          role={role}
          dashboards={dashboards}
          activeDashboard={activeDashboard}
          onOpenSidebar={() => setMobileOpen(true)}
          onSelectDashboard={setActiveDashboardId}
          onChangeRole={handleRoleChange}
          onLogout={handleLogout}
        />

        <main className="min-h-0 flex-1 overflow-auto">
          {activeDashboard.id === 'dispatch' ? (
            <RouteOptimizerWorkspace />
          ) : (
            <DashboardPage dashboard={activeDashboard} />
          )}
        </main>
      </div>
    </div>
  );
}

