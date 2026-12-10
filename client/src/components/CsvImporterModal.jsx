import { Fragment, useState, useMemo, useCallback } from 'react';
import {
  Download,
  Upload,
  FileText,
  X,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getDistanceMeters, normalizeStopLabel } from '../utils/geoUtils';

const REQUIRED_HEADERS = ['label', 'lat', 'lng'];
const OPTIONAL_HEADERS = ['priority', 'weight_kg', 'time_window'];
const ALL_HEADERS = [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS];
const TIME_WINDOWS = ['Anytime', 'Morning (9-12)', 'Afternoon (12-4)', 'Evening (4-8)'];

const SAMPLE_CSV = `label,lat,lng,priority,weight_kg,time_window
"Ferry Building Depot",37.7955,-122.3937,false,0,Anytime
"Golden Gate Overlook",37.8016,-122.4754,high,8.5,"Morning (9-12)"
"Mission Dolores Park",37.7596,-122.4269,normal,6.0,"Afternoon (12-4)"
"Fisherman's Wharf",37.8080,-122.4177,normal,11.0,"Morning (9-12)"
"Chase Center",37.7680,-122.3877,high,9.5,"Afternoon (12-4)"
"Twin Peaks Hub",37.7544,-122.4477,normal,7.0,"Evening (4-8)"
"Sunset District Market",37.7636,-122.4776,normal,5.5,Anytime
"Bayview Logistics Annex",37.7435,-122.3881,normal,12.0,"Evening (4-8)"`;

function parseCSV(text) {
  const lines = text.trim().split('\n');
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = [];
    let current = '';
    let inQuotes = false;

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        if (inQuotes && line[j + 1] === '"') {
          current += '"';
          j++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const row = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] !== undefined ? values[idx].replace(/^"|"$/g, '') : '';
    });
    rows.push(row);
  }

  return { headers, rows };
}

function validateRow(row, index) {
  const errors = [];
  const warnings = [];

  if (!row.label || row.label.trim() === '') {
    errors.push('Missing label');
  }

  const lat = Number(row.lat);
  if (isNaN(lat) || lat < -90 || lat > 90) {
    errors.push('Invalid latitude (must be -90 to 90)');
  }

  const lng = Number(row.lng);
  if (isNaN(lng) || lng < -180 || lng > 180) {
    errors.push('Invalid longitude (must be -180 to 180)');
  }

  const weight = Number(row.weight_kg);
  if (row.weight_kg !== '' && (isNaN(weight) || weight < 0)) {
    errors.push('Invalid weight (must be positive number)');
  }

  const priority = (row.priority || '').toLowerCase();
  if (row.priority && !['high', 'normal', 'true', 'false'].includes(priority)) {
    warnings.push('Priority should be "high" or "normal" (defaults to normal)');
  }

  const timeWindow = row.time_window;
  if (timeWindow && !TIME_WINDOWS.includes(timeWindow)) {
    warnings.push(`Time window not recognized (defaults to "Anytime")`);
  }

  return { errors, warnings, isValid: errors.length === 0 };
}

function normalizeRow(row, index) {
  const priority = (row.priority || '').toLowerCase();
  const isPriorityHigh = priority === 'high' || priority === 'true';

  const weight = Number(row.weight_kg);
  const weightKg = isNaN(weight) || weight < 0 ? 2.0 : weight;

  const timeWindow = TIME_WINDOWS.includes(row.time_window) ? row.time_window : 'Anytime';

  const notes = String(row.delivery_notes ?? row.notes ?? '').trim();

  return {
    label: row.label.trim(),
    lat: Number(row.lat),
    lng: Number(row.lng),
    priority: isPriorityHigh ? 'high' : 'normal',
    weightKg,
    timeWindow,
    address: `${Number(row.lat).toFixed(4)}, ${Number(row.lng).toFixed(4)}`,
    ...(notes ? { deliveryNotes: notes } : {}),
  };
}

export default function CsvImporterModal({ isOpen, onClose, onImport, existingStops = [] }) {
  const [inputMethod, setInputMethod] = useState('file');
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [validationResults, setValidationResults] = useState([]);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const handleFileChange = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      alert('Please select a CSV file.');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      setCsvText(text);
      processCSV(text);
    };
    reader.readAsText(file);
  }, []);

  const handleTextChange = useCallback((e) => {
    const text = e.target.value;
    setCsvText(text);
    setFileName('');
    processCSV(text);
  }, []);

  const processCSV = useCallback((text) => {
    try {
      const { headers, rows } = parseCSV(text);
      const missingRequired = REQUIRED_HEADERS.filter(h => !headers.includes(h));

      if (missingRequired.length > 0) {
        setParsedData({ headers, rows: [], error: `Missing required columns: ${missingRequired.join(', ')}` });
        setValidationResults([]);
        return;
      }

      const results = rows.map((row, idx) => {
        const validation = validateRow(row, idx);
        const normalized = validation.isValid ? normalizeRow(row, idx) : null;
        return { original: row, normalized, validation, index: idx };
      });

      setParsedData({ headers, rows, error: null });
      setValidationResults(results);
    } catch (err) {
      setParsedData({ headers: [], rows: [], error: `Failed to parse CSV: ${err.message}` });
      setValidationResults([]);
    }
  }, []);

  const downloadSample = useCallback(() => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'sample-stops.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }, []);

  const annotatedResults = useMemo(() => {
    const seenCsvRows = [];

    return validationResults.map((result) => {
      if (!result.validation.isValid || !result.normalized) {
        return { ...result, duplicateType: null, duplicateReason: '' };
      }

      const cand = result.normalized;
      const candLabel = normalizeStopLabel(cand.label);

      const matchesExisting = existingStops.some((s) => {
        const sameLabel = candLabel && normalizeStopLabel(s.label) === candLabel;
        const nearby = getDistanceMeters(cand.lat, cand.lng, s.lat, s.lng) <= 50;
        return sameLabel || nearby;
      });

      let duplicateType = null;
      let duplicateReason = '';

      if (matchesExisting) {
        duplicateType = 'map';
        duplicateReason = 'Matches existing stop on map';
      } else {
        const matchesCsv = seenCsvRows.some((prev) => {
          const sameLabel = candLabel && normalizeStopLabel(prev.label) === candLabel;
          const nearby = getDistanceMeters(cand.lat, cand.lng, prev.lat, prev.lng) <= 50;
          return sameLabel || nearby;
        });
        if (matchesCsv) {
          duplicateType = 'csv';
          duplicateReason = 'Duplicate of an earlier CSV row';
        }
      }

      seenCsvRows.push(cand);
      return { ...result, duplicateType, duplicateReason };
    });
  }, [validationResults, existingStops]);

  const validResults = useMemo(
    () => annotatedResults.filter((r) => r.validation.isValid && r.normalized),
    [annotatedResults]
  );

  const duplicateCount = useMemo(
    () => validResults.filter((r) => Boolean(r.duplicateReason)).length,
    [validResults]
  );

  const stopsToImport = useMemo(
    () =>
      validResults
        .filter((r) => !skipDuplicates || !r.duplicateReason)
        .map((r) => r.normalized),
    [validResults, skipDuplicates]
  );

  const invalidCount = annotatedResults.filter((r) => !r.validation.isValid).length;

  const handleImport = useCallback(() => {
    if (stopsToImport.length > 0) {
      onImport(stopsToImport);
      onClose();
    }
  }, [stopsToImport, onImport, onClose]);

  const toggleRowExpand = (index) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-4xl max-h-[90vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700 bg-slate-950/50">
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-400" />
            Import Stops from CSV
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Input Method Tabs */}
          <div className="flex gap-1 rounded-lg bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setInputMethod('file')}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors ${
                inputMethod === 'file'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Upload className="w-4 h-4 inline mr-1.5" /> Upload File
            </button>
            <button
              type="button"
              onClick={() => setInputMethod('paste')}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors ${
                inputMethod === 'paste'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-4 h-4 inline mr-1.5" /> Paste CSV Text
            </button>
          </div>

          {/* File Upload */}
          {inputMethod === 'file' && (
            <div className="space-y-3">
              <label className="flex flex-col gap-2 cursor-pointer">
                <span className="text-sm text-slate-300">Select a .csv file</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="sr-only"
                  id="csv-file-input"
                />
                <div className={`flex items-center justify-center gap-2 rounded-xl border-2 p-6 transition-all ${
                  fileName
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                }`}>
                  {fileName ? (
                    <div className="flex items-center gap-3 text-slate-100">
                      <FileText className="w-6 h-6 text-emerald-400" />
                      <span className="font-medium truncate max-w-[300px]">{fileName}</span>
                      <button
                        type="button"
                        onClick={() => { setFileName(''); setCsvText(''); setParsedData(null); setValidationResults([]); }}
                        className="text-slate-400 hover:text-slate-200 p-1"
                        aria-label="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-center text-slate-400">
                      <Upload className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-medium">Click or drag to upload</p>
                      <p className="text-xs text-slate-500">CSV file with label, lat, lng columns</p>
                    </div>
                  )}
                </div>
              </label>

              {fileName && (
                <button
                  type="button"
                  onClick={downloadSample}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/50 hover:bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Sample CSV
                </button>
              )}
            </div>
          )}

          {/* Paste CSV Text */}
          {inputMethod === 'paste' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm text-slate-300">Paste CSV content below</label>
                <button
                  type="button"
                  onClick={downloadSample}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/50 hover:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Sample
                </button>
              </div>
              <textarea
                value={csvText}
                onChange={handleTextChange}
                placeholder={SAMPLE_CSV}
                rows={8}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 font-mono resize-none"
                spellCheck={false}
              />
            </div>
          )}

          {/* Parsed Data Preview */}
          {parsedData && !parsedData.error && validationResults.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  Preview ({annotatedResults.length} rows)
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                    />
                    Skip duplicates on import
                  </label>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <CheckCircle className="w-3 h-3" />
                    {validResults.length} valid
                  </span>
                  {duplicateCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <AlertTriangle className="w-3 h-3" />
                      {duplicateCount} duplicate{duplicateCount !== 1 ? 's' : ''}
                    </span>
                  )}
                  {invalidCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-300">
                      <AlertCircle className="w-3 h-3" />
                      {invalidCount} invalid
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-900 border-b border-slate-800">
                    <tr>
                      <th className="w-10 px-2 py-2 text-left font-medium text-slate-400">#</th>
                      <th className="px-2 py-2 text-left font-medium text-slate-400">Label</th>
                      <th className="px-2 py-2 text-left font-medium text-slate-400">Lat / Lng</th>
                      <th className="px-2 py-2 text-left font-medium text-slate-400">Priority</th>
                      <th className="px-2 py-2 text-left font-medium text-slate-400">Weight (kg)</th>
                      <th className="px-2 py-2 text-left font-medium text-slate-400">Time Window</th>
                      <th className="w-10 px-2 py-2 text-center font-medium text-slate-400">Status</th>
                      <th className="w-10 px-2 py-2 text-center font-medium text-slate-400">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {annotatedResults.map((result, idx) => {
                      const { original, normalized, validation, duplicateType, duplicateReason } = result;
                      const isExpanded = expandedRows.has(idx);
                      const isValid = validation.isValid;
                      const isDup = Boolean(duplicateReason);

                      return (
                        <Fragment key={idx}>
                          <tr
                            className={`hover:bg-slate-900/50 transition-colors ${
                              !isValid
                                ? 'bg-rose-500/10'
                                : isDup
                                ? 'bg-amber-500/10'
                                : ''
                            }`}
                          >
                            <td className="px-2 py-2 text-slate-400 font-mono">{idx + 1}</td>
                            <td className="px-2 py-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`font-medium truncate block max-w-[200px] ${
                                    !isValid && !original.label
                                      ? 'text-rose-400'
                                      : isDup && skipDuplicates
                                      ? 'text-slate-400 line-through'
                                      : 'text-slate-100'
                                  }`}
                                >
                                  {original.label || '<missing>'}
                                </span>
                                {isDup && (
                                  <span
                                    className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                                    title={duplicateReason}
                                  >
                                    {duplicateType === 'map' ? 'Duplicate (Map)' : 'Duplicate (CSV)'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2 font-mono text-[11px]">
                              <span className={!isValid && (isNaN(Number(original.lat)) || Number(original.lat) < -90 || Number(original.lat) > 90) ? 'text-rose-400' : 'text-slate-300'}>
                                {original.lat}
                              </span>
                              {' '}/{' '}
                              <span className={!isValid && (isNaN(Number(original.lng)) || Number(original.lng) < -180 || Number(original.lng) > 180) ? 'text-rose-400' : 'text-slate-300'}>
                                {original.lng}
                              </span>
                            </td>
                            <td className="px-2 py-2">
                              <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                normalized?.priority === 'high'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}>
                                {normalized?.priority || (original.priority ? `${original.priority} ⚠` : 'normal')}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-slate-300 font-mono">
                              {normalized?.weightKg ?? (original.weight_kg || '2.0')}
                            </td>
                            <td className="px-2 py-2">
                              <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                TIME_WINDOWS.includes(normalized?.timeWindow || '')
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}>
                                {normalized?.timeWindow || (original.time_window ? `${original.time_window} ⚠` : 'Anytime')}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-center">
                              {!isValid ? (
                                <AlertCircle className="w-4 h-4 text-rose-400 mx-auto" title="Invalid" />
                              ) : isDup ? (
                                <AlertTriangle
                                  className="w-4 h-4 text-amber-400 mx-auto"
                                  title={skipDuplicates ? `${duplicateReason} (will skip)` : duplicateReason}
                                />
                              ) : (
                                <CheckCircle className="w-4 h-4 text-emerald-400 mx-auto" title="Valid" />
                              )}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => toggleRowExpand(idx)}
                                className="p-1 text-slate-400 hover:text-slate-200 transition-colors"
                                aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-900/50">
                              <td colSpan={8} className="px-4 py-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300 font-mono">
                                  <div className="space-y-1">
                                    <p><strong>Original Row:</strong></p>
                                    <pre className="bg-slate-950 p-2 rounded border border-slate-800 overflow-x-auto whitespace-pre-wrap text-[10px]">
                                      {JSON.stringify(original, null, 2)}
                                    </pre>
                                  </div>
                                  {validation.errors.length > 0 && (
                                    <div className="space-y-1 text-rose-300">
                                      <p><strong>Errors:</strong></p>
                                      <ul className="list-disc list-inside space-y-0.5">
                                        {validation.errors.map((err, ei) => <li key={ei}>{err}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  {validation.warnings.length > 0 && (
                                    <div className="space-y-1 text-amber-300">
                                      <p><strong>Warnings:</strong></p>
                                      <ul className="list-disc list-inside space-y-0.5">
                                        {validation.warnings.map((warn, wi) => <li key={wi}>{warn}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  {isValid && normalized && (
                                    <div className="space-y-1 text-emerald-300">
                                      <p><strong>Normalized (will be imported):</strong></p>
                                      <pre className="bg-slate-950 p-2 rounded border border-slate-800 overflow-x-auto whitespace-pre-wrap text-[10px]">
                                        {JSON.stringify(normalized, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {parsedData?.error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
              <p className="text-sm text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {parsedData.error}
              </p>
            </div>
          )}

          {/* Required Format Info */}
          <details className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-300 cursor-pointer">
              <FileText className="w-4 h-4 text-sky-400" />
              CSV Format Reference
            </summary>
            <div className="mt-3 space-y-2 text-xs text-slate-400 font-mono">
              <p><strong>Required columns:</strong> label, lat, lng</p>
              <p><strong>Optional columns:</strong> priority (high/normal), weight_kg (number), time_window (Anytime/Morning (9-12)/Afternoon (12-4)/Evening (4-8))</p>
              <p><strong>Defaults:</strong> priority=normal, weight_kg=2.0, time_window=Anytime</p>
              <p><strong>Latitude range:</strong> -90 to 90 | <strong>Longitude range:</strong> -180 to 180</p>
              <div className="bg-slate-900 p-2 rounded border border-slate-800 overflow-x-auto whitespace-pre-wrap text-[10px]">
                {SAMPLE_CSV}
              </div>
            </div>
          </details>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-700 bg-slate-950/50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm font-medium text-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={stopsToImport.length === 0}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:pointer-events-none text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 flex items-center gap-2 transition-all cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            Import {stopsToImport.length} Valid Stop{stopsToImport.length !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>
  );
}