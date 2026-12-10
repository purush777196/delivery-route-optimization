import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Cloud,
  Database,
  RefreshCw,
  Trash2,
  Filter,
  CheckCircle,
  AlertCircle,
  Clock,
  User,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import {
  fetchPodLogs,
  syncPodLogs,
  clearPodLogs,
} from '../utils/podLogsApi';

const STATUS_COLORS = {
  delivered: 'text-emerald-400 bg-emerald-500/10',
  failed: 'text-rose-400 bg-rose-500/10',
  en_route: 'text-sky-400 bg-sky-500/10',
  pending: 'text-slate-400 bg-slate-500/10',
};

const STATUS_LABELS = {
  delivered: 'Delivered',
  failed: 'Failed',
  en_route: 'En Route',
  pending: 'Pending',
};

const STATUS_ICONS = {
  delivered: CheckCircle,
  failed: AlertCircle,
  en_route: Clock,
  pending: User,
};

export default function PodDbSyncModal({
  driverRoutes = [],
  drivers = [],
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [localPODCount, setLocalPODCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPodLogs({ status: filterStatus === 'all' ? undefined : filterStatus, q: searchQuery || undefined });
      setLogs(data);
    } catch (err) {
      showToast(err.message || 'Failed to load POD logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery, showToast]);

  const computeLocalPODs = useCallback(() => {
    try {
      const stored = localStorage.getItem('dro_delivery_status_v1');
      if (!stored) return 0;
      const statusMap = JSON.parse(stored);
      let count = 0;
      for (const key of Object.keys(statusMap)) {
        const entry = statusMap[key];
        if (entry?.status && entry.status !== 'pending') count++;
      }
      return count;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadLogs();
      setLocalPODCount(computeLocalPODs());
    }
  }, [isOpen, loadLogs, computeLocalPODs]);

  const buildSyncEntries = useCallback(() => {
    const entries = [];
    try {
      const stored = localStorage.getItem('dro_delivery_status_v1');
      if (!stored) return entries;
      const statusMap = JSON.parse(stored);

      driverRoutes.forEach((route) => {
        const driverName = route?.name || `Driver ${(route?.driverIndex ?? 0) + 1}`;
        route?.stops?.forEach((stop) => {
          if (stop.isDepot) return;
          const key = stop.dbId ?? stop.id;
          if (!key) return;
          const pod = statusMap[key];
          if (!pod || pod.status === 'pending') return;
          entries.push({
            stopId: String(key),
            stopLabel: stop.label || `Stop ${stop.stopOrder}`,
            driverName,
            status: pod.status,
            recipientName: pod.recipientName || '',
            podNote: pod.note || '',
            failureReason: pod.failureReason || '',
            loggedAt: pod.timestamp || new Date().toISOString(),
          });
        });
      });
    } catch (err) {
      console.warn('Failed to build sync entries:', err);
    }
    return entries;
  }, [driverRoutes]);

  const handleSync = useCallback(async () => {
    const entries = buildSyncEntries();
    if (entries.length === 0) {
      showToast('No local POD records to sync', 'error');
      return;
    }
    setSyncing(true);
    try {
      await syncPodLogs(entries);
      showToast(`Synced ${entries.length} POD records to database`, 'success');
      setLastSyncedAt(new Date().toISOString());
      loadLogs();
      setLocalPODCount(computeLocalPODs());
    } catch (err) {
      showToast(err.message || 'Failed to sync POD logs', 'error');
    } finally {
      setSyncing(false);
    }
  }, [buildSyncEntries, showToast, loadLogs, computeLocalPODs]);

  const handleClear = useCallback(async () => {
    if (!window.confirm('Clear ALL POD logs from the database? This cannot be undone.')) return;
    setClearing(true);
    try {
      await clearPodLogs();
      showToast('All POD logs cleared from database', 'success');
      setLogs([]);
    } catch (err) {
      showToast(err.message || 'Failed to clear POD logs', 'error');
    } finally {
      setClearing(false);
    }
  }, [showToast]);

  const filteredLogs = useMemo(() => {
    return logs;
  }, [logs]);

  if (!isOpen) {
    const hasActiveRoute = driverRoutes.length > 0;
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasActiveRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasActiveRoute
            ? 'bg-sky-600 hover:bg-sky-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasActiveRoute ? 'Open POD Cloud Sync' : 'No active route to sync'}
      >
        <Cloud className="w-3.5 h-3.5" />
        POD Cloud Sync
        {localPODCount > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {localPODCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-5xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-sky-400" />
            POD Cloud Sync & Audit
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-sm text-slate-400">
              <span className="flex items-center gap-1">
                <Cloud className="w-4 h-4 text-sky-400" />
                {localPODCount} local POD record{localPODCount !== 1 ? 's' : ''} ready to sync
              </span>
              {lastSyncedAt && (
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
            <button
              onClick={handleSync}
              disabled={syncing || localPODCount === 0}
              className="ml-auto px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync Active PODs to DB'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stops, drivers, recipients..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            >
              <option value="all">All Statuses</option>
              <option value="delivered">Delivered</option>
              <option value="failed">Failed</option>
              <option value="en_route">En Route</option>
              <option value="pending">Pending</option>
            </select>
            <button
              onClick={handleClear}
              disabled={clearing || logs.length === 0}
              className="px-3 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              Clear DB Logs
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No POD logs in database</p>
              <p className="text-sm">Sync local POD records to populate audit trail</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Stop</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Recipient</th>
                    <th className="p-3">Note</th>
                    <th className="p-3">Failure Reason</th>
                    <th className="p-3">Logged At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredLogs.map((log) => {
                    const StatusIcon = STATUS_ICONS[log.status] || User;
                    return (
                      <tr key={log.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 text-slate-200 font-medium">{log.stopLabel}</td>
                        <td className="p-3 text-slate-300">{log.driverName || '—'}</td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[log.status] || STATUS_COLORS.pending}`}>
                            <StatusIcon className="w-3 h-3" />
                            {STATUS_LABELS[log.status] || log.status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-300">{log.recipientName || '—'}</td>
                        <td className="p-3 text-slate-400 truncate max-w-[200px]">{log.podNote || '—'}</td>
                        <td className="p-3 text-rose-300 truncate max-w-[200px]">{log.failureReason || '—'}</td>
                        <td className="p-3 text-slate-500 whitespace-nowrap">
                          {log.loggedAt ? new Date(log.loggedAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-[1100] px-4 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-sky-600'
            } text-white`}
          >
            {toast.type === 'success' && <CheckCircle className="w-5 h-5" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5" />}
            {toast.type === 'info' && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}