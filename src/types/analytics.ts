export type InferredColumnType =
  | 'numeric'
  | 'categorical'
  | 'boolean'
  | 'date'
  | 'text'
  | 'identifier'
  | 'empty';

export interface HistogramBin {
  binLabel: string;
  count: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  outlierCount: number;
  outlierPct: number;
  outlierLowerBound: number;
  outlierUpperBound: number;
  histogram: HistogramBin[];
}

export interface CategoricalFrequency {
  value: string;
  count: number;
  percentage: number;
}

export interface CategoricalStats {
  topValues: CategoricalFrequency[];
  otherCount: number;
}

export interface DateTimelinePoint {
  period: string;
  count: number;
}

export interface DateStats {
  minDate: string;
  maxDate: string;
  spanDays: number;
  granularityHint: string;
  timeline: DateTimelinePoint[];
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: InferredColumnType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  isConstant: boolean;
  isHighCardinality: boolean;
  possiblePii: boolean;
  qualityNotes: string[];
  numericStats?: NumericStats;
  categoricalStats?: CategoricalStats;
  dateStats?: DateStats;
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheetName?: string;
  availableSheets?: string[];
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  totalCells: number;
  totalMissingCells: number;
  completenessPct: number;
  typeCounts: Record<InferredColumnType, number>;
  columns: ColumnProfile[];
  anonymizedSampleRows: Record<string, string>[];
  profilingWarnings: string[];
  profiledAtIso: string;
}

export interface CompactColumnSummary {
  name: string;
  inferredType: InferredColumnType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  isConstant: boolean;
  isHighCardinality: boolean;
  possiblePii: boolean;
  qualityNotes: string[];
  numericSummary?: {
    min: number;
    max: number;
    mean: number;
    median: number;
    stdDev: number;
    q1: number;
    q3: number;
    iqr: number;
    outlierCount: number;
    outlierPct: number;
  };
  topCategories?: { value: string; count: number; percentage: number }[];
  dateSummary?: {
    minDate: string;
    maxDate: string;
    spanDays: number;
    granularityHint: string;
  };
}

export interface CompactProfilePayload {
  fileName: string;
  fileType: 'csv' | 'xlsx' | 'xls';
  sheetName?: string;
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  completenessPct: number;
  typeCounts: Record<InferredColumnType, number>;
  columns: CompactColumnSummary[];
  anonymizedSampleRows: Record<string, string>[];
  profilingWarnings: string[];
}

export interface QualityIssue {
  severity: 'high' | 'medium' | 'low';
  issue: string;
  affectedColumns: string[];
  recommendation: string;
}

export interface BusinessObjective {
  objectiveTitle: string;
  description: string;
  analyticalTask: string;
  targetVariable: string | null;
  inputFeatures: string[];
  feasibilityNote: string;
}

export interface RankedAlgorithm {
  rank: number;
  algorithmName: string;
  category: string;
  suitabilityScore: number;
  applicableObjective: string;
  whyItFits: string;
  assumptions: string[];
  preprocessingRequirements: string[];
  strengths: string[];
  limitations: string[];
  expectedOutputs: string;
}

export interface BestAlgorithmMapping {
  objectiveTitle: string;
  bestAlgorithm: string;
  category: string;
  suitabilityScore: number;
  justification: string;
  readinessLevel: string;
}

export interface StatisticalTechnique {
  techniqueName: string;
  category: string;
  purpose: string;
  applicableColumns: string[];
  interpretationGuide: string;
}

export interface BusinessApplication {
  applicationTitle: string;
  decisionSupported: string;
  targetStakeholder: string;
  practicalImpact: string;
}

export interface ExpectedOutcome {
  deliverable: string;
  analyticalValue: string;
  disclaimerNote: string;
}

export interface NextStep {
  stepNumber: number;
  actionTitle: string;
  detail: string;
  priority: 'Immediate' | 'Short-term' | 'Next Phase';
}

export interface AdvisoryResponse {
  executiveSummary: string;
  targetAvailability: {
    hasReliableTarget: boolean;
    assessment: string;
    recommendedApproach: string;
  };
  dataQualityAssessment: {
    overallRating: string;
    summary: string;
    keyIssues: QualityIssue[];
  };
  businessObjectives: BusinessObjective[];
  rankedAlgorithms: RankedAlgorithm[];
  bestAlgorithmByObjective: BestAlgorithmMapping[];
  statisticalTechniques: StatisticalTechnique[];
  businessApplications: BusinessApplication[];
  expectedOutcomes: ExpectedOutcome[];
  limitations: string[];
  suggestedNextSteps: NextStep[];
}
