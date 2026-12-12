import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CategoricalStats,
  ColumnProfile,
  CompactProfilePayload,
  DatasetProfile,
  DateStats,
  InferredColumnType,
  NumericStats,
} from '../types/analytics';

const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB
const MAX_PROFILE_ROWS = 100000;

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'none',
  'nan',
  'nil',
  'undefined',
  '-',
  '--',
]);

const PII_NAME_REGEX =
  /(^|_|\b)(email|e_mail|mail|phone|mobile|tel|ssn|social_security|passport|license|address|street|zipcode|postal|first_name|last_name|full_name|customer_name|contact_name|user_name|username|password|passwd|secret|credit_card|card_number|iban|dob|birth_date|ip_address)(\b|_|$)/i;

const IDENTIFIER_NAME_REGEX =
  /(^|_)(id|uuid|guid|sku|code|key|hash|token|account_no|invoice_no|order_no|ref)$/i;

const EMAIL_VALUE_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_VALUE_REGEX = /^(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/;

export interface ParsedWorkbookHandle {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  extractSheetRows: (sheetName?: string) => {
    headers: string[];
    rows: Record<string, unknown>[];
    truncated: boolean;
  };
}

function normalizeCell(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (MISSING_TOKENS.has(str.toLowerCase())) return null;
  return str;
}

function parseNumericValue(val: string): number | null {
  // Reject strings that look like dates with slashes or dashes
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(val)) return null;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(val)) return null;

  const cleaned = val.replace(/[$,€£¥%\s]/g, '').replace(/,/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '+') return null;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseDateValue(val: string): number | null {
  if (val.length < 6 || val.length > 40) return null;
  // Exclude pure numbers (handled as numeric)
  if (/^[+-]?\d+(\.\d+)?$/.test(val)) return null;
  const hasDateSeparator = /[-/T:]/.test(val) || /[a-zA-Z]{3}/.test(val);
  if (!hasDateSeparator) return null;

  const ts = Date.parse(val);
  if (Number.isNaN(ts)) return null;
  // Sanity range: 1900 to 2100
  const minTs = Date.UTC(1900, 0, 1);
  const maxTs = Date.UTC(2100, 11, 31);
  if (ts < minTs || ts > maxTs) return null;
  return ts;
}

function isBooleanToken(val: string): boolean {
  const lower = val.toLowerCase();
  return (
    lower === 'true' ||
    lower === 'false' ||
    lower === 'yes' ||
    lower === 'no'
  );
}

function computeQuantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function roundTo(val: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function formatBinEdge(num: number): string {
  if (Math.abs(num) >= 10000) return Math.round(num).toLocaleString();
  if (Math.abs(num) >= 100) return num.toFixed(0);
  if (Math.abs(num) >= 1) return num.toFixed(1);
  return num.toFixed(2);
}

function deduplicateHeaders(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = String(h ?? '').trim() || `Column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });
}

function buildRowsFromMatrix(matrix: unknown[][]): {
  headers: string[];
  rows: Record<string, unknown>[];
  truncated: boolean;
} {
  // Filter completely empty trailing/leading rows
  const nonEmptyRows = matrix.filter(
    (r) =>
      Array.isArray(r) &&
      r.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    throw new Error('The selected dataset or worksheet is empty.');
  }
  if (nonEmptyRows.length === 1) {
    throw new Error(
      'The file only contains a header row with zero data records. Please upload a dataset with at least 1 data row.'
    );
  }

  const maxCols = Math.max(...nonEmptyRows.map((r) => r.length));
  if (maxCols === 0) {
    throw new Error('No columns were detected in the uploaded file.');
  }

  const headerRow = nonEmptyRows[0];
  const rawHeaders: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    rawHeaders.push(headerRow[c] !== undefined && headerRow[c] !== null ? String(headerRow[c]) : '');
  }
  const headers = deduplicateHeaders(rawHeaders);

  const dataRows = nonEmptyRows.slice(1);
  const truncated = dataRows.length > MAX_PROFILE_ROWS;
  const boundedRows = truncated ? dataRows.slice(0, MAX_PROFILE_ROWS) : dataRows;

  const rows: Record<string, unknown>[] = boundedRows.map((arr) => {
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = arr[c] ?? null;
    }
    return obj;
  });

  return { headers, rows, truncated };
}

export async function parseUploadedFile(file: File): Promise<ParsedWorkbookHandle> {
  if (!file) {
    throw new Error('No file was provided.');
  }

  const lowerName = file.name.toLowerCase();
  let fileType: 'csv' | 'xlsx' | 'xls';
  if (lowerName.endsWith('.csv')) {
    fileType = 'csv';
  } else if (lowerName.endsWith('.xlsx')) {
    fileType = 'xlsx';
  } else if (lowerName.endsWith('.xls')) {
    fileType = 'xls';
  } else {
    throw new Error(
      `Unsupported file type for "${file.name}". Please upload a .csv, .xlsx, or .xls file.`
    );
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes).`);
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB, which exceeds the 30 MB browser processing limit.`
    );
  }

  if (fileType === 'csv') {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error(`"${file.name}" contains no readable text.`);
    }

    const parsed = Papa.parse<string[]>(text, {
      header: false,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
    });

    if (parsed.errors && parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(
        `Could not parse CSV "${file.name}": ${parsed.errors[0].message}`
      );
    }

    const matrix = parsed.data;
    const extracted = buildRowsFromMatrix(matrix);

    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      fileType: 'csv',
      sheetNames: ['CSV'],
      extractSheetRows: () => extracted,
    };
  }

  // Excel (.xlsx / .xls) via SheetJS
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'array',
      cellDates: true,
      raw: false,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Invalid workbook binary';
    throw new Error(`Could not read Excel file "${file.name}": ${detail}`);
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error(`Excel file "${file.name}" contains no worksheets.`);
  }

  const sheetNames = workbook.SheetNames;

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileType,
    sheetNames,
    extractSheetRows: (selectedSheet?: string) => {
      const targetName = selectedSheet && sheetNames.includes(selectedSheet)
        ? selectedSheet
        : sheetNames[0];
      const worksheet = workbook.Sheets[targetName];
      if (!worksheet) {
        throw new Error(`Worksheet "${targetName}" could not be found.`);
      }
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
        header: 1,
        defval: null,
        blankrows: false,
      });
      return buildRowsFromMatrix(matrix);
    },
  };
}

export function profileDataset(params: {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheetName?: string;
  availableSheets?: string[];
  headers: string[];
  rows: Record<string, unknown>[];
  truncated?: boolean;
}): DatasetProfile {
  const {
    fileName,
    fileSizeBytes,
    fileType,
    sheetName,
    availableSheets,
    headers,
    rows,
    truncated,
  } = params;

  const rowCount = rows.length;
  const columnCount = headers.length;
  const profilingWarnings: string[] = [];

  if (truncated) {
    profilingWarnings.push(
      `Large dataset capped at ${MAX_PROFILE_ROWS.toLocaleString()} rows for responsive browser profiling.`
    );
  }
  if (rowCount < 30) {
    profilingWarnings.push(
      `Small sample size (${rowCount} rows): predictive machine learning generalizations are unreliable below 30–50 rows; descriptive and exploratory statistics are more appropriate.`
    );
  }

  // Exact duplicate row count using normalized cell string representation
  const seenRowSignatures = new Set<string>();
  let duplicateRowCount = 0;

  const normalizedRows: (string | null)[][] = new Array(rowCount);
  for (let r = 0; r < rowCount; r++) {
    const rowObj = rows[r];
    const normRow: (string | null)[] = new Array(columnCount);
    for (let c = 0; c < columnCount; c++) {
      normRow[c] = normalizeCell(rowObj[headers[c]]);
    }
    normalizedRows[r] = normRow;

    const signature = JSON.stringify(normRow);
    if (seenRowSignatures.has(signature)) {
      duplicateRowCount++;
    } else {
      seenRowSignatures.add(signature);
    }
  }

  const duplicateRowPct = rowCount > 0 ? roundTo((duplicateRowCount / rowCount) * 100, 2) : 0;
  if (duplicateRowCount > 0) {
    profilingWarnings.push(
      `Detected ${duplicateRowCount.toLocaleString()} exact duplicate row${duplicateRowCount === 1 ? '' : 's'} (${duplicateRowPct}%).`
    );
  }

  let totalMissingCells = 0;
  const typeCounts: Record<InferredColumnType, number> = {
    numeric: 0,
    categorical: 0,
    boolean: 0,
    date: 0,
    text: 0,
    identifier: 0,
    empty: 0,
  };

  const columns: ColumnProfile[] = headers.map((colName, colIdx) => {
    const values: string[] = [];
    let missingCount = 0;

    for (let r = 0; r < rowCount; r++) {
      const cell = normalizedRows[r][colIdx];
      if (cell === null) {
        missingCount++;
      } else {
        values.push(cell);
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = values.length;
    const missingPct = rowCount > 0 ? roundTo((missingCount / rowCount) * 100, 2) : 0;

    const frequencyMap = new Map<string, number>();
    for (const v of values) {
      frequencyMap.set(v, (frequencyMap.get(v) ?? 0) + 1);
    }
    const uniqueCount = frequencyMap.size;
    const uniquePct = nonNullCount > 0 ? roundTo((uniqueCount / nonNullCount) * 100, 2) : 0;
    const isConstant = nonNullCount > 0 && uniqueCount <= 1;

    // PII detection
    let piiValueHits = 0;
    const sampleCheckLimit = Math.min(values.length, 50);
    for (let i = 0; i < sampleCheckLimit; i++) {
      if (EMAIL_VALUE_REGEX.test(values[i]) || PHONE_VALUE_REGEX.test(values[i])) {
        piiValueHits++;
      }
    }
    const possiblePii =
      PII_NAME_REGEX.test(colName) ||
      (sampleCheckLimit > 0 && piiValueHits / sampleCheckLimit >= 0.4);

    // Type inference
    let numericHits = 0;
    let dateHits = 0;
    let boolHits = 0;
    let hasDecimal = false;
    const parsedNums: number[] = [];
    const parsedDates: number[] = [];

    for (const v of values) {
      if (isBooleanToken(v)) {
        boolHits++;
      }
      const num = parseNumericValue(v);
      if (num !== null) {
        numericHits++;
        parsedNums.push(num);
        if (!Number.isInteger(num)) hasDecimal = true;
      } else {
        const dt = parseDateValue(v);
        if (dt !== null) {
          dateHits++;
          parsedDates.push(dt);
        }
      }
    }

    let inferredType: InferredColumnType = 'text';
    if (nonNullCount === 0) {
      inferredType = 'empty';
    } else if (boolHits / nonNullCount >= 0.9) {
      inferredType = 'boolean';
    } else if (numericHits / nonNullCount >= 0.85) {
      if (
        IDENTIFIER_NAME_REGEX.test(colName) &&
        !hasDecimal &&
        uniquePct >= 85 &&
        rowCount >= 10
      ) {
        inferredType = 'identifier';
      } else {
        inferredType = 'numeric';
      }
    } else if (dateHits / nonNullCount >= 0.8) {
      inferredType = 'date';
    } else if (
      (IDENTIFIER_NAME_REGEX.test(colName) && uniquePct >= 80 && rowCount >= 10) ||
      (uniquePct >= 96 && rowCount >= 20 && !possiblePii)
    ) {
      inferredType = 'identifier';
    } else if (uniqueCount <= 50 || (uniquePct <= 35 && uniqueCount <= 200)) {
      inferredType = 'categorical';
    } else {
      inferredType = 'text';
    }

    const isHighCardinality =
      (inferredType === 'categorical' || inferredType === 'text') &&
      uniqueCount > 25 &&
      uniquePct > 40;

    typeCounts[inferredType]++;

    const qualityNotes: string[] = [];
    if (inferredType === 'empty') {
      qualityNotes.push('100% missing values (empty column)');
    } else {
      if (missingPct >= 30) {
        qualityNotes.push(`High missingness (${missingPct}%)`);
      } else if (missingPct > 0) {
        qualityNotes.push(`${missingPct}% missing values`);
      }
      if (isConstant) {
        qualityNotes.push('Constant value (zero variance)');
      }
      if (possiblePii) {
        qualityNotes.push('Potential PII (redacted from AI payload)');
      }
      if (inferredType === 'identifier') {
        qualityNotes.push('Unique identifier (exclude as model feature)');
      }
      if (isHighCardinality) {
        qualityNotes.push(`High cardinality (${uniqueCount} distinct values)`);
      }
    }

    let numericStats: NumericStats | undefined;
    if (inferredType === 'numeric' && parsedNums.length > 0) {
      const sorted = [...parsedNums].sort((a, b) => a - b);
      const n = sorted.length;
      const min = sorted[0];
      const max = sorted[n - 1];
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const mean = sum / n;
      const median = computeQuantile(sorted, 0.5);
      const q1 = computeQuantile(sorted, 0.25);
      const q3 = computeQuantile(sorted, 0.75);
      const iqr = q3 - q1;
      const variance =
        n > 1
          ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1)
          : 0;
      const stdDev = Math.sqrt(variance);

      const lowerFence = q1 - 1.5 * iqr;
      const upperFence = q3 + 1.5 * iqr;
      let outlierCount = 0;
      if (iqr > 0) {
        for (const v of sorted) {
          if (v < lowerFence || v > upperFence) outlierCount++;
        }
      }
      const outlierPct = roundTo((outlierCount / n) * 100, 2);
      if (outlierCount > 0) {
        qualityNotes.push(
          `${outlierCount} IQR outlier${outlierCount === 1 ? '' : 's'} (${outlierPct}%)`
        );
      }

      // 8-bin histogram
      const binCount = max === min ? 1 : 8;
      const step = max === min ? 1 : (max - min) / binCount;
      const counts = new Array(binCount).fill(0);
      for (const v of sorted) {
        let idx = max === min ? 0 : Math.floor((v - min) / step);
        if (idx >= binCount) idx = binCount - 1;
        if (idx < 0) idx = 0;
        counts[idx]++;
      }
      const histogram = counts.map((count, i) => {
        if (max === min) {
          return { binLabel: formatBinEdge(min), count };
        }
        const start = min + i * step;
        const end = min + (i + 1) * step;
        return {
          binLabel: `${formatBinEdge(start)}–${formatBinEdge(end)}`,
          count,
        };
      });

      numericStats = {
        min: roundTo(min, 4),
        max: roundTo(max, 4),
        mean: roundTo(mean, 4),
        median: roundTo(median, 4),
        stdDev: roundTo(stdDev, 4),
        q1: roundTo(q1, 4),
        q3: roundTo(q3, 4),
        iqr: roundTo(iqr, 4),
        outlierCount,
        outlierPct,
        outlierLowerBound: roundTo(lowerFence, 4),
        outlierUpperBound: roundTo(upperFence, 4),
        histogram,
      };
    }

    let categoricalStats: CategoricalStats | undefined;
    if (
      (inferredType === 'categorical' || inferredType === 'boolean' || inferredType === 'text') &&
      nonNullCount > 0
    ) {
      const sortedEntries = Array.from(frequencyMap.entries()).sort(
        (a, b) => b[1] - a[1]
      );
      const topSlice = sortedEntries.slice(0, 8);
      const shownCount = topSlice.reduce((acc, [, c]) => acc + c, 0);
      categoricalStats = {
        topValues: topSlice.map(([value, count]) => ({
          value: value.length > 48 ? `${value.slice(0, 45)}...` : value,
          count,
          percentage: roundTo((count / nonNullCount) * 100, 2),
        })),
        otherCount: Math.max(0, nonNullCount - shownCount),
      };
    }

    let dateStats: DateStats | undefined;
    if (inferredType === 'date' && parsedDates.length > 0) {
      const sortedDates = [...parsedDates].sort((a, b) => a - b);
      const minTs = sortedDates[0];
      const maxTs = sortedDates[sortedDates.length - 1];
      const spanDays = Math.max(0, Math.round((maxTs - minTs) / (1000 * 60 * 60 * 24)));
      let granularityHint = 'Single timestamp';
      if (spanDays >= 730) granularityHint = 'Multi-year span';
      else if (spanDays >= 60) granularityHint = 'Multi-month span';
      else if (spanDays >= 1) granularityHint = 'Daily / short-term span';

      const bucketMap = new Map<string, number>();
      const useYearMonth = spanDays > 45 && spanDays <= 1825;
      const useYear = spanDays > 1825;

      for (const ts of sortedDates) {
        const d = new Date(ts);
        const key = useYear
          ? String(d.getUTCFullYear())
          : useYearMonth
            ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
            : d.toISOString().slice(0, 10);
        bucketMap.set(key, (bucketMap.get(key) ?? 0) + 1);
      }

      const timeline = Array.from(bucketMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(0, 24)
        .map(([period, count]) => ({ period, count }));

      dateStats = {
        minDate: new Date(minTs).toISOString().slice(0, 10),
        maxDate: new Date(maxTs).toISOString().slice(0, 10),
        spanDays,
        granularityHint,
        timeline,
      };
    }

    return {
      name: colName,
      index: colIdx,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      uniquePct,
      isConstant,
      isHighCardinality,
      possiblePii,
      qualityNotes,
      numericStats,
      categoricalStats,
      dateStats,
    };
  });

  const totalCells = rowCount * columnCount;
  const completenessPct =
    totalCells > 0 ? roundTo(((totalCells - totalMissingCells) / totalCells) * 100, 2) : 0;

  // Build up to 3 anonymized sample rows (redacting PII & identifiers)
  const sampleIndices = [0, Math.floor(rowCount / 2), rowCount - 1].filter(
    (idx, pos, arr) => idx >= 0 && idx < rowCount && arr.indexOf(idx) === pos
  );

  const anonymizedSampleRows = sampleIndices.map((rIdx) => {
    const rowObj: Record<string, string> = {};
    columns.slice(0, 25).forEach((col) => {
      const raw = normalizedRows[rIdx][col.index];
      if (raw === null) {
        rowObj[col.name] = '[MISSING]';
      } else if (col.possiblePii) {
        rowObj[col.name] = '[REDACTED_PII]';
      } else if (col.inferredType === 'identifier') {
        rowObj[col.name] = `[ID_${rIdx + 1}]`;
      } else {
        rowObj[col.name] = raw.length > 60 ? `${raw.slice(0, 57)}...` : raw;
      }
    });
    return rowObj;
  });

  return {
    fileName,
    fileSizeBytes,
    fileType,
    sheetName,
    availableSheets,
    rowCount,
    columnCount,
    duplicateRowCount,
    duplicateRowPct,
    totalCells,
    totalMissingCells,
    completenessPct,
    typeCounts,
    columns,
    anonymizedSampleRows,
    profilingWarnings,
    profiledAtIso: new Date().toISOString(),
  };
}

export function toCompactProfilePayload(profile: DatasetProfile): CompactProfilePayload {
  return {
    fileName: profile.fileName,
    fileType: profile.fileType,
    sheetName: profile.sheetName,
    rowCount: profile.rowCount,
    columnCount: profile.columnCount,
    duplicateRowCount: profile.duplicateRowCount,
    duplicateRowPct: profile.duplicateRowPct,
    completenessPct: profile.completenessPct,
    typeCounts: profile.typeCounts,
    columns: profile.columns.slice(0, 120).map((col) => ({
      name: col.name,
      inferredType: col.inferredType,
      nonNullCount: col.nonNullCount,
      missingCount: col.missingCount,
      missingPct: col.missingPct,
      uniqueCount: col.uniqueCount,
      uniquePct: col.uniquePct,
      isConstant: col.isConstant,
      isHighCardinality: col.isHighCardinality,
      possiblePii: col.possiblePii,
      qualityNotes: col.qualityNotes.slice(0, 5),
      numericSummary: col.numericStats
        ? {
            min: col.numericStats.min,
            max: col.numericStats.max,
            mean: col.numericStats.mean,
            median: col.numericStats.median,
            stdDev: col.numericStats.stdDev,
            q1: col.numericStats.q1,
            q3: col.numericStats.q3,
            iqr: col.numericStats.iqr,
            outlierCount: col.numericStats.outlierCount,
            outlierPct: col.numericStats.outlierPct,
          }
        : undefined,
      topCategories: col.categoricalStats
        ? col.categoricalStats.topValues.slice(0, 6)
        : undefined,
      dateSummary: col.dateStats
        ? {
            minDate: col.dateStats.minDate,
            maxDate: col.dateStats.maxDate,
            spanDays: col.dateStats.spanDays,
            granularityHint: col.dateStats.granularityHint,
          }
        : undefined,
    })),
    anonymizedSampleRows: profile.anonymizedSampleRows,
    profilingWarnings: profile.profilingWarnings.slice(0, 10),
  };
}
