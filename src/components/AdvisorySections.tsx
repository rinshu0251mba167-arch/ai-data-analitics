import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import type { AdvisoryResponse } from '../types/analytics';

interface AdvisorySectionsProps {
  advisory: AdvisoryResponse;
}

export const AdvisorySections: React.FC<AdvisorySectionsProps> = ({ advisory }) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [expandedRank, setExpandedRank] = useState<number | null>(
    advisory.rankedAlgorithms[0]?.rank ?? null
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(advisory.rankedAlgorithms.map((a) => a.category))
    );
    return ['All', ...unique];
  }, [advisory.rankedAlgorithms]);

  const filteredAlgorithms = useMemo(() => {
    if (categoryFilter === 'All') return advisory.rankedAlgorithms;
    return advisory.rankedAlgorithms.filter((a) => a.category === categoryFilter);
  }, [advisory.rankedAlgorithms, categoryFilter]);

  const suitabilityChartData = useMemo(() => {
    return advisory.rankedAlgorithms.map((a) => ({
      name:
        a.algorithmName.length > 26
          ? `${a.algorithmName.slice(0, 24)}..`
          : a.algorithmName,
      fullName: a.algorithmName,
      score: a.suitabilityScore,
      category: a.category,
    }));
  }, [advisory.rankedAlgorithms]);

  return (
    <div className="space-y-8">
      {/* Executive Assessment & Target Availability */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              AI Analytical Strategy &amp; Target Assessment
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Grounded in your computed dataset profile · Recommendations only (no ML models trained or evaluated)
            </p>
          </div>
          <div className="text-xs font-medium text-slate-700 whitespace-nowrap">
            Quality Rating: <span className="text-slate-900 font-semibold">{advisory.dataQualityAssessment.overallRating}</span>
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">{advisory.executiveSummary}</p>

        <div
          className={`p-4 rounded-md border flex items-start gap-3 ${
            advisory.targetAvailability.hasReliableTarget
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/70 border-amber-200 text-amber-950'
          }`}
        >
          {advisory.targetAvailability.hasReliableTarget ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 text-xs leading-relaxed">
            <p className="font-semibold text-sm">
              {advisory.targetAvailability.hasReliableTarget
                ? 'Reliable Supervised Target & Modeling Signal Identified'
                : 'No Reliable Supervised Target or Insufficient Data Signal'}
            </p>
            <p>{advisory.targetAvailability.assessment}</p>
            <p className="font-medium">
              Recommended Paradigm: {advisory.targetAvailability.recommendedApproach}
            </p>
          </div>
        </div>

        {/* AI Quality Findings */}
        {advisory.dataQualityAssessment.keyIssues.length > 0 && (
          <div className="pt-2">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">
              Prioritized Data Remediation Actions
            </h3>
            <p className="text-xs text-slate-600 mb-3">
              {advisory.dataQualityAssessment.summary}
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Severity</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Issue</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Columns</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Remediation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {advisory.dataQualityAssessment.keyIssues.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2.5 font-semibold uppercase whitespace-nowrap">
                        <span
                          className={
                            item.severity === 'high'
                              ? 'text-red-700'
                              : item.severity === 'medium'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {item.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-800">{item.issue}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {item.affectedColumns.join(', ') || 'Dataset-wide'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{item.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: BUSINESS OBJECTIVES */}
      <section
        id="business-objectives"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">04. Business Objectives</h2>
          <p className="mt-1 text-xs text-slate-500">
            Analytical goals, candidate target variables, and mapped input features derived from your schema
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {advisory.businessObjectives.map((obj, idx) => (
            <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {obj.objectiveTitle}
                </h3>
                <span className="text-xs font-medium text-blue-700 whitespace-nowrap">
                  {obj.analyticalTask}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{obj.description}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-slate-500 block">Target Variable</span>
                  <span className="font-mono font-medium text-slate-900">
                    {obj.targetVariable ?? 'None (Unsupervised / Exploratory)'}
                  </span>
                </div>
                <div className="md:col-span-2">
                  <span className="text-slate-500 block">Candidate Input Features</span>
                  <span className="font-mono text-slate-800">
                    {obj.inputFeatures.join(', ') || 'All non-identifier numeric & categorical features'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500">Feasibility: {obj.feasibilityNote}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 5: RANKED ALGORITHM RECOMMENDATIONS */}
      <section
        id="ranked-algorithms"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              05. Ranked Algorithm Recommendations
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Methods dynamically selected and scored for this dataset&apos;s structure and size
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Suitability Score Chart */}
        {suitabilityChartData.length > 0 && (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={suitabilityChartData}
                layout="vertical"
                margin={{ top: 4, right: 32, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={175}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value, _name, item) => [
                    `${value ?? 0}/100 (${item?.payload?.category ?? ''})`,
                    item?.payload?.fullName ?? '',
                  ]}
                  contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#cbd5e1' }}
                />
                <Bar dataKey="score" fill="#1d4ed8" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Ranked Expandable Method List */}
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
          {filteredAlgorithms.map((alg) => {
            const isOpen = expandedRank === alg.rank;
            return (
              <div key={alg.rank} className="bg-white">
                <button
                  type="button"
                  onClick={() => setExpandedRank(isOpen ? null : alg.rank)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        #{alg.rank}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {alg.algorithmName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {alg.category} · {alg.applicableObjective}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {alg.suitabilityScore}/100
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-5 pt-2 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-800 mb-1">Why This Fits Your Dataset</p>
                      <p className="text-slate-600 leading-relaxed">{alg.whyItFits}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="font-semibold text-slate-800 mb-1">Assumptions</p>
                        <ul className="space-y-1 text-slate-600">
                          {alg.assumptions.map((item, i) => (
                            <li key={i}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 mb-1">
                          Preprocessing Requirements
                        </p>
                        <ul className="space-y-1 text-slate-600">
                          {alg.preprocessingRequirements.map((item, i) => (
                            <li key={i}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 mb-1">Strengths</p>
                        <ul className="space-y-1 text-slate-600">
                          {alg.strengths.map((item, i) => (
                            <li key={i}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 mb-1">Limitations</p>
                        <ul className="space-y-1 text-slate-600">
                          {alg.limitations.map((item, i) => (
                            <li key={i}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200">
                      <p className="font-semibold text-slate-800 mb-1">Expected Analytical Outputs</p>
                      <p className="text-slate-600 leading-relaxed">{alg.expectedOutputs}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: BEST ALGORITHM BY OBJECTIVE */}
      <section
        id="best-by-objective"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            06. Best Algorithm by Objective
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Optimal primary method selected for each analytical objective
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Objective</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Best Method</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Suitability</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Readiness</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {advisory.bestAlgorithmByObjective.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-medium text-slate-900">{row.objectiveTitle}</td>
                  <td className="px-3 py-2.5 text-slate-800">
                    <span className="font-semibold">{row.bestAlgorithm}</span>
                    <span className="block text-slate-500">{row.category}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                    {row.suitabilityScore}/100
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                    {row.readinessLevel}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 leading-relaxed">{row.justification}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 7: STATISTICAL TECHNIQUES */}
      <section
        id="statistical-techniques"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">07. Statistical Techniques</h2>
          <p className="mt-1 text-xs text-slate-500">
            Foundational hypothesis tests, correlation methods, and diagnostic statistics
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {advisory.statisticalTechniques.map((tech, idx) => (
            <div key={idx} className="border border-slate-200 rounded-md p-4 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{tech.techniqueName}</h3>
                <span className="text-xs text-slate-500 whitespace-nowrap">{tech.category}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{tech.purpose}</p>
              <p className="text-xs text-slate-700">
                <span className="font-medium">Columns:</span>{' '}
                <span className="font-mono">{tech.applicableColumns.join(', ') || 'All relevant'}</span>
              </p>
              <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">
                {tech.interpretationGuide}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 8 & 9: BUSINESS APPLICATIONS & EXPECTED OUTCOMES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          id="business-applications"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-lg font-semibold text-slate-900">08. Business Applications</h2>
            <p className="mt-1 text-xs text-slate-500">
              Practical entrepreneurial and operational decisions supported by this data
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {advisory.businessApplications.map((app, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{app.applicationTitle}</h3>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    {app.targetStakeholder}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <span className="font-medium">Decision:</span> {app.decisionSupported}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{app.practicalImpact}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="expected-outcomes"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-lg font-semibold text-slate-900">09. Expected Outcomes</h2>
            <p className="mt-1 text-xs text-slate-500">
              Projected analytical deliverables (advisory guidance only; models are not trained here)
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {advisory.expectedOutcomes.map((out, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">{out.deliverable}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{out.analyticalValue}</p>
                <p className="text-xs text-slate-500 italic">{out.disclaimerNote}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 10 & 11: LIMITATIONS & SUGGESTED NEXT STEPS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          id="limitations"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-lg font-semibold text-slate-900">10. Limitations</h2>
            <p className="mt-1 text-xs text-slate-500">
              Methodological caveats, data gaps, and scope boundaries
            </p>
          </div>

          <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
            {advisory.limitations.map((lim, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>{lim}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="next-steps"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-lg font-semibold text-slate-900">11. Suggested Next Steps</h2>
            <p className="mt-1 text-xs text-slate-500">
              Ordered execution roadmap from data preparation to pilot validation
            </p>
          </div>

          <ol className="divide-y divide-slate-100">
            {advisory.suggestedNextSteps.map((step) => (
              <li key={step.stepNumber} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {String(step.stepNumber).padStart(2, '0')}.
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900">{step.actionTitle}</h3>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      step.priority === 'Immediate'
                        ? 'text-red-700'
                        : step.priority === 'Short-term'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {step.priority}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed pl-6">{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
};
