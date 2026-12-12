import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AdvisoryResponse, DatasetProfile } from '../types/analytics';

interface LastTableDoc extends jsPDF {
  lastAutoTable?: { finalY: number };
}

export function exportAnalyticsPdfReport(
  profile: DatasetProfile,
  advisory: AdvisoryResponse | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' }) as LastTableDoc;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(44);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addParagraph = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentWidth);
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    }
    y += 4;
  };

  // Cover / Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('AI-Powered Data Analytics Advisor', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  const subtitle = `Dataset: ${profile.fileName}${profile.sheetName ? ` (${profile.sheetName})` : ''}  |  Generated: ${new Date().toLocaleString()}`;
  doc.text(subtitle, margin, 56);
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Methodological Note: Dataset statistics are computed deterministically. AI recommendations provide analytical guidance only; no models were trained or evaluated.',
    margin,
    73
  );

  y = 112;

  // 1. Dataset Overview
  addSectionHeading('1. Dataset Overview & Data Quality');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      [
        'Total Rows',
        profile.rowCount.toLocaleString(),
        'Total Columns',
        profile.columnCount.toLocaleString(),
      ],
      [
        'Data Completeness',
        `${profile.completenessPct.toFixed(2)}%`,
        'Missing Cells',
        `${profile.totalMissingCells.toLocaleString()} / ${profile.totalCells.toLocaleString()}`,
      ],
      [
        'Duplicate Rows',
        `${profile.duplicateRowCount.toLocaleString()} (${profile.duplicateRowPct}%)`,
        'File Format',
        profile.fileType.toUpperCase(),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [51, 65, 85] },
  });
  y = (doc.lastAutoTable?.finalY ?? y) + 16;

  if (profile.profilingWarnings.length > 0) {
    addParagraph(`Automated Profiling Warnings: ${profile.profilingWarnings.join(' ')}`);
  }

  // 2. Column Analysis Table
  addSectionHeading('2. Column Statistical Summary');
  const colRows = profile.columns.map((c) => {
    let summary = '-';
    if (c.numericStats) {
      summary = `Min ${c.numericStats.min} | Med ${c.numericStats.median} | Mean ${c.numericStats.mean.toFixed(2)} | Max ${c.numericStats.max} | SD ${c.numericStats.stdDev.toFixed(2)} | Outliers ${c.numericStats.outlierCount}`;
    } else if (c.categoricalStats && c.categoricalStats.topValues.length > 0) {
      summary = `Top: ${c.categoricalStats.topValues
        .slice(0, 3)
        .map((t) => `${t.value} (${t.percentage}%)`)
        .join(', ')}`;
    } else if (c.dateStats) {
      summary = `${c.dateStats.minDate} to ${c.dateStats.maxDate} (${c.dateStats.spanDays}d)`;
    }
    return [
      c.name,
      c.inferredType,
      `${c.missingCount} (${c.missingPct}%)`,
      c.uniqueCount.toLocaleString(),
      summary,
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Column', 'Type', 'Missing', 'Unique', 'Computed Statistics']],
    body: colRows,
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 95 },
      1: { cellWidth: 62 },
      2: { cellWidth: 68 },
      3: { cellWidth: 46 },
    },
  });
  y = (doc.lastAutoTable?.finalY ?? y) + 16;

  if (advisory) {
    // 3. Executive Summary & Target Availability
    addSectionHeading('3. Executive Analytical Assessment');
    addParagraph(advisory.executiveSummary);
    addParagraph(
      `Target Availability (${advisory.targetAvailability.hasReliableTarget ? 'Reliable Target Identified' : 'No Reliable Target / Insufficient Supervised Signal'}): ${advisory.targetAvailability.assessment}`
    );
    addParagraph(`Recommended Paradigm: ${advisory.targetAvailability.recommendedApproach}`);

    // 4. Data Quality Interpretation
    addSectionHeading(`4. Data Quality Assessment (${advisory.dataQualityAssessment.overallRating})`);
    addParagraph(advisory.dataQualityAssessment.summary);
    if (advisory.dataQualityAssessment.keyIssues.length > 0) {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Severity', 'Issue', 'Affected Columns', 'Recommendation']],
        body: advisory.dataQualityAssessment.keyIssues.map((k) => [
          k.severity.toUpperCase(),
          k.issue,
          k.affectedColumns.join(', ') || 'Dataset-wide',
          k.recommendation,
        ]),
        theme: 'grid',
        headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
      });
      y = (doc.lastAutoTable?.finalY ?? y) + 16;
    }

    // 5. Business Objectives
    addSectionHeading('5. Identified Business Objectives');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Objective', 'Task', 'Target', 'Input Features', 'Feasibility']],
      body: advisory.businessObjectives.map((obj) => [
        `${obj.objectiveTitle}: ${obj.description}`,
        obj.analyticalTask,
        obj.targetVariable ?? 'None (Unsupervised)',
        obj.inputFeatures.join(', ') || '-',
        obj.feasibilityNote,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 16;

    // 6. Ranked Algorithm Recommendations
    addSectionHeading('6. Ranked Algorithm Recommendations');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Rank', 'Algorithm', 'Category', 'Score', 'Rationale & Preprocessing']],
      body: advisory.rankedAlgorithms.map((alg) => [
        `#${alg.rank}`,
        alg.algorithmName,
        alg.category,
        `${alg.suitabilityScore}/100`,
        `${alg.whyItFits}\nPreprocessing: ${alg.preprocessingRequirements.join('; ')}\nExpected Output: ${alg.expectedOutputs}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 95 },
        2: { cellWidth: 75 },
        3: { cellWidth: 46 },
      },
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 16;

    // 7. Best Algorithm by Objective
    addSectionHeading('7. Best Algorithm by Objective');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Objective', 'Best Method', 'Score', 'Readiness', 'Justification']],
      body: advisory.bestAlgorithmByObjective.map((b) => [
        b.objectiveTitle,
        `${b.bestAlgorithm} (${b.category})`,
        `${b.suitabilityScore}/100`,
        b.readinessLevel,
        b.justification,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 16;

    // 8. Statistical Techniques
    addSectionHeading('8. Recommended Statistical Techniques');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Technique', 'Purpose', 'Applicable Columns', 'Interpretation Guide']],
      body: advisory.statisticalTechniques.map((s) => [
        `${s.techniqueName} (${s.category})`,
        s.purpose,
        s.applicableColumns.join(', ') || '-',
        s.interpretationGuide,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 16;

    // 9. Business Applications & Expected Outcomes
    addSectionHeading('9. Practical Business Applications & Expected Outcomes');
    advisory.businessApplications.forEach((app, i) => {
      addParagraph(
        `${i + 1}. ${app.applicationTitle} (${app.targetStakeholder}): Supports "${app.decisionSupported}". Impact: ${app.practicalImpact}`
      );
    });
    advisory.expectedOutcomes.forEach((out) => {
      addParagraph(`• ${out.deliverable}: ${out.analyticalValue} (${out.disclaimerNote})`);
    });

    // 10. Limitations & Next Steps
    addSectionHeading('10. Limitations & Suggested Next Steps');
    advisory.limitations.forEach((lim) => addParagraph(`• ${lim}`));
    y += 4;
    advisory.suggestedNextSteps.forEach((step) => {
      addParagraph(
        `Step ${step.stepNumber} [${step.priority}] ${step.actionTitle}: ${step.detail}`
      );
    });
  }

  const safeBaseName = profile.fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeBaseName}_analytics_advisory_report.pdf`);
}
