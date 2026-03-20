import * as XLSX from 'xlsx';
import type { Project } from '../types';

export function exportEffortEstimatesToExcel(project: Project) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryData = [
    ['Metric', 'Value'],
    ['Total AI Estimated Hours', project.overrideTotalHours ?? project.summary?.totalHours ?? 0],
    ['PERT Standard Deviation', project.summary?.standardDeviation ?? 0],
    ['Estimated Weeks', project.summary?.estimatedWeeks ?? 0]
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Sheet 2: Estimates (Total Project Summary)
  const rc = project.rolesAllocationConfig;
  const baseHours = project.overrideTotalHours ?? project.summary?.totalHours ?? 0;
  
  const ROLE_LABELS: Record<string, string> = {
    developer: 'Developer',
    qa: 'QA',
    designer: 'Designer',
    pm: 'Project Manager',
    ba: 'Business Analyst',
    devops: 'DevOps',
    security: 'Security',
    architect: 'Architect',
    data: 'Data Engineer',
    other: 'Other'
  };

  const HOURS_PER_DAY_MD = 8;

  const estimatesData: any[][] = [
    ['Role', 'DEV hrs', 'SIT hrs', 'UAT hrs', 'PTE hrs', 'PRD hrs', 'DR hrs', 'Total hrs', 'Delivery', 'Cost']
  ];

  if (rc && baseHours > 0) {
    const enabledRoles = Object.keys(rc).filter((k) => rc[k as keyof typeof rc].enabled);
    
    let devTotalPct = 0;
    if (rc['developer']?.enabled) {
      devTotalPct = rc['developer'].entries.reduce((s: number, e: any) => s + e.percentage, 0);
    }
    let baseDevHours = baseHours;
    if (devTotalPct > 0 && devTotalPct !== 100) {
      baseDevHours = baseHours / (devTotalPct / 100);
    }

    let grandDev = 0, grandSit = 0, grandUat = 0, grandPte = 0, grandPrd = 0, grandDr = 0;
    let projectTotalCost = 0;

    enabledRoles.forEach((k) => {
      const r = rc[k as keyof typeof rc];
      const label = ROLE_LABELS[k] ?? k;
      const roleBaseHours = k === 'developer' ? baseHours : baseDevHours;
      
      let totalPercentage = 0, totalPctSIT = 0, totalPctUAT = 0, totalPctPTE = 0, totalPctPRD = 0, totalPctDR = 0;
      
      r.entries.forEach((e: any) => {
        totalPercentage += e.percentage;
        totalPctSIT += e.pctSIT ?? 0;
        totalPctUAT += e.pctUAT ?? 0;
        totalPctPTE += e.pctPTE ?? 0;
        totalPctPRD += e.pctPRD ?? 0;
        totalPctDR += e.pctDR ?? 0;
      });
      
      let summaryDevHrs = 0, summarySitHours = 0, summaryUatHours = 0, summaryPteHours = 0, summaryPrdHours = 0, summaryDrHours = 0;

      if (k === 'developer') {
        summaryDevHrs   = totalPercentage > 0 ? baseHours / (totalPercentage / 100) : 0;
        summarySitHours = totalPercentage > 0 ? (baseHours * (totalPctSIT / 100)) / (totalPercentage / 100) : 0;
        summaryUatHours = totalPercentage > 0 ? (baseHours * (totalPctUAT / 100)) / (totalPercentage / 100) : 0;
        summaryPteHours = totalPercentage > 0 ? (baseHours * (totalPctPTE / 100)) / (totalPercentage / 100) : 0;
        summaryPrdHours = totalPercentage > 0 ? (baseHours * (totalPctPRD / 100)) / (totalPercentage / 100) : 0;
        summaryDrHours  = totalPercentage > 0 ? (baseHours * (totalPctDR / 100)) / (totalPercentage / 100) : 0;
      } else {
        summaryDevHrs   = roleBaseHours * (totalPercentage / 100);
        summarySitHours = roleBaseHours * (totalPctSIT / 100);
        summaryUatHours = roleBaseHours * (totalPctUAT / 100);
        summaryPteHours = roleBaseHours * (totalPctPTE / 100);
        summaryPrdHours = roleBaseHours * (totalPctPRD / 100);
        summaryDrHours  = roleBaseHours * (totalPctDR / 100);
      }
      
      const roleGrandHours = summaryDevHrs + summarySitHours + summaryUatHours + summaryPteHours + summaryPrdHours + summaryDrHours;
      const summaryDeliveryHours = roleGrandHours;
      
      let totalCost = 0;
      r.entries.forEach((e: any) => {
        totalCost += (e.rateCAD || 0) * (e.count || 1) * roleGrandHours;
      });
      
      grandDev += summaryDevHrs;
      grandSit += summarySitHours;
      grandUat += summaryUatHours;
      grandPte += summaryPteHours;
      grandPrd += summaryPrdHours;
      grandDr += summaryDrHours;
      projectTotalCost += totalCost;
      
      const deliveryDays = summaryDeliveryHours / HOURS_PER_DAY_MD;
      const deliveryStr = deliveryDays < 1 ? `${summaryDeliveryHours.toFixed(1)}h` : `${Math.ceil(deliveryDays)}d`;
      const costStr = totalCost > 0 ? `$${Math.round(totalCost).toLocaleString()} CAD` : '—';
      
      estimatesData.push([
        label,
        Math.ceil(summaryDevHrs) + 'h',
        Math.ceil(summarySitHours) + 'h',
        Math.ceil(summaryUatHours) + 'h',
        Math.ceil(summaryPteHours) + 'h',
        Math.ceil(summaryPrdHours) + 'h',
        Math.ceil(summaryDrHours) + 'h',
        Math.ceil(roleGrandHours) + 'h',
        deliveryStr,
        costStr
      ]);
    });

    const grandTotalHours = grandDev + grandSit + grandUat + grandPte + grandPrd + grandDr;
    const projDelDays = grandTotalHours / HOURS_PER_DAY_MD;
    const projDelStr = projDelDays < 1 ? `${grandTotalHours.toFixed(1)}h` : `${Math.ceil(projDelDays)}d`;
    const projCostStr = projectTotalCost > 0 ? `$${Math.round(projectTotalCost).toLocaleString()} CAD` : '—';

    estimatesData.push([
      'Grand Total',
      Math.ceil(grandDev) + 'h',
      Math.ceil(grandSit) + 'h',
      Math.ceil(grandUat) + 'h',
      Math.ceil(grandPte) + 'h',
      Math.ceil(grandPrd) + 'h',
      Math.ceil(grandDr) + 'h',
      Math.ceil(grandTotalHours) + 'h',
      projDelStr,
      projCostStr
    ]);
  }

  const wsEstimates = XLSX.utils.aoa_to_sheet(estimatesData);
  XLSX.utils.book_append_sheet(wb, wsEstimates, 'Estimates');

  // Sheet 3: Allocations
  const allocationsData: any[][] = [
    ['Role', 'Name', 'Seniority', 'Count', 'Velocity', 'Rate (CAD)', '% DEV', '% SIT', '% UAT', '% PTE', '% PRD', '% DR']
  ];

  if (rc) {
    const enabledRoles = Object.keys(rc).filter((k) => rc[k as keyof typeof rc].enabled);
    enabledRoles.forEach((k) => {
      const r = rc[k as keyof typeof rc];
      const label = ROLE_LABELS[k] ?? k;
      r.entries.forEach((e: any) => {
        allocationsData.push([
          label,
          e.name || '',
          e.seniority,
          e.count,
          e.velocity,
          e.rateCAD,
          e.percentage,
          e.pctSIT ?? 0,
          e.pctUAT ?? 0,
          e.pctPTE ?? 0,
          e.pctPRD ?? 0,
          e.pctDR ?? 0
        ]);
      });
    });
  }

  const wsAllocations = XLSX.utils.aoa_to_sheet(allocationsData);
  XLSX.utils.book_append_sheet(wb, wsAllocations, 'Allocations');

  XLSX.writeFile(wb, `${project.name || 'Project'} - Effort Estimates.xlsx`);
}

export function exportDeliverablesToExcel(project: Project) {
  const wb = XLSX.utils.book_new();

  const data: any[][] = [
    ['Deliverable Name', 'Deliverable Description', 'Deliverable Complexity', 'Deliverable Category', 'Task Name', 'Task Description', 'Task Complexity', 'Optimistic Hrs', 'Likely Hrs', 'Pessimistic Hrs', 'Expected Hrs', 'Variance']
  ];

  project.deliverables.forEach(d => {
    const tasks = project.tasks.filter(t => t.deliverableId === d.id);
    if (tasks.length === 0) {
      data.push([
        d.name,
        d.description,
        d.complexity,
        d.category,
        '', '', '', '', '', '', '', ''
      ]);
    } else {
      tasks.forEach(t => {
        data.push([
          d.name,
          d.description,
          d.complexity,
          d.category,
          t.name,
          t.description,
          t.complexity,
          t.optimistic,
          t.likely,
          t.pessimistic,
          t.expectedHours?.toFixed(1) || '',
          t.variance?.toFixed(2) || ''
        ]);
      });
    }
  });

  const ws = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Deliverables');

  XLSX.writeFile(wb, `${project.name || 'Project'} - Deliverable Breakdown.xlsx`);
}
