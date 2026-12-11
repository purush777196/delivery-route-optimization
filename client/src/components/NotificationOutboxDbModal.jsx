import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Database,
  Plus,
  Search,
  Trash2,
  Download,
  Loader2,
  CheckCircle,
  AlertCircle,
  Send,
  MessageSquare,
  Mail,
  Bell,
  RotateCcw,
} from 'lucide-react';
import {
  fetchNotificationLogs,
  createNotificationLog,
  queueRouteNotificationAlerts,
  updateNotificationDeliveryStatus,
  deleteNotificationLog,
  exportNotificationLogsCsv,
} from '../utils/notificationLogsApi';
import { buildRouteLegs } from '../utils/routeLegs';

const CHANNEL_COLORS = {
  SMS: 'bg-green-500/20 text-green-400',
  WhatsApp: 'bg-emerald-500/20 text-emerald-400',
  Email: 'bg-blue-500/20 text-blue-400',
};

const CHANNEL_ICONS = {
  SMS: MessageSquare,
  WhatsApp: Send,
  Email: Mail,
};

const STATUS_COLORS = {
  queued: 'bg-amber-500/20 text-amber-400',
  sent: 'bg-emerald-500/20 text-emerald-400',
  failed: 'bg-rose-500/20 text-rose-400',
};

const STATUS_LABELS = {
  queued: 'Queued',
  sent: 'Sent',
  failed: 'Failed',
};

export default function NotificationOutboxDbModal({ driverRoutes = [], drivers = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showComposeForm, setShowComposeForm] = useState(false);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    stopLabel: '',
    recipientName: '',
    recipientContact: '',
    channel: 'SMS',
    driverName: '',
    messageBody: '',
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotificationLogs({
        status: filterStatus === 'all' ? undefined : filterStatus,
        q: searchQuery || undefined,
      });
      setNotifications(data);
    } catch (err) {
      showToast(err.message || 'Failed to load notification logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadNotifications();
  }, [isOpen, loadNotifications]);

  const buildAlertsFromRoutes = useCallback(() => {
    const alerts = [];

    driverRoutes.forEach((route) => {
      const stops = route?.stops?.filter((s) => !s.isDepot) || [];
      if (stops.length === 0) return;

      const { legs } = buildRouteLegs(route, {
        startTime: '09:00',
        avgSpeedKmh: 35,
        serviceMinutesPerStop: 5,
      });

      const driverName = route?.name || `Driver ${(route?.driverIndex ?? 0) + 1}`;

      legs.forEach((leg, idx) => {
        const stop = stops[idx + 1];
        if (!stop) return;

        const etaWindow = leg.eta;
        const messageBody = `Hi ${stop.label || 'Customer'}, your delivery by ${driverName} is estimated to arrive around ${etaWindow}. Track your order: [link]`;

        alerts.push({
          stopLabel: stop.label || `Stop ${idx + 1}`,
          recipientName: stop.contactName || '',
          recipientContact: stop.contactPhone || '',
          channel: 'SMS',
          driverName,
          etaWindow,
          messageBody,
        });
      });
    });

    return alerts;
  }, [driverRoutes]);

  const handleQueueRouteAlerts = useCallback(async () => {
    const alerts = buildAlertsFromRoutes();
    if (alerts.length === 0) {
      showToast('No stops with ETA data to queue alerts for', 'error');
      return;
    }
    setSaving(true);
    try {
      const { queuedCount } = await queueRouteNotificationAlerts(alerts);
      showToast(`Queued ${queuedCount} ETA alert${queuedCount !== 1 ? 's' : ''} for active route`, 'success');
      loadNotifications();
    } catch (err) {
      showToast(err.message || 'Failed to queue route alerts', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildAlertsFromRoutes, showToast, loadNotifications]);

  const handleComposeAlert = useCallback(async (e) => {
    e.preventDefault();
    const stopLabel = formData.stopLabel.trim();
    const messageBody = formData.messageBody.trim();
    if (!stopLabel) {
      showToast('Stop / Customer label is required', 'error');
      return;
    }
    if (!messageBody) {
      showToast('Message body is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createNotificationLog({
        stopLabel,
        recipientName: formData.recipientName.trim(),
        recipientContact: formData.recipientContact.trim(),
        channel: formData.channel,
        driverName: formData.driverName.trim(),
        messageBody,
      });
      showToast('Custom alert queued', 'success');
      setFormData({
        stopLabel: '',
        recipientName: '',
        recipientContact: '',
        channel: 'SMS',
        driverName: '',
        messageBody: '',
      });
      setShowComposeForm(false);
      loadNotifications();
    } catch (err) {
      showToast(err.message || 'Failed to queue custom alert', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadNotifications]);

  const handleStatusChange = useCallback(async (id, newStatus) => {
    try {
      await updateNotificationDeliveryStatus(id, newStatus);
      showToast(`Marked as ${STATUS_LABELS[newStatus]}`, 'success');
      loadNotifications();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  }, [showToast, loadNotifications]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this notification log?')) return;
    try {
      await deleteNotificationLog(id);
      showToast('Notification log deleted', 'success');
      loadNotifications();
    } catch (err) {
      showToast(err.message || 'Failed to delete notification log', 'error');
    }
  }, [showToast, loadNotifications]);

  const handleExportCsv = useCallback(() => {
    if (notifications.length === 0) {
      showToast('No notifications to export', 'error');
      return;
    }
    try {
      exportNotificationLogsCsv(notifications);
      showToast('CSV downloaded', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export CSV', 'error');
    }
  }, [notifications, showToast]);

  const filteredNotifications = useMemo(() => notifications, [notifications]);

  const queuedCount = notifications.filter((n) => n.deliveryStatus === 'queued').length;
  const sentCount = notifications.filter((n) => n.deliveryStatus === 'sent').length;
  const failedCount = notifications.filter((n) => n.deliveryStatus === 'failed').length;

  const hasActiveRoute = driverRoutes.length > 0;

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasActiveRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasActiveRoute
            ? 'bg-orange-600 hover:bg-orange-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasActiveRoute ? 'Open Alert Outbox DB' : 'No active route'}
      >
        <Bell className="w-3.5 h-3.5" />
        Alert Outbox DB
        {notifications.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {notifications.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-6xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-orange-400" />
            Customer Notification Outbox &amp; ETA Alerts
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="grid grid-cols-4 gap-3 text-center">
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Alerts</div>
              <div className="mt-1 text-2xl font-bold text-white">{notifications.length}</div>
            </div>
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Queued</div>
              <div className="mt-1 text-2xl font-bold text-amber-400">{queuedCount}</div>
            </div>
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Sent</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{sentCount}</div>
            </div>
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Failed</div>
              <div className="mt-1 text-2xl font-bold text-rose-400">{failedCount}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleQueueRouteAlerts}
              disabled={saving || driverRoutes.length === 0}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Queueing...' : 'Queue ETA Alerts for Active Route'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={notifications.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'queued', 'sent', 'failed'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterStatus === st
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_LABELS[st]}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stop, customer, driver, message..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowComposeForm(!showComposeForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Compose Custom Alert
            </button>
          </div>

          {showComposeForm && (
            <form onSubmit={handleComposeAlert} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.stopLabel}
                  onChange={(e) => setFormData({ ...formData, stopLabel: e.target.value })}
                  placeholder="Stop / Customer *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={formData.recipientName}
                  onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
                  placeholder="Recipient Name"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={formData.recipientContact}
                  onChange={(e) => setFormData({ ...formData, recipientContact: e.target.value })}
                  placeholder="Contact / Phone"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
                <select
                  value={formData.channel}
                  onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="SMS">SMS</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Email">Email</option>
                </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.driverName}
                  onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                  placeholder="Driver"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
                <div className="md:col-span-3" />
              </div>
              <div className="grid grid-cols-1 gap-3">
                <textarea
                  value={formData.messageBody}
                  onChange={(e) => setFormData({ ...formData, messageBody: e.target.value })}
                  placeholder="Message *"
                  rows={3}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none resize-none"
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Send className="w-4 h-4" />
                  Queue Alert
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowComposeForm(false);
                    setFormData({
                      stopLabel: '',
                      recipientName: '',
                      recipientContact: '',
                      channel: 'SMS',
                      driverName: '',
                      messageBody: '',
                    });
                  }}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No notification logs in database</p>
              <p className="text-sm">Queue ETA alerts from active route or compose custom alerts</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Stop / Customer</th>
                    <th className="p-3">Recipient</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Channel</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">ETA Window</th>
                    <th className="p-3">Message</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Created</th>
                    <th className="p-3 w-[100px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredNotifications.map((n) => {
                    const ChannelIcon = CHANNEL_ICONS[n.channel] || MessageSquare;
                    return (
                      <tr key={n.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 text-slate-200 font-medium truncate max-w-[180px]" title={n.stopLabel}>{n.stopLabel}</td>
                        <td className="p-3 text-slate-400 truncate max-w-[120px]">{n.recipientName || '—'}</td>
                        <td className="p-3 text-slate-400 text-xs font-mono">{n.recipientContact || '—'}</td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${CHANNEL_COLORS[n.channel] || CHANNEL_COLORS.SMS}`}>
                            <ChannelIcon className="w-3 h-3" />
                            {n.channel}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400">{n.driverName || '—'}</td>
                        <td className="p-3 text-slate-400 text-xs">{n.etaWindow || '—'}</td>
                        <td className="p-3 text-slate-300 truncate max-w-[200px]" title={n.messageBody}>{n.messageBody}</td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[n.deliveryStatus] || STATUS_COLORS.queued}`}>
                            {STATUS_LABELS[n.deliveryStatus] || n.deliveryStatus}
                          </span>
                        </td>
                        <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                          {n.createdAt ? new Date(n.createdAt).toLocaleString() : '—'}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1">
                            {n.deliveryStatus === 'queued' && (
                              <>
                                <button
                                  onClick={() => handleStatusChange(n.id, 'sent')}
                                  className="p-1.5 rounded hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 transition-colors"
                                  title="Mark Sent"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleStatusChange(n.id, 'failed')}
                                  className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                                  title="Mark Failed"
                                >
                                  <AlertCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {n.deliveryStatus === 'sent' && (
                              <button
                                onClick={() => handleStatusChange(n.id, 'failed')}
                                className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                                title="Mark Failed"
                              >
                                <AlertCircle className="w-4 h-4" />
                              </button>
                            )}
                            {n.deliveryStatus === 'failed' && (
                              <button
                                onClick={() => handleStatusChange(n.id, 'queued')}
                                className="p-1.5 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-400 transition-colors"
                                title="Re-queue"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(n.id)}
                              className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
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
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-orange-600'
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