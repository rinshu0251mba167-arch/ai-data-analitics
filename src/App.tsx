import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  FilePlus2,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import { AdvisorySections } from './components/AdvisorySections';
import { ProfileSections } from './components/ProfileSections';
import { UploadWorkspace } from './components/UploadWorkspace';
import type { AdvisoryResponse, DatasetProfile } from './types/analytics';
import {
  ParsedWorkbookHandle,
  parseUploadedFile,
  profileDataset,
  toCompactProfilePayload,
} from './utils/datasetProfiler';
import { exportAnalyticsPdfReport } from './utils/pdfReport';
import { downloadSampleCsv, generateSampleStartupCsv } from './utils/sampleDatasets';

const PROFILE_NAV_ITEMS = [
  { id: 'dataset-overview', label: '01. Dataset Overview' },
  { id: 'data-quality', label: '02. Data Quality' },
  { id: 'column-analysis', label: '03. Column Analysis' },
];

const ADVISORY_NAV_ITEMS = [
  { id: 'business-objectives', label: '04. Business Objectives' },
  { id: 'ranked-algorithms', label: '05. Ranked Algorithms' },
  { id: 'best-by-objective', label: '06. Best by Objective' },
  { id: 'statistical-techniques', label: '07. Statistical Techniques' },
  { id: 'business-applications', label: '08. Business Applications' },
  { id: 'expected-outcomes', label: '09. Expected Outcomes' },
  { id: 'limitations', label: '10. Limitations' },
  { id: 'next-steps', label: '11. Suggested Next Steps' },
];

export default function App() {
  const [workbookHandle, setWorkbookHandle] = useState<ParsedWorkbookHandle | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [advisory, setAdvisory] = useState<AdvisoryResponse | null>(null);

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const handleFileSelected = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    setAnalyzeError(null);

    try {
      const handle = await parseUploadedFile(file);
      const initialSheet = handle.sheetNames[0];
      const extracted = handle.extractSheetRows(initialSheet);
      const computedProfile = profileDataset({
        fileName: handle.fileName,
        fileSizeBytes: handle.fileSizeBytes,
        fileType: handle.fileType,
        sheetName: handle.fileType === 'csv' ? undefined : initialSheet,
        availableSheets: handle.fileType === 'csv' ? undefined : handle.sheetNames,
        headers: extracted.headers,
        rows: extracted.rows,
        truncated: extracted.truncated,
      });

      setWorkbookHandle(handle);
      setProfile(computedProfile);
      setAdvisory(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error parsing file.';
      setParseError(message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSampleData = async () => {
    const csvText = generateSampleStartupCsv();
    const sampleFile = new File([csvText], 'startup_customer_growth_sample.csv', {
      type: 'text/csv',
    });
    await handleFileSelected(sampleFile);
  };

  const handleSelectSheet = (sheetName: string) => {
    if (!workbookHandle) return;
    setParseError(null);
    setAnalyzeError(null);
    try {
      const extracted = workbookHandle.extractSheetRows(sheetName);
      const computedProfile = profileDataset({
        fileName: workbookHandle.fileName,
        fileSizeBytes: workbookHandle.fileSizeBytes,
        fileType: workbookHandle.fileType,
        sheetName,
        availableSheets: workbookHandle.sheetNames,
        headers: extracted.headers,
        rows: extracted.rows,
        truncated: extracted.truncated,
      });
      setProfile(computedProfile);
      setAdvisory(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read selected worksheet.';
      setParseError(message);
    }
  };

  const handleAnalyzeDataset = async () => {
    if (!profile) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const compactPayload = toCompactProfilePayload(profile);
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(compactPayload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate AI analytics recommendations.');
      }

      if (!data?.advisory) {
        throw new Error('Server returned an incomplete advisory response.');
      }

      setAdvisory(data.advisory as AdvisoryResponse);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach analytics advisor service.';
      setAnalyzeError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetDataset = () => {
    setWorkbookHandle(null);
    setProfile(null);
    setAdvisory(null);
    setParseError(null);
    setAnalyzeError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = () => {
    if (!profile) return;
    exportAnalyticsPdfReport(profile, advisory);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Data Analytics Advisor
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            {profile ? (
              <>
                <a
                  href="#dataset-overview"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Overview
                </a>
                <a
                  href="#data-quality"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Data Quality
                </a>
                <a
                  href="#column-analysis"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Columns
                </a>
                <a
                  href="#ranked-algorithms"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Algorithms
                </a>
                <a
                  href="#next-steps"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Next Steps
                </a>
              </>
            ) : (
              <>
                <a
                  href="#how-to-use"
                  className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  How to Use
                </a>
              </>
            )}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            {!profile ? (
              <button
                type="button"
                onClick={handleLoadSampleData}
                disabled={isParsing}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Sample Dataset
              </button>
            ) : !advisory ? (
              <button
                type="button"
                onClick={handleAnalyzeDataset}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  'Analyze Dataset'
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 md:py-8">
        {!profile ? (
          <UploadWorkspace
            onFileSelected={handleFileSelected}
            onLoadSampleData={handleLoadSampleData}
            isParsing={isParsing}
            parseError={parseError}
          />
        ) : (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Workspace Sidebar */}
            <aside className="no-print w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-lg p-4 lg:sticky lg:top-20 space-y-5">
              <div>
                <p className="text-xs font-medium text-slate-500">Active Dataset</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 truncate" title={profile.fileName}>
                  {profile.fileName}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                  {profile.rowCount.toLocaleString()} rows · {profile.columnCount} cols
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleAnalyzeDataset}
                  disabled={isAnalyzing}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Analyzing Dataset...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {advisory ? 'Re-run AI Analysis' : 'Analyze Dataset'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Report (PDF)
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print View
                </button>

                <button
                  type="button"
                  onClick={handleResetDataset}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Upload Another Dataset
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-1">
                <p className="text-xs font-semibold text-slate-800 mb-2">Report Sections</p>
                {PROFILE_NAV_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded transition-colors truncate"
                  >
                    {item.label}
                  </a>
                ))}
                {advisory &&
                  ADVISORY_NAV_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="block px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded transition-colors truncate"
                    >
                      {item.label}
                    </a>
                  ))}
              </div>

              <div className="pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Download Sample CSV
                </button>
              </div>
            </aside>

            {/* Primary Analytics Viewport */}
            <div className="flex-1 min-w-0 space-y-8">
              {parseError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Worksheet error</p>
                    <p className="text-xs text-red-800 mt-0.5">{parseError}</p>
                  </div>
                </div>
              )}

              <ProfileSections profile={profile} onSelectSheet={handleSelectSheet} />

              {/* Callout to trigger AI Analysis when not yet run */}
              {!advisory && !isAnalyzing && !analyzeError && (
                <section className="no-print bg-white border border-slate-200 rounded-lg p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="max-w-2xl">
                    <h2 className="text-base font-semibold text-slate-900">
                      Ready for AI-Powered Analytical Recommendations
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Send the compact, PII-redacted statistical profile above to Gemini to identify
                      viable business objectives, rank justified algorithms, recommend statistical
                      techniques, and flag modeling limitations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAnalyzeDataset}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Analyze Dataset
                  </button>
                </section>
              )}

              {/* Loading Skeleton State */}
              {isAnalyzing && (
                <section
                  aria-live="polite"
                  className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
                >
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-5 h-5 text-blue-700 animate-spin" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Generating structured analytics recommendations...
                      </p>
                      <p className="text-xs text-slate-500">
                        Evaluating column types, target feasibility, statistical assumptions, and
                        business objectives
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-4 bg-slate-100 rounded w-3/4" />
                    <div className="h-4 bg-slate-100 rounded w-5/6" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                      <div className="h-24 bg-slate-100 rounded" />
                      <div className="h-24 bg-slate-100 rounded" />
                      <div className="h-24 bg-slate-100 rounded" />
                    </div>
                  </div>
                </section>
              )}

              {/* Error State */}
              {analyzeError && !isAnalyzing && (
                <section
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-red-900">
                        AI Advisory Request Failed
                      </p>
                      <p className="text-xs text-red-800 mt-1">{analyzeError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAnalyzeDataset}
                    className="px-4 py-2 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Retry Analysis
                  </button>
                </section>
              )}

              {/* Populated AI Advisory Dashboard */}
              {advisory && !isAnalyzing && <AdvisorySections advisory={advisory} />}
            </div>
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            AI-Powered Data Analytics Advisor · University Entrepreneurship &amp; Innovation Project
          </span>
          <span>
            Deterministic profiling in browser · Gemini advisory via secure server API
          </span>
        </div>
      </footer>
    </div>
  );
}
