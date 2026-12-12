import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const CompactColumnSchema = z.object({
  name: z.string().max(200),
  inferredType: z.enum([
    'numeric',
    'categorical',
    'boolean',
    'date',
    'text',
    'identifier',
    'empty',
  ]),
  nonNullCount: z.number().int().min(0),
  missingCount: z.number().int().min(0),
  missingPct: z.number().min(0).max(100),
  uniqueCount: z.number().int().min(0),
  uniquePct: z.number().min(0).max(100),
  isConstant: z.boolean(),
  isHighCardinality: z.boolean(),
  possiblePii: z.boolean(),
  qualityNotes: z.array(z.string().max(300)).max(10),
  numericSummary: z
    .object({
      min: z.number(),
      max: z.number(),
      mean: z.number(),
      median: z.number(),
      stdDev: z.number(),
      q1: z.number(),
      q3: z.number(),
      iqr: z.number(),
      outlierCount: z.number().int().min(0),
      outlierPct: z.number().min(0).max(100),
    })
    .optional(),
  topCategories: z
    .array(
      z.object({
        value: z.string().max(150),
        count: z.number().int().min(0),
        percentage: z.number().min(0).max(100),
      })
    )
    .max(12)
    .optional(),
  dateSummary: z
    .object({
      minDate: z.string().max(64),
      maxDate: z.string().max(64),
      spanDays: z.number(),
      granularityHint: z.string().max(64),
    })
    .optional(),
});

const CompactProfilePayloadSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileType: z.enum(['csv', 'xlsx', 'xls']),
  sheetName: z.string().max(200).optional(),
  rowCount: z.number().int().min(1),
  columnCount: z.number().int().min(1).max(500),
  duplicateRowCount: z.number().int().min(0),
  duplicateRowPct: z.number().min(0).max(100),
  completenessPct: z.number().min(0).max(100),
  typeCounts: z.record(z.string(), z.number().int().min(0)),
  columns: z.array(CompactColumnSchema).min(1).max(250),
  anonymizedSampleRows: z
    .array(z.record(z.string(), z.string().max(120)))
    .max(3),
  profilingWarnings: z.array(z.string().max(400)).max(20),
});

const AdvisoryResponseSchema = z.object({
  executiveSummary: z.string().min(1),
  targetAvailability: z.object({
    hasReliableTarget: z.boolean(),
    assessment: z.string().min(1),
    recommendedApproach: z.string().min(1),
  }),
  dataQualityAssessment: z.object({
    overallRating: z.string().min(1),
    summary: z.string().min(1),
    keyIssues: z.array(
      z.object({
        severity: z.enum(['high', 'medium', 'low']),
        issue: z.string().min(1),
        affectedColumns: z.array(z.string()),
        recommendation: z.string().min(1),
      })
    ),
  }),
  businessObjectives: z.array(
    z.object({
      objectiveTitle: z.string().min(1),
      description: z.string().min(1),
      analyticalTask: z.string().min(1),
      targetVariable: z.string().nullable(),
      inputFeatures: z.array(z.string()),
      feasibilityNote: z.string().min(1),
    })
  ),
  rankedAlgorithms: z.array(
    z.object({
      rank: z.number().int().min(1),
      algorithmName: z.string().min(1),
      category: z.string().min(1),
      suitabilityScore: z.number().min(0).max(100),
      applicableObjective: z.string().min(1),
      whyItFits: z.string().min(1),
      assumptions: z.array(z.string()),
      preprocessingRequirements: z.array(z.string()),
      strengths: z.array(z.string()),
      limitations: z.array(z.string()),
      expectedOutputs: z.string().min(1),
    })
  ),
  bestAlgorithmByObjective: z.array(
    z.object({
      objectiveTitle: z.string().min(1),
      bestAlgorithm: z.string().min(1),
      category: z.string().min(1),
      suitabilityScore: z.number().min(0).max(100),
      justification: z.string().min(1),
      readinessLevel: z.string().min(1),
    })
  ),
  statisticalTechniques: z.array(
    z.object({
      techniqueName: z.string().min(1),
      category: z.string().min(1),
      purpose: z.string().min(1),
      applicableColumns: z.array(z.string()),
      interpretationGuide: z.string().min(1),
    })
  ),
  businessApplications: z.array(
    z.object({
      applicationTitle: z.string().min(1),
      decisionSupported: z.string().min(1),
      targetStakeholder: z.string().min(1),
      practicalImpact: z.string().min(1),
    })
  ),
  expectedOutcomes: z.array(
    z.object({
      deliverable: z.string().min(1),
      analyticalValue: z.string().min(1),
      disclaimerNote: z.string().min(1),
    })
  ),
  limitations: z.array(z.string().min(1)),
  suggestedNextSteps: z.array(
    z.object({
      stepNumber: z.number().int().min(1),
      actionTitle: z.string().min(1),
      detail: z.string().min(1),
      priority: z.enum(['Immediate', 'Short-term', 'Next Phase']),
    })
  ),
});

const advisoryGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description:
        'Concise executive synthesis of what this dataset represents, its analytical readiness, and headline strategy.',
    },
    targetAvailability: {
      type: Type.OBJECT,
      properties: {
        hasReliableTarget: {
          type: Type.BOOLEAN,
          description:
            'True only if at least one column is a viable supervised target variable given row count, variance, and missingness.',
        },
        assessment: {
          type: Type.STRING,
          description:
            'Explicit assessment of whether a reliable target variable and sufficient data exist, or why supervised learning is not yet justified.',
        },
        recommendedApproach: {
          type: Type.STRING,
          description:
            'Recommended analytical paradigm (e.g., supervised modeling, unsupervised discovery, descriptive statistics, or data collection remediation).',
        },
      },
      required: ['hasReliableTarget', 'assessment', 'recommendedApproach'],
    },
    dataQualityAssessment: {
      type: Type.OBJECT,
      properties: {
        overallRating: {
          type: Type.STRING,
          description: 'Overall data quality label such as Strong, Moderate, or Needs Remediation.',
        },
        summary: { type: Type.STRING },
        keyIssues: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              issue: { type: Type.STRING },
              affectedColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendation: { type: Type.STRING },
            },
            required: ['severity', 'issue', 'affectedColumns', 'recommendation'],
          },
        },
      },
      required: ['overallRating', 'summary', 'keyIssues'],
    },
    businessObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: { type: Type.STRING },
          description: { type: Type.STRING },
          analyticalTask: {
            type: Type.STRING,
            description:
              'e.g. Binary Classification, Multi-class Classification, Regression, Clustering, Time-Series Forecasting, Anomaly Detection, Exploratory Statistics.',
          },
          targetVariable: {
            type: Type.STRING,
            nullable: true,
            description: 'Exact column name if supervised, or null if unsupervised / descriptive.',
          },
          inputFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
          feasibilityNote: { type: Type.STRING },
        },
        required: [
          'objectiveTitle',
          'description',
          'analyticalTask',
          'targetVariable',
          'inputFeatures',
          'feasibilityNote',
        ],
      },
    },
    rankedAlgorithms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          algorithmName: {
            type: Type.STRING,
            description:
              'Concise, readable algorithm name (2-5 words, e.g. "Regularized Logistic Regression", "K-Means Clustering", "Prophet Time-Series"). Put technical nuances in whyItFits and assumptions.',
          },
          category: { type: Type.STRING },
          suitabilityScore: { type: Type.NUMBER },
          applicableObjective: { type: Type.STRING },
          whyItFits: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          preprocessingRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          expectedOutputs: { type: Type.STRING },
        },
        required: [
          'rank',
          'algorithmName',
          'category',
          'suitabilityScore',
          'applicableObjective',
          'whyItFits',
          'assumptions',
          'preprocessingRequirements',
          'strengths',
          'limitations',
          'expectedOutputs',
        ],
      },
    },
    bestAlgorithmByObjective: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: { type: Type.STRING },
          bestAlgorithm: { type: Type.STRING },
          category: { type: Type.STRING },
          suitabilityScore: { type: Type.NUMBER },
          justification: { type: Type.STRING },
          readinessLevel: { type: Type.STRING },
        },
        required: [
          'objectiveTitle',
          'bestAlgorithm',
          'category',
          'suitabilityScore',
          'justification',
          'readinessLevel',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          category: { type: Type.STRING },
          purpose: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          interpretationGuide: { type: Type.STRING },
        },
        required: [
          'techniqueName',
          'category',
          'purpose',
          'applicableColumns',
          'interpretationGuide',
        ],
      },
    },
    businessApplications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          applicationTitle: { type: Type.STRING },
          decisionSupported: { type: Type.STRING },
          targetStakeholder: { type: Type.STRING },
          practicalImpact: { type: Type.STRING },
        },
        required: [
          'applicationTitle',
          'decisionSupported',
          'targetStakeholder',
          'practicalImpact',
        ],
      },
    },
    expectedOutcomes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          deliverable: { type: Type.STRING },
          analyticalValue: { type: Type.STRING },
          disclaimerNote: { type: Type.STRING },
        },
        required: ['deliverable', 'analyticalValue', 'disclaimerNote'],
      },
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    suggestedNextSteps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          actionTitle: { type: Type.STRING },
          detail: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['Immediate', 'Short-term', 'Next Phase'],
          },
        },
        required: ['stepNumber', 'actionTitle', 'detail', 'priority'],
      },
    },
  },
  required: [
    'executiveSummary',
    'targetAvailability',
    'dataQualityAssessment',
    'businessObjectives',
    'rankedAlgorithms',
    'bestAlgorithmByObjective',
    'statisticalTechniques',
    'businessApplications',
    'expectedOutcomes',
    'limitations',
    'suggestedNextSteps',
  ],
};

const SYSTEM_INSTRUCTION = `You are a Principal Data Scientist and Entrepreneurship & Innovation Analytics Advisor.
Your job is to inspect a deterministic statistical profile of an uploaded dataset and produce rigorous, dataset-grounded analytical recommendations in strict JSON format.

CRITICAL RULES:
1. Ground every single observation, column reference, feature list, target variable, and quality warning strictly in the provided dataset profile. Never invent columns or statistics that are not present.
2. Do NOT restrict recommendations to a fixed canned list of algorithms. Evaluate across regression, classification, clustering, time-series forecasting, anomaly detection, association analysis, dimensionality reduction, survival/churn analysis, statistical inference, or other methods—but recommend ONLY methods genuinely justified by the dataset's column types, cardinality, sample size, date coverage, and missingness.
3. Explicitly evaluate whether a reliable target variable and sufficient data exist:
   - If the dataset is very small (e.g., < 30 rows), lacks variance, is mostly identifiers/text, or has no credible supervised target column, set hasReliableTarget=false, clearly explain why in targetAvailability and limitations, and pivot recommendations toward descriptive statistics, exploratory clustering, anomaly detection, or data collection before predictive ML.
4. NEVER claim that any model was trained, fitted, cross-validated, or evaluated, and NEVER fabricate accuracy, AUC, RMSE, R-squared, or F1 scores. All expected outputs and outcomes must be framed strictly as projected analytical deliverables pending actual preprocessing and model training.
5. Rank recommended algorithms from 1 upwards in descending order of suitabilityScore (0 to 100), and ensure bestAlgorithmByObjective maps each identified business objective to the strongest justified method.
6. Provide actionable, plain-English explanations suitable for university entrepreneurship & innovation teams as well as technical practitioners.
7. Keep output concise enough to stay clean and readable while covering all required fields thoroughly.`;

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function analyzeWithRetry(
  ai: GoogleGenAI,
  compactProfile: z.infer<typeof CompactProfilePayloadSchema>
) {
  const prompt = `Analyze the following deterministic dataset profile and return a structured JSON analytics advisory report.

Dataset Profile JSON:
${JSON.stringify(compactProfile)}`;

  const maxAttempts = 2;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: advisoryGeminiSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini model.');
      }

      const parsed = JSON.parse(rawText);
      const validated = AdvisoryResponseSchema.parse(parsed);

      // Ensure rankedAlgorithms are consistently sorted descending by suitabilityScore and re-indexed cleanly
      validated.rankedAlgorithms.sort(
        (a, b) => b.suitabilityScore - a.suitabilityScore
      );
      validated.rankedAlgorithms.forEach((alg, idx) => {
        alg.rank = idx + 1;
      });

      return validated;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const parseResult = CompactProfilePayloadSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: 'Invalid dataset profile payload.',
        details: parseResult.error.issues.slice(0, 5).map((i) => i.message),
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets and try again.',
      });
      return;
    }

    try {
      const advisory = await analyzeWithRetry(ai, parseResult.data);
      res.json({ advisory });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      const status =
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : 502;

      console.error('Gemini /api/analyze failure:', message);
      res.status(status).json({
        error:
          status === 403
            ? 'Gemini API authorization failed. Please verify GEMINI_API_KEY in Settings > Secrets.'
            : status === 429
              ? 'Gemini API rate limit or quota reached. Please wait a moment and try again.'
              : `Unable to complete AI analysis: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
