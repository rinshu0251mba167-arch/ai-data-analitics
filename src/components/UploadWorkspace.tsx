import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Play,
  UploadCloud,
} from 'lucide-react';
import { downloadSampleCsv } from '../utils/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onLoadSampleData: () => void;
  isParsing: boolean;
  parseError: string | null;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onLoadSampleData,
  isParsing,
  parseError,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 md:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-2">
              Entrepreneurship &amp; Innovation Analytics Workbench
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Turn raw spreadsheets into justified analytical strategies
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed max-w-2xl">
              Upload any CSV or Excel workbook. We compute exact column types, distributions,
              missingness, duplicates, and IQR outliers locally in your browser—then consult
              Gemini on a compact, PII-redacted profile to recommend tailored statistical methods
              and modeling approaches.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`mt-6 border border-dashed rounded-lg p-6 md:p-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/60'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="mx-auto w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 mb-3">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              {isParsing
                ? 'Parsing file and computing deterministic profile...'
                : 'Drop your CSV or Excel file here'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports .csv, .xlsx, and .xls up to 30 MB · Multi-sheet workbooks supported
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isParsing}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {isParsing ? 'Processing...' : 'Browse Dataset File'}
              </button>

              <button
                type="button"
                disabled={isParsing}
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 text-blue-700" />
                Try Sample Dataset
              </button>

              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Sample CSV
              </button>
            </div>
          </div>

          {parseError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 p-3.5 rounded-md bg-red-50 border border-red-200 text-red-900 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Unable to process file</p>
                <p className="text-xs text-red-800 mt-0.5">{parseError}</p>
              </div>
            </div>
          )}
        </div>

        <div
          id="how-to-use"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 md:p-8 flex flex-col justify-between"
        >
          <div>
            <h2 className="text-lg font-semibold text-slate-900">How to Use This Advisor</h2>
            <p className="mt-1 text-xs text-slate-500">
              Four transparent steps from raw table to defensible analytical strategy
            </p>

            <ol className="mt-5 divide-y divide-slate-100">
              <li className="py-3.5 first:pt-0">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    01.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Upload CSV or Excel</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Select a local .csv, .xlsx, or .xls file—or test immediately with the
                      startup SaaS sample dataset. Multi-sheet workbooks let you pick any tab.
                    </p>
                  </div>
                </div>
              </li>
              <li className="py-3.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    02.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Inspect Deterministic Statistics
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Review exact row counts, missingness, duplicates, numeric distributions,
                      IQR outliers, categorical frequencies, and date spans computed in code.
                    </p>
                  </div>
                </div>
              </li>
              <li className="py-3.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    03.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Run AI Analytics Advisory
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Click Analyze Dataset to send only the compact, PII-redacted profile to
                      Gemini for business objectives, ranked algorithms, and statistical tests.
                    </p>
                  </div>
                </div>
              </li>
              <li className="py-3.5 last:pb-0">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    04.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Export PDF &amp; Next Steps
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Download a structured PDF report for your project pitch or methodology
                      documentation, and load another dataset anytime without refreshing.
                    </p>
                  </div>
                </div>
              </li>
            </ol>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
            Privacy safeguard: Full raw rows and personal identifiers stay in your browser and are
            never transmitted to the AI model.
          </div>
        </div>
      </div>
    </div>
  );
};
