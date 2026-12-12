import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import type { ColumnProfile, DatasetProfile, InferredColumnType } from '../types/analytics';

interface ProfileSectionsProps {
  profile: DatasetProfile;
  onSelectSheet?: (sheetName: string) => void;
}

const TYPE_COLORS: Record<InferredColumnType, string> = {
  numeric: '#1d4ed8',
  categorical: '#0f766e',
  date: '#7c3aed',
  boolean: '#0369a1',
  identifier: '#64748b',
  text: '#d97706',
  empty: '#dc2626',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatNum(val: number): string {
  if (Math.abs(val) >= 1000) return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(2);
}

export const ProfileSections: React.FC<ProfileSectionsProps> = ({
  profile,
  onSelectSheet,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | InferredColumnType>('all');
  const [selectedColumnName, setSelectedColumnName] = useState<string>(
    profile.columns[0]?.name ?? ''
  );

  const selectedColumn: ColumnProfile | undefined = useMemo(() => {
    return (
      profile.columns.find((c) => c.name === selectedColumnName) ?? profile.columns[0]
    );
  }, [profile.columns, selectedColumnName]);

  const typeChartData = useMemo(() => {
    return (Object.entries(profile.typeCounts) as [InferredColumnType, number][])
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({
        type: type.charAt(0).toUpperCase() + type.slice(1),
        rawType: type,
        count,
      }));
  }, [profile.typeCounts]);

  const missingChartData = useMemo(() => {
    return profile.columns
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPct - a.missingPct)
      .slice(0, 12)
      .map((c) => ({
        name: c.name.length > 22 ? `${c.name.slice(0, 20)}..` : c.name,
        fullName: c.name,
        missingPct: c.missingPct,
        missingCount: c.missingCount,
      }));
  }, [profile.columns]);

  const flaggedColumns = useMemo(() => {
    return profile.columns.filter(
      (c) =>
        c.missingCount > 0 ||
        c.isConstant ||
        c.isHighCardinality ||
        c.possiblePii ||
        (c.numericStats?.outlierCount ?? 0) > 0
    );
  }, [profile.columns]);

  const filteredColumns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return profile.columns.filter((col) => {
      const matchesQuery = !q || col.name.toLowerCase().includes(q);
      const matchesType = typeFilter === 'all' || col.inferredType === typeFilter;
      return matchesQuery && matchesType;
    });
  }, [profile.columns, searchTerm, typeFilter]);

  const previewKeys = useMemo(() => {
    const first = profile.anonymizedSampleRows[0];
    return first ? Object.keys(first) : [];
  }, [profile.anonymizedSampleRows]);

  return (
    <div className="space-y-8">
      {/* SECTION 1: DATASET OVERVIEW */}
      <section
        id="dataset-overview"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">01. Dataset Overview</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-medium text-slate-800">{profile.fileName}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.fileType.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBytes(profile.fileSizeBytes)}</span>
              {profile.sheetName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Worksheet: {profile.sheetName}</span>
                </>
              )}
            </div>
          </div>

          {profile.availableSheets &&
            profile.availableSheets.length > 1 &&
            onSelectSheet && (
              <div className="flex items-center gap-2 shrink-0">
                <label
                  htmlFor="sheet-select"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Worksheet
                </label>
                <select
                  id="sheet-select"
                  value={profile.sheetName}
                  onChange={(e) => onSelectSheet(e.target.value)}
                  className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {profile.availableSheets.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
        </div>

        {/* 4-column KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Total Records</p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {profile.rowCount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {profile.totalCells.toLocaleString()} total cells
            </p>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Columns Detected</p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {profile.columnCount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {profile.typeCounts.numeric} numeric · {profile.typeCounts.categorical} categorical
            </p>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Data Completeness</p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {profile.completenessPct.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {profile.totalMissingCells.toLocaleString()} missing cells
            </p>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/50">
            <p className="text-xs font-medium text-slate-500">Duplicate Rows</p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {profile.duplicateRowCount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {profile.duplicateRowPct.toFixed(2)}% of rows
            </p>
          </div>
        </div>

        {/* Column Type Distribution + Sample Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Inferred Schema Composition
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Column counts classified deterministically from cell formats
            </p>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={typeChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="type"
                    width={82}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value ?? 0} columns`, 'Count']}
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 6,
                      borderColor: '#cbd5e1',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                    {typeChartData.map((entry) => (
                      <Cell key={entry.rawType} fill={TYPE_COLORS[entry.rawType]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Anonymized Sample Preview
              </h3>
              <span className="text-xs text-slate-500">
                3 representative rows · PII &amp; IDs masked
              </span>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    {previewKeys.map((key) => (
                      <th
                        key={key}
                        className="px-3 py-2 text-left font-semibold text-slate-700 whitespace-nowrap"
                      >
                        {key}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {profile.anonymizedSampleRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      {previewKeys.map((key) => (
                        <td
                          key={key}
                          className="px-3 py-2 text-slate-700 whitespace-nowrap font-mono tabular-nums"
                        >
                          {row[key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: DATA QUALITY */}
      <section
        id="data-quality"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">02. Data Quality Report</h2>
          <p className="mt-1 text-xs text-slate-500">
            Exact missingness rates, duplicate rows, IQR outliers, constant columns, and cardinality flags
          </p>
        </div>

        {profile.profilingWarnings.length > 0 && (
          <div className="space-y-2">
            {profile.profilingWarnings.map((warn, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Missing Values by Column
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Percentage of empty or null-equivalent entries per column
            </p>
            {missingChartData.length === 0 ? (
              <div className="h-52 border border-slate-200 rounded-md bg-emerald-50/50 flex flex-col items-center justify-center p-4 text-center">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mb-2" />
                <p className="text-sm font-semibold text-slate-900">Zero Missing Values</p>
                <p className="text-xs text-slate-600 mt-1">
                  All {profile.totalCells.toLocaleString()} cells contain populated values.
                </p>
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={missingChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      unit="%"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <Tooltip
                      formatter={(value, _name, item) => [
                        `${value ?? 0}% (${item?.payload?.missingCount ?? 0} rows)`,
                        item?.payload?.fullName ?? '',
                      ]}
                      contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#cbd5e1' }}
                    />
                    <Bar dataKey="missingPct" fill="#d97706" radius={[0, 4, 4, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Column Quality Diagnostics
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Columns exhibiting missingness, outliers, zero variance, or identifier flags
            </p>
            {flaggedColumns.length === 0 ? (
              <div className="border border-slate-200 rounded-md p-6 text-center text-xs text-slate-600">
                No missing values, constant columns, or IQR outliers detected across the dataset.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-md max-h-60">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-700">Column</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-700">Type</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-700">Missing</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-700">Findings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {flaggedColumns.map((c) => (
                      <tr key={c.name} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                          {c.name}
                        </td>
                        <td className="px-3 py-2 text-slate-600 capitalize whitespace-nowrap">
                          {c.inferredType}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {c.missingCount} ({c.missingPct}%)
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {c.qualityNotes.join(' · ') || 'High cardinality'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 3: COLUMN ANALYSIS */}
      <section
        id="column-analysis"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">03. Column Analysis</h2>
            <p className="mt-1 text-xs text-slate-500">
              Select any column to inspect its exact distribution, central tendency, spread, and outliers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter columns..."
                aria-label="Filter columns"
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 w-44"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
              {(
                ['all', 'numeric', 'categorical', 'date', 'boolean', 'identifier'] as const
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Column Table */}
          <div className="lg:col-span-7 overflow-x-auto border border-slate-200 rounded-md max-h-[420px]">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Column</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Type</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Unique</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Missing</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredColumns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      No columns match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredColumns.map((col) => {
                    const isSelected = selectedColumn?.name === col.name;
                    let quickSummary = '-';
                    if (col.numericStats) {
                      quickSummary = `μ ${formatNum(col.numericStats.mean)} · σ ${formatNum(col.numericStats.stdDev)}`;
                    } else if (col.categoricalStats?.topValues[0]) {
                      quickSummary = `Top: ${col.categoricalStats.topValues[0].value}`;
                    } else if (col.dateStats) {
                      quickSummary = `${col.dateStats.minDate} → ${col.dateStats.maxDate}`;
                    }

                    return (
                      <tr
                        key={col.name}
                        onClick={() => setSelectedColumnName(col.name)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {col.name}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 capitalize whitespace-nowrap">
                          {col.inferredType}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {col.uniqueCount.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {col.missingPct}%
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap max-w-[180px] truncate">
                          {quickSummary}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Column Inspector */}
          <div className="lg:col-span-5 border border-slate-200 rounded-md p-5 bg-slate-50/40">
            {selectedColumn ? (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <h3 className="text-base font-semibold text-slate-900 break-words">
                    {selectedColumn.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="capitalize font-medium text-blue-700">
                      {selectedColumn.inferredType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {selectedColumn.nonNullCount.toLocaleString()} valid
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {selectedColumn.missingCount.toLocaleString()} missing ({selectedColumn.missingPct}%)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {selectedColumn.uniqueCount.toLocaleString()} unique
                    </span>
                  </div>
                </div>

                {selectedColumn.numericStats && (
                  <>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Min</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNum(selectedColumn.numericStats.min)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Median</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNum(selectedColumn.numericStats.median)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Max</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNum(selectedColumn.numericStats.max)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mean</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNum(selectedColumn.numericStats.mean)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Std Dev</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNum(selectedColumn.numericStats.stdDev)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">IQR Outliers</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedColumn.numericStats.outlierCount} ({selectedColumn.numericStats.outlierPct}%)
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-slate-700 mb-2">
                        Value Distribution Histogram
                      </p>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={selectedColumn.numericStats.histogram}
                            margin={{ top: 4, right: 8, left: -16, bottom: 20 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="binLabel"
                              tick={{ fontSize: 9, fill: '#64748b' }}
                              interval={0}
                              angle={-25}
                              textAnchor="end"
                            />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                            <Tooltip
                              formatter={(value) => [`${value ?? 0} rows`, 'Frequency']}
                              contentStyle={{ fontSize: 11, borderRadius: 6 }}
                            />
                            <Bar dataKey="count" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </>
                )}

                {selectedColumn.categoricalStats && (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-slate-700">
                      Top Category Frequencies
                    </p>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={selectedColumn.categoricalStats.topValues}
                          layout="vertical"
                          margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                          <YAxis
                            type="category"
                            dataKey="value"
                            width={90}
                            tick={{ fontSize: 10, fill: '#334155' }}
                          />
                          <Tooltip
                            formatter={(value, _name, item) => [
                              `${value ?? 0} (${item?.payload?.percentage ?? 0}%)`,
                              'Count',
                            ]}
                            contentStyle={{ fontSize: 11, borderRadius: 6 }}
                          />
                          <Bar dataKey="count" fill="#0f766e" radius={[0, 3, 3, 0]} barSize={14} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {selectedColumn.categoricalStats.otherCount > 0 && (
                      <p className="text-xs text-slate-500 tabular-nums">
                        Plus {selectedColumn.categoricalStats.otherCount.toLocaleString()} rows in
                        remaining categories.
                      </p>
                    )}
                  </div>
                )}

                {selectedColumn.dateStats && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Earliest Date</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedColumn.dateStats.minDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Latest Date</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedColumn.dateStats.maxDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Time Span</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedColumn.dateStats.spanDays.toLocaleString()} days
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Granularity</span>
                        <span className="font-semibold text-slate-900">
                          {selectedColumn.dateStats.granularityHint}
                        </span>
                      </div>
                    </div>

                    {selectedColumn.dateStats.timeline.length > 0 && (
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={selectedColumn.dateStats.timeline}
                            margin={{ top: 4, right: 8, left: -16, bottom: 20 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="period"
                              tick={{ fontSize: 9, fill: '#64748b' }}
                              angle={-25}
                              textAnchor="end"
                            />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
                            <Bar dataKey="count" fill="#7c3aed" radius={[3, 3, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                )}

                {!selectedColumn.numericStats &&
                  !selectedColumn.categoricalStats &&
                  !selectedColumn.dateStats && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {selectedColumn.inferredType === 'identifier'
                        ? 'This column contains high-cardinality unique identifiers and should be excluded as a predictive input feature to prevent leakage or memorization.'
                        : 'This column contains no non-null values for statistical summarization.'}
                    </p>
                  )}

                {selectedColumn.qualityNotes.length > 0 && (
                  <div className="pt-3 border-t border-slate-200">
                    <p className="text-xs font-semibold text-slate-700 mb-1">Diagnostic Notes</p>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {selectedColumn.qualityNotes.map((note, idx) => (
                        <li key={idx}>• {note}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select a column to inspect statistics.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
