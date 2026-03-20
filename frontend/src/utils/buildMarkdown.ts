import type { Project } from '../types';

function fmt(iso: string): string {
  return new Date(iso).toLocaleString();
}

function cell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/**
 * Generates the full project markdown document from current project state.
 * All 7 sections are always present — empty ones show a placeholder.
 */
export function buildMarkdownDoc(p: Project): string {
  const sec: string[] = [];

  // ── Header ────────────────────────────────────────────────────────────────
  sec.push(
    `# ${p.name}`,
    '',
    `- **createdAt:** ${fmt(p.createdAt)}`,
    `- **updatedAt:** ${fmt(p.updatedAt)}`,
    '',
  );

  if (p.description) sec.push(p.description, '');

  // ── 1. Requirements ───────────────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 1. Requirements', '');
  if (p.requirements) {
    sec.push(p.requirements, '');
  } else {
    sec.push('_No requirements captured yet. Start a conversation in the Chat tab._', '');
  }

  // ── 2. Deliverables ───────────────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 2. Deliverables', '');
  if (p.deliverables.length) {
    sec.push('| # | Name | Description | Complexity | Category |');
    sec.push('|---|------|-------------|------------|----------|');
    p.deliverables.forEach((d, i) => {
      sec.push(`| ${i + 1} | ${cell(d.name)} | ${cell(d.description)} | ${d.complexity} | ${cell(d.category)} |`);
    });
    sec.push('');
  } else {
    sec.push('_Deliverables will appear here after the AI generates them._', '');
  }

  // ── 3. Tasks Per Deliverable ──────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 3. Tasks Per Deliverable', '');
  if (p.tasks.length) {
    // Group tasks by deliverable
    const byDeliverable = new Map<string, typeof p.tasks>();
    p.tasks.forEach((t) => {
      const list = byDeliverable.get(t.deliverableId) ?? [];
      list.push(t);
      byDeliverable.set(t.deliverableId, list);
    });
    byDeliverable.forEach((tasks, deliverableId) => {
      const deliverable = p.deliverables.find((d) => d.id === deliverableId);
      const groupTitle = deliverable ? deliverable.name : deliverableId;
      sec.push(`### ${groupTitle}`, '');
      sec.push('| # | Task | Description | Complexity | O | M | P | Exp. Hrs | Var |');
      sec.push('|---|------|-------------|------------|---|---|---|----------|-----|');
      tasks.forEach((t, i) => {
        sec.push(`| ${i + 1} | ${cell(t.name)} | ${cell(t.description)} | ${t.complexity} | ${t.optimistic} | ${t.likely} | ${t.pessimistic} | ${t.expectedHours?.toFixed(1)} | ${t.variance?.toFixed(2)} |`);
      });
      sec.push('');
    });
  } else {
    sec.push('_Tasks will appear here after the AI generates them._', '');
  }

  // ── 4. Estimates ──────────────────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 4. Estimates', '');
  if (p.estimates.length) {
    sec.push('| Deliverable | Expected (Dev) Hrs | Total Hrs (w/ PERT) | Variance |');
    sec.push('|-------------|--------------------|---------------------|----------|');
    p.estimates.forEach((e) => {
      sec.push(`| ${cell(e.deliverableName)} | ${e.devHours} | ${Math.ceil(e.devHours + 2 * Math.sqrt(e.variance || 0))} | ${e.variance?.toFixed(2)} |`);
    });
    if (p.summary) {
      const s = p.summary;
      const displayHours = p.overrideTotalHours ?? s.totalHours;
      sec.push('');
      sec.push(`**Total AI Estimated Hours:** **${Math.ceil(displayHours)} hrs**${p.overrideTotalHours !== undefined ? ' _(manually adjusted)_' : ''} (~${s.estimatedWeeks} weeks)`);
      if (s.standardDeviation > 0) {
        sec.push(`**PERT Standard Deviation:** ±${s.standardDeviation.toFixed(1)} hrs`);
      }
    }
    sec.push('');
  } else {
    sec.push('_Estimates will appear here after the AI generates them._', '');
  }

  // ── 4a. Role Allocations ────────────────────────────────────────────────
  const rc = p.rolesAllocationConfig;
  const baseHours = p.overrideTotalHours ?? p.summary?.totalHours ?? 0;
  if (rc && baseHours > 0) {
    const ROLE_LABELS: Record<string, string> = {
      developer: 'Developer', qa: 'QA', bsa: 'BSA', pm: 'PM', cloudEng: 'Cloud Eng', dataEng: 'Data Eng',
    };
    const enabledRoles = (Object.keys(ROLE_LABELS) as (keyof typeof rc)[]).filter((k) => rc[k]?.enabled);
    if (enabledRoles.length) {
      sec.push('### Role Allocations', '');
      const HOURS_PER_DAY_MD = 8;

      // Calculate Developer's DEV hours to use as base for other roles
      let baseDevHours = baseHours;
      if (rc['developer']?.enabled) {
        const devTotalPct = rc['developer'].entries.reduce((s, e) => s + e.percentage, 0);
        if (devTotalPct > 0) {
          baseDevHours = baseHours / (devTotalPct / 100);
        }
      }

      // Add Total Project Summary Table
      sec.push('| Role | DEV hrs | SIT hrs | UAT hrs | PTE hrs | PRD hrs | DR hrs | Total hrs | Delivery | Cost |');
      sec.push('|------|---------|---------|---------|---------|---------|--------|-----------|----------|------|');
      
      let grandDev = 0, grandSit = 0, grandUat = 0, grandPte = 0, grandPrd = 0, grandDr = 0;
      let projectTotalCost = 0;
      
      enabledRoles.forEach((k) => {
        const r = rc[k];
        const label = ROLE_LABELS[k as string] ?? k;
        const roleBaseHours = k === 'developer' ? baseHours : baseDevHours;
        
        let rawTotalDevHrs = 0, rawTotalSitHours = 0, rawTotalUatHours = 0, rawTotalPteHours = 0, rawTotalPrdHours = 0, rawTotalDrHours = 0;
        let totalPercentage = 0, totalPctSIT = 0, totalPctUAT = 0, totalPctPTE = 0, totalPctPRD = 0, totalPctDR = 0;
        
        r.entries.forEach((e) => {
          const hours = Math.round(roleBaseHours * e.percentage / 100);
          const sitHours = k === 'developer' ? Math.round(hours * (e.pctSIT ?? 0) / 100) : Math.round(roleBaseHours * (e.pctSIT ?? 0) / 100);
          const uatHours = k === 'developer' ? Math.round(hours * (e.pctUAT ?? 0) / 100) : Math.round(roleBaseHours * (e.pctUAT ?? 0) / 100);
          const pteHours = k === 'developer' ? Math.round(hours * (e.pctPTE ?? 0) / 100) : Math.round(roleBaseHours * (e.pctPTE ?? 0) / 100);
          const prdHours = k === 'developer' ? Math.round(hours * (e.pctPRD ?? 0) / 100) : Math.round(roleBaseHours * (e.pctPRD ?? 0) / 100);
          const drHours  = k === 'developer' ? Math.round(hours * (e.pctDR ?? 0) / 100) : Math.round(roleBaseHours * (e.pctDR ?? 0) / 100);
          
          rawTotalDevHrs += hours;
          rawTotalSitHours += sitHours;
          rawTotalUatHours += uatHours;
          rawTotalPteHours += pteHours;
          rawTotalPrdHours += prdHours;
          rawTotalDrHours += drHours;
          
          totalPercentage += e.percentage;
          totalPctSIT += e.pctSIT ?? 0;
          totalPctUAT += e.pctUAT ?? 0;
          totalPctPTE += e.pctPTE ?? 0;
          totalPctPRD += e.pctPRD ?? 0;
          totalPctDR += e.pctDR ?? 0;
        });
        
        let summaryDevHrs = 0, summarySitHours = 0, summaryUatHours = 0, summaryPteHours = 0, summaryPrdHours = 0, summaryDrHours = 0, summaryDeliveryHours = 0;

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
        summaryDeliveryHours = roleGrandHours;
        
        let totalCost = 0;
        r.entries.forEach((e) => {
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
        
        sec.push(`| **${label}** | ${Math.ceil(summaryDevHrs)}h | ${Math.ceil(summarySitHours)}h | ${Math.ceil(summaryUatHours)}h | ${Math.ceil(summaryPteHours)}h | ${Math.ceil(summaryPrdHours)}h | ${Math.ceil(summaryDrHours)}h | **${Math.ceil(roleGrandHours)}h** | ${deliveryStr} | ${costStr} |`);
      });
      
      const grandTotalHours = grandDev + grandSit + grandUat + grandPte + grandPrd + grandDr;
      const projDelDays = grandTotalHours / HOURS_PER_DAY_MD;
      const projDelStr = projDelDays < 1 ? `${grandTotalHours.toFixed(1)}h` : `${Math.ceil(projDelDays)}d`;
      const projCostStr = projectTotalCost > 0 ? `$${Math.round(projectTotalCost).toLocaleString()} CAD` : '—';
      
      sec.push(`| **Grand Total** | **${Math.ceil(grandDev)}h** | **${Math.ceil(grandSit)}h** | **${Math.ceil(grandUat)}h** | **${Math.ceil(grandPte)}h** | **${Math.ceil(grandPrd)}h** | **${Math.ceil(grandDr)}h** | **${Math.ceil(grandTotalHours)}h** | **${projDelStr}** | **${projCostStr}** |`);
      sec.push('');
    }
  } else if (rc) {
    const ROLE_LABELS: Record<string, string> = {
      developer: 'Developer', qa: 'QA', bsa: 'BSA', pm: 'PM', cloudEng: 'Cloud Eng', dataEng: 'Data Eng',
    };
    const enabledRoles = (Object.keys(ROLE_LABELS) as (keyof typeof rc)[]).filter((k) => rc[k]?.enabled);
    if (enabledRoles.length) {
      sec.push('### Role Allocations', '');
      sec.push('| Role | Tiers |');
      sec.push('|------|-------|');
      enabledRoles.forEach((k) => {
        const r = rc[k];
        const tiers = r.entries
          .map((e) => `${e.count}\u00d7 ${e.seniority}${k !== 'developer' ? ` (${e.percentage}%)` : ''}${e.velocity !== 1.0 ? ` v${e.velocity}` : ''}${e.rateCAD > 0 ? ` @$${e.rateCAD}/h` : ''}`)
          .join(', ');
        sec.push(`| ${ROLE_LABELS[k as string] ?? k} | ${tiers} |`);
      });
      sec.push('');
    }
  }

  // ── 4b. Environments ──────────────────────────────────────────────────────
  const ec = p.environmentsConfig;
  if (ec) {
    const ENV_LABELS: Record<string, string> = { dev: 'DEV', sit: 'SIT', uat: 'UAT', pte: 'PTE', prd: 'PRD', dr: 'DR' };
    const activeEnvs = (Object.keys(ENV_LABELS) as (keyof typeof ec)[]).filter((k) => (ec[k] ?? 0) > 0);
    if (activeEnvs.length) {
      sec.push('### Environments', '');
      sec.push('| ' + activeEnvs.map((k) => ENV_LABELS[k as string]).join(' | ') + ' |');
      sec.push('| ' + activeEnvs.map(() => '---').join(' | ') + ' |');
      sec.push('| ' + activeEnvs.map((k) => ec[k]).join(' | ') + ' |');
      sec.push('');
    }
  }

  // ── 5. Assumptions ────────────────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 5. Assumptions', '');
  if (p.assumptions) {
    sec.push(p.assumptions, '');
  } else {
    sec.push('_No assumptions captured yet._', '');
  }

  // ── 6. Logs ───────────────────────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 6. Logs', '');
  if (p.messages.length) {
    p.messages.forEach((m) => {
      const label = m.role === 'user' ? '🧑 **User**' : '🤖 **Assistant**';
      sec.push(`### ${label}`, `> ${fmt(m.timestamp)}`, '', m.content, '');
    });
  } else {
    sec.push('_No conversation yet._', '');
  }

  // ── 7. High Level Architecture ────────────────────────────────────────────
  sec.push('---', '');
  sec.push('## 7. High Level Architecture', '');
  if (p.architecture) {
    sec.push('```mermaid', p.architecture, '```', '');
  } else {
    sec.push('_Architecture diagram will appear here after the AI generates one._', '');
  }

  return sec.join('\n');
}

/** Returns the initial markdown skeleton for a brand-new project. */
export function buildInitialMarkdownDoc(name: string, createdAt: string): string {
  const ts = new Date(createdAt).toLocaleString();
  return [
    `# ${name}`,
    '',
    `- **createdAt:** ${ts}`,
    `- **updatedAt:** ${ts}`,
    '',
    '---',
    '',
    '## 1. Requirements',
    '',
    '_No requirements captured yet. Start a conversation in the Chat tab._',
    '',
    '---',
    '',
    '## 2. Deliverables',
    '',
    '_Deliverables will appear here after the AI generates them._',
    '',
    '---',
    '',
    '## 3. Tasks Per Deliverable',
    '',
    '_Tasks will appear here after the AI generates them._',
    '',
    '---',
    '',
    '## 4. Estimates',
    '',
    '_Estimates will appear here after the AI generates them._',
    '',
    '---',
    '',
    '## 5. Assumptions',
    '',
    '_No assumptions captured yet._',
    '',
    '---',
    '',
    '## 6. Logs',
    '',
    '_No conversation yet._',
    '',
    '---',
    '',
    '## 7. High Level Architecture',
    '',
    '_Architecture diagram will appear here after the AI generates one._',
    '',
  ].join('\n');
}
