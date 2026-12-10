import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database, X, Star, Download, Trash2, Plus, Filter, Search, AlertTriangle, CheckCircle,
  MessageSquare, Package, Shield, Clock, Heart, Flag
} from 'lucide-react';
import {
  fetchCustomerFeedback,
  createCustomerFeedback,
  seedDeliveredFeedback,
  deleteCustomerFeedback,
  exportCustomerFeedbackCsv,
} from '../utils/customerFeedbackApi';

const STATUS_KEY = 'dro_delivery_status_v1';

const FEEDBACK_TAGS = [
  { key: 'on_time', label: 'On Time', icon: CheckCircle, color: 'text-emerald-400' },
  { key: 'polite', label: 'Polite Driver', icon: Heart, color: 'text-rose-400' },
  { key: 'safe_packaging', label: 'Safe Packaging', icon: Package, color: 'text-blue-400' },
  { key: 'delayed', label: 'Delayed', icon: Clock, color: 'text-amber-400' },
  { key: 'damaged', label: 'Damaged Box', icon: AlertTriangle, color: 'text-rose-500' },
];

const RATING_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'five', label: '5 Stars' },
  { key: 'four_plus', label: '4+ Stars' },
  { key: 'needs_attention', label: 'Needs Attention ≤ 3' },
];

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getDeliveredStops(driverRoutes) {
  const statusMap = loadStatusMap();
  const stops = [];
  driverRoutes?.forEach((route) => {
    if (!route?.stops) return;
    const driverName = route.name || `Driver ${route.driverIndex + 1}`;
    route.stops.forEach((stop) => {
      if (stop.isDepot) return;
      const stopKey = `${route.driverIndex}-${stop.label}`;
      const status = statusMap[stopKey]?.status;
      if (status === 'delivered') {
        stops.push({
          stopKey,
          stopLabel: stop.label,
          customerName: stop.address || '',
          driverName,
          driverIndex: route.driverIndex,
        });
      }
    });
  });
  return stops;
}

export default function CustomerFeedbackDbModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [feedback, setFeedback] = useState([]);
  const [summary, setSummary] = useState({ totalCount: 0, avgRating: 0, fiveStarPct: 0, onTimePct: 0 });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [formStop, setFormStop] = useState('');
  const [formCustomer, setFormCustomer] = useState('');
  const [formDriver, setFormDriver] = useState('');
  const [formRating, setFormRating] = useState(5);
  const [formTags, setFormTags] = useState([]);
  const [formComment, setFormComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const deliveredStops = useMemo(() => getDeliveredStops(driverRoutes), [driverRoutes]);
  const driverNames = useMemo(() => drivers?.map((d) => d.name).filter(Boolean) || [], [drivers]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const minRating = ratingFilter === 'five' ? 5 : ratingFilter === 'four_plus' ? 4 : ratingFilter === 'needs_attention' ? 1 : undefined;
      const maxRating = ratingFilter === 'needs_attention' ? 3 : undefined;
      const data = await fetchCustomerFeedback({ minRating, maxRating, q: searchQuery || undefined });
      setFeedback(data.feedback || []);
      setSummary(data.summary || { totalCount: 0, avgRating: 0, fiveStarPct: 0, onTimePct: 0 });
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  }, [ratingFilter, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadFeedback();
  }, [isOpen, loadFeedback]);

  const handleSeedDelivered = async () => {
    if (!deliveredStops.length) {
      showToast('No delivered stops found to seed feedback.');
      return;
    }
    setSeeding(true);
    try {
      const entries = deliveredStops.map((s) => ({
        stopLabel: s.stopLabel,
        customerName: s.customerName,
        driverName: s.driverName,
        rating: 5,
        onTimeFlag: 1,
        tags: 'on_time',
        comment: '',
      }));
      const res = await seedDeliveredFeedback(entries);
      showToast(`Seeded ${res.seededCount} feedback entries from delivered stops.`);
      loadFeedback();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSeeding(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!formStop.trim()) {
      showToast('Stop / Location is required.');
      return;
    }
    if (!Number.isInteger(formRating) || formRating < 1 || formRating > 5) {
      showToast('Rating must be between 1 and 5.');
      return;
    }
    setSubmitting(true);
    try {
      await createCustomerFeedback({
        stopLabel: formStop.trim(),
        customerName: formCustomer.trim(),
        driverName: formDriver.trim(),
        rating: formRating,
        onTimeFlag: formTags.includes('on_time') || formTags.includes('delayed') ? formTags.includes('on_time') : true,
        tags: formTags.join(','),
        comment: formComment.trim(),
      });
      showToast('Customer feedback recorded.');
      setFormStop('');
      setFormCustomer('');
      setFormDriver('');
      setFormRating(5);
      setFormTags([]);
      setFormComment('');
      loadFeedback();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this feedback entry?')) return;
    try {
      await deleteCustomerFeedback(id);
      showToast('Feedback deleted.');
      loadFeedback();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleExportCsv = () => {
    if (!feedback.length) {
      showToast('No feedback to export.');
      return;
    }
    exportCustomerFeedbackCsv(feedback);
    showToast('CSV downloaded.');
  };

  const filteredFeedback = useMemo(() => {
    return feedback.filter((f) => {
      if (ratingFilter === 'five') return f.rating === 5;
      if (ratingFilter === 'four_plus') return f.rating >= 4;
      if (ratingFilter === 'needs_attention') return f.rating <= 3;
      return true;
    });
  }, [feedback, ratingFilter]);

  if (!driverRoutes?.length) return null;

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        disabled={!driverRoutes.length}
        className="px-3 py-1.5 text-sm font-medium text-slate-100 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
        title="Open Customer Feedback Database"
      >
        <Database className="w-4 h-4" />
        Feedback DB
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-5xl max-h-[90vh] bg-slate-950 rounded-xl border border-slate-700 overflow-hidden flex flex-col animate-slide-down">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-900/50">
              <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" />
                Customer Feedback & CSAT Database
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
                    <Star className="w-4 h-4 text-amber-400 fill-current" />
                    Avg CSAT Rating
                  </div>
                  <div className="text-2xl font-bold text-slate-100">{summary.avgRating.toFixed(1)} / 5</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
                    <Star className="w-4 h-4 text-amber-400 fill-current" />
                    5-Star Rate
                  </div>
                  <div className="text-2xl font-bold text-slate-100">{summary.fiveStarPct.toFixed(1)}%</div>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    Customer On-Time %
                  </div>
                  <div className="text-2xl font-bold text-slate-100">{summary.onTimePct.toFixed(1)}%</div>
                </div>
              </div>

              {/* Seed Delivered Stops Button */}
              {deliveredStops.length > 0 && (
                <button
                  onClick={handleSeedDelivered}
                  disabled={seeding || loading}
                  className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-slate-100 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-2 justify-center"
                >
                  <Download className="w-4 h-4" />
                  Log Delivered Stops CSAT ({deliveredStops.length})
                </button>
              )}

              {/* Record Feedback Form */}
              <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 space-y-3">
                <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-400" />
                  Record Customer Rating
                </h3>
                <form onSubmit={handleSubmitFeedback} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Stop / Location *</label>
                      <select
                        value={formStop}
                        onChange={(e) => setFormStop(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                      >
                        <option value="">Select or type stop...</option>
                        {deliveredStops.map((s) => (
                          <option key={s.stopKey} value={s.stopLabel}>{s.stopLabel} — {s.customerName}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Customer Name</label>
                      <input
                        type="text"
                        value={formCustomer}
                        onChange={(e) => setFormCustomer(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                        placeholder="Customer name"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Driver</label>
                      <select
                        value={formDriver}
                        onChange={(e) => setFormDriver(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                      >
                        <option value="">Select driver...</option>
                        {driverNames.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Rating *</label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setFormRating(star)}
                            className={`p-1 transition-colors ${
                              star <= formRating ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'
                            }`}
                            aria-label={`${star} star${star > 1 ? 's' : ''}`}
                          >
                            <Star className="w-5 h-5 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Feedback Tags</label>
                    <div className="flex flex-wrap gap-2">
                      {FEEDBACK_TAGS.map((tag) => {
                        const Icon = tag.icon;
                        const isSelected = formTags.includes(tag.key);
                        return (
                          <button
                            type="button"
                            key={tag.key}
                            onClick={() => setFormTags((prev) =>
                              prev.includes(tag.key) ? prev.filter((t) => t !== tag.key) : [...prev, tag.key]
                            )}
                            className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-emerald-900/50 border-emerald-400 text-emerald-300'
                                : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <Icon className={`w-3.5 h-3.5 ${tag.color}`} />
                            {tag.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Comment</label>
                    <textarea
                      value={formComment}
                      onChange={(e) => setFormComment(e.target.value)}
                      rows={2}
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                      placeholder="Optional comment..."
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-sm font-medium text-slate-100 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {submitting ? 'Recording...' : 'Record Feedback'}
                  </button>
                </form>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div className="flex flex-wrap gap-2">
                  {RATING_FILTERS.map((filter) => (
                    <button
                      key={filter.key}
                      onClick={() => setRatingFilter(filter.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                        ratingFilter === filter.key
                          ? 'bg-emerald-900/50 border-emerald-400 text-emerald-300'
                          : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search stop, customer, driver, comment..."
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg pl-10 pr-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
                <button
                  onClick={handleExportCsv}
                  disabled={!filteredFeedback.length}
                  className="px-3 py-1.5 text-sm font-medium text-slate-100 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download CSV
                </button>
              </div>

              {/* Feedback Table */}
              <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-hidden">
                {loading ? (
                  <div className="p-8 text-center text-slate-400">Loading feedback...</div>
                ) : filteredFeedback.length === 0 ? (
                  <div className="p-8 text-center text-slate-500">
                    {feedback.length === 0 ? 'No feedback recorded yet.' : 'No feedback matches current filters.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-900/50 border-b border-slate-700">
                        <tr className="text-left text-xs text-slate-400 uppercase tracking-wider">
                          <th className="p-3">Stop / Location</th>
                          <th className="p-3">Customer</th>
                          <th className="p-3">Driver</th>
                          <th className="p-3">Rating</th>
                          <th className="p-3">On Time</th>
                          <th className="p-3">Tags</th>
                          <th className="p-3">Comment</th>
                          <th className="p-3">Recorded</th>
                          <th className="p-3 w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {filteredFeedback.map((f) => (
                          <tr key={f.id} className="hover:bg-slate-800/50 transition-colors">
                            <td className="p-3 text-slate-100 font-medium">{f.stopLabel}</td>
                            <td className="p-3 text-slate-300">{f.customerName || '—'}</td>
                            <td className="p-3 text-slate-300">{f.driverName || '—'}</td>
                            <td className="p-3">
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-4 h-4 ${
                                      star <= f.rating ? 'fill-current text-amber-400' : 'text-slate-500'
                                    }`}
                                  />
                                ))}
                              </div>
                            </td>
                            <td className="p-3">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full ${
                                f.onTimeFlag
                                  ? 'bg-emerald-900/30 text-emerald-300 border border-emerald-700'
                                  : 'bg-rose-900/30 text-rose-300 border border-rose-700'
                              }`}>
                                {f.onTimeFlag ? (
                                  <>
                                    <CheckCircle className="w-3 h-3" />
                                    On Time
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3" />
                                    Late
                                  </>
                                )}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-1">
                                {f.tags.map((tag) => {
                                  const tagDef = FEEDBACK_TAGS.find((t) => t.key === tag);
                                  if (!tagDef) return <span key={tag} className="px-2 py-0.5 text-xs bg-slate-700 text-slate-300 rounded">{tag}</span>;
                                  const Icon = tagDef.icon;
                                  return (
                                    <span
                                      key={tag}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-slate-800 text-slate-300 rounded border border-slate-600"
                                    >
                                      <Icon className={`w-3 h-3 ${tagDef.color}`} />
                                      {tagDef.label}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="p-3 text-slate-400 max-w-xs truncate">{f.comment || '—'}</td>
                            <td className="p-3 text-slate-500 whitespace-nowrap">
                              {new Date(f.recordedAt).toLocaleString()}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => handleDelete(f.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-900/20 rounded-lg transition-colors"
                                title="Delete feedback"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-700 bg-slate-900/50 flex items-center justify-between text-xs text-slate-500">
              <span>{summary.totalCount} total feedback entries</span>
              <span>{filteredFeedback.length} showing</span>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-[1100] animate-slide-up">
          <div className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-100 shadow-lg flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            {toast}
          </div>
        </div>
      )}
    </>
  );
}