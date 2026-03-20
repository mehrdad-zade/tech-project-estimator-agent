import { BarChart3, Users, Truck, ChevronDown, ChevronRight, FileText, Pencil, Check, X, Plus, Trash2, Info, DollarSign, RotateCcw } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
} from '../common/ui';
import { useProjectStore } from '../../store/projectStore';
import type { EffortEstimate, Seniority, RoleEntry, RolesAllocationConfig } from '../../types';

function ComplexityBadge({ complexity }: { complexity: EffortEstimate['complexity'] }) {
  const map = { small: 'small', medium: 'medium', large: 'large' } as const;
  return <Badge label={complexity} variant={map[complexity]} />;
}

// ─── Velocity info popover ────────────────────────────────────────────────────

function VelocityInfo() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="flex items-center justify-center text-gray-500 hover:text-brand-400 transition-colors p-1 -m-1"
        title="What is velocity?"
      >
        <Info size={14} />
      </button>
      {open && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-gray-800 border border-gray-600 rounded-lg shadow-xl p-3 z-50">
          <p className="text-xs text-gray-300 leading-relaxed">
            <span className="font-semibold text-brand-300">Velocity:</span> number of units (time) that the employee can deliver per hour.
          </p>
          {/* Arrow */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-gray-600" />
        </div>
      )}
    </div>
  );
}

// ─── Generic formula info popover ───────────────────────────────────────────

function FormulaInfo({ formula, position = 'top' }: { formula: string; position?: 'top' | 'bottom' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="flex items-center justify-center text-gray-500 hover:text-brand-400 transition-colors p-1 -m-1 ml-0.5"
        title="How is this calculated?"
      >
        <Info size={14} />
      </button>
      {open && (
        <div className={`absolute ${position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'} left-1/2 -translate-x-1/2 w-64 bg-gray-800 border border-gray-600 rounded-lg shadow-xl p-3 z-50`}>
          <p className="text-xs text-gray-300 leading-relaxed font-mono whitespace-pre-wrap">{formula}</p>
          <div className={`absolute ${position === 'top' ? 'top-full border-t-gray-600 border-l-transparent border-r-transparent border-t-4 border-l-4 border-r-4' : 'bottom-full border-b-gray-600 border-l-transparent border-r-transparent border-b-4 border-l-4 border-r-4'} left-1/2 -translate-x-1/2 w-0 h-0`} />
        </div>
      )}
    </div>
  );
}

// ─── Role Allocation Configuration ───────────────────────────────────────────

const ROLE_META: { key: keyof RolesAllocationConfig; label: string; color: string }[] = [
  { key: 'developer', label: 'Developer',  color: 'text-indigo-300' },
  { key: 'qa',        label: 'QA',         color: 'text-green-300'  },
  { key: 'bsa',       label: 'BSA',        color: 'text-yellow-300' },
  { key: 'pm',        label: 'PM',         color: 'text-purple-300' },
  { key: 'cloudEng',  label: 'Cloud Eng',  color: 'text-sky-300'    },
  { key: 'dataEng',   label: 'Data Eng',   color: 'text-orange-300' },
];

const SENIORITY_OPTIONS: { value: Seniority; label: string }[] = [
  { value: 'junior', label: 'Junior' },
  { value: 'senior', label: 'Senior' },
  { value: 'lead',   label: 'Lead'   },
];

function RolesConfig() {
  const { project, updateRoleAllocation, addRoleEntry, removeRoleEntry, updateRoleEntry } = useProjectStore();
  const rc = project.rolesAllocationConfig;
  const baseHours = project.overrideTotalHours ?? project.summary?.totalHours ?? 0;

  if (!rc) return null;

  let baseDevHours = baseHours;
  if (rc['developer']?.enabled) {
    const devTotalPct = rc['developer'].entries.reduce((s, e) => s + e.percentage, 0);
    if (devTotalPct > 0) {
      baseDevHours = baseHours / (devTotalPct / 100);
    }
  }

  return (
    <Card className="border-brand-800/40 bg-brand-900/10">
      <h3 className="text-sm font-semibold text-gray-200 mb-4 flex items-center gap-2">
        <Users size={16} className="text-brand-400" />
        Role Allocations
      </h3>

      <div className="flex flex-col gap-4">
        {ROLE_META.map(({ key, label, color }) => {
          const role = rc[key];
          const roleBaseHours = key === 'developer' ? baseHours : baseDevHours;
          
          const totalPct = role.entries.reduce((s, e) => s + e.percentage, 0);
          const totalPctSIT = role.entries.reduce((s, e) => s + (e.pctSIT ?? 0), 0);
          const totalPctUAT = role.entries.reduce((s, e) => s + (e.pctUAT ?? 0), 0);
          const totalPctPTE = role.entries.reduce((s, e) => s + (e.pctPTE ?? 0), 0);
          const totalPctPRD = role.entries.reduce((s, e) => s + (e.pctPRD ?? 0), 0);
          const totalPctDR  = role.entries.reduce((s, e) => s + (e.pctDR ?? 0), 0);

          let summaryDevHrs = 0, summarySitHours = 0, summaryUatHours = 0, summaryPteHours = 0, summaryPrdHours = 0, summaryDrHours = 0;

          if (key === 'developer') {
            summaryDevHrs   = totalPct > 0 ? baseHours / (totalPct / 100) : 0;
            summarySitHours = totalPct > 0 ? (baseHours * (totalPctSIT / 100)) / (totalPct / 100) : 0;
            summaryUatHours = totalPct > 0 ? (baseHours * (totalPctUAT / 100)) / (totalPct / 100) : 0;
            summaryPteHours = totalPct > 0 ? (baseHours * (totalPctPTE / 100)) / (totalPct / 100) : 0;
            summaryPrdHours = totalPct > 0 ? (baseHours * (totalPctPRD / 100)) / (totalPct / 100) : 0;
            summaryDrHours  = totalPct > 0 ? (baseHours * (totalPctDR / 100)) / (totalPct / 100) : 0;
          } else {
            summaryDevHrs   = roleBaseHours * (totalPct / 100);
            summarySitHours = roleBaseHours * (totalPctSIT / 100);
            summaryUatHours = roleBaseHours * (totalPctUAT / 100);
            summaryPteHours = roleBaseHours * (totalPctPTE / 100);
            summaryPrdHours = roleBaseHours * (totalPctPRD / 100);
            summaryDrHours  = roleBaseHours * (totalPctDR / 100);
          }

          const roleGrandHours = summaryDevHrs + summarySitHours + summaryUatHours + summaryPteHours + summaryPrdHours + summaryDrHours;

          const approxHours = role.enabled && key !== 'developer'
            ? Math.round(roleBaseHours * totalPct / 100)
            : null;

          return (
            <div key={key} className={`rounded-xl border transition-colors ${role.enabled ? 'border-gray-700 bg-gray-800/30' : 'border-gray-800 bg-gray-900/20 opacity-60'}`}>
              {/* ── Role header row ── */}
              <div className="flex items-center gap-2 px-3 py-2">
                {/* Enable toggle */}
                <input
                  type="checkbox"
                  checked={role.enabled}
                  disabled={key === 'developer'}
                  onChange={(e) => updateRoleAllocation(key, { enabled: e.target.checked })}
                  className="w-3.5 h-3.5 flex-shrink-0 accent-indigo-500 cursor-pointer"
                  title={key === 'developer' ? 'Developer is always enabled' : undefined}
                />

                {/* Add entry button — left of role name */}
                {role.enabled && (
                  <button
                    onClick={() => addRoleEntry(key)}
                    title="Add another seniority tier"
                    className="flex items-center justify-center w-5 h-5 flex-shrink-0 text-brand-400 hover:text-brand-300 bg-brand-900/40 hover:bg-brand-900/70 border border-brand-800/60 rounded transition-colors"
                  >
                    <Plus size={10} />
                  </button>
                )}

                {/* Role name */}
                <span className={`text-xs font-bold flex-shrink-0 ${color}`}>{label}</span>

                {/* Spacer */}
                <div className="flex-1" />

                {/* Total % + approx hours summary (read-only) */}
                {key !== 'developer' && (
                  <span className="text-xs text-gray-500 flex items-center gap-0.5">
                    {totalPct}%{approxHours !== null ? ` · ~${approxHours}h` : ''}
                    {approxHours !== null && (
                      <FormulaInfo
                        formula={`≈ Dev Hrs × ${totalPct}% ÷ 100\n= ${approxHours}h`}
                        position="top"
                      />
                    )}
                  </span>
                )}
              </div>

              {/* ── Entry rows ── */}
              {role.enabled && role.entries.length > 0 && (
                <div className="px-3 pb-3">
                  {/* Column headers */}
                  <div className="grid grid-cols-[4.5rem_9rem_3rem_3rem_3rem_3rem_3rem_3rem_4rem_6rem_1.5rem] gap-x-1.5 mb-1 px-0.5">
                    <span className="text-xs text-gray-600">Seniority</span>
                    <span className="text-xs text-gray-600">Name</span>
                    <span className="text-xs text-gray-600 text-center">%DEV</span>
                    <span className="text-xs text-gray-600 text-center">%SIT</span>
                    <span className="text-xs text-gray-600 text-center">%UAT</span>
                    <span className="text-xs text-gray-600 text-center">%PTE</span>
                    <span className="text-xs text-gray-600 text-center">%PRD</span>
                    <span className="text-xs text-gray-600 text-center">%DR</span>
                    <span className="text-xs text-gray-600 text-center flex items-center justify-center gap-0.5">Velocity <VelocityInfo /></span>
                    <span className="text-xs text-gray-600 text-right">Rate (CAD/h)</span>
                    <span />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {role.entries.map((entry: RoleEntry) => (
                      <div key={entry.id} className="grid grid-cols-[4.5rem_9rem_3rem_3rem_3rem_3rem_3rem_3rem_4rem_6rem_1.5rem] gap-x-1.5 items-center">
                        {/* Seniority — compact */}
                        <select
                          value={entry.seniority}
                          onChange={(e) => updateRoleEntry(key, entry.id, { seniority: e.target.value as Seniority })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 focus:outline-none focus:ring-1 focus:ring-brand-500"
                        >
                          {SENIORITY_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>

                        {/* Name */}
                        <input
                          type="text"
                          value={entry.name ?? ''}
                          maxLength={20}
                          placeholder="Name (optional)"
                          onChange={(e) => updateRoleEntry(key, entry.id, { name: e.target.value })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % dev — per entry */}
                        <input
                          type="number"
                          value={entry.percentage}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { percentage: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % SIT */}
                        <input
                          type="number"
                          value={entry.pctSIT ?? 10}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { pctSIT: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % UAT */}
                        <input
                          type="number"
                          value={entry.pctUAT ?? 10}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { pctUAT: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % PTE */}
                        <input
                          type="number"
                          value={entry.pctPTE ?? 10}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { pctPTE: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % PRD */}
                        <input
                          type="number"
                          value={entry.pctPRD ?? 10}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { pctPRD: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* % DR */}
                        <input
                          type="number"
                          value={entry.pctDR ?? 0}
                          min={0}
                          max={200}
                          onChange={(e) => updateRoleEntry(key, entry.id, { pctDR: Math.max(0, parseInt(e.target.value) || 0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* Velocity */}
                        <input
                          type="number"
                          value={entry.velocity}
                          min={0.1}
                          max={5}
                          step={0.1}
                          onChange={(e) => updateRoleEntry(key, entry.id, { velocity: Math.max(0.1, parseFloat(e.target.value) || 1.0) })}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-1 py-1 text-xs text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />

                        {/* Rate CAD */}
                        <div className="relative">
                          <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-xs text-gray-500 pointer-events-none">$</span>
                          <input
                            type="number"
                            value={entry.rateCAD}
                            min={0}
                            step={5}
                            onChange={(e) => updateRoleEntry(key, entry.id, { rateCAD: Math.max(0, parseFloat(e.target.value) || 0) })}
                            className="w-full bg-gray-700 border border-gray-600 rounded pl-4 pr-1 py-1 text-xs text-gray-200 text-right focus:outline-none focus:ring-1 focus:ring-brand-500"
                          />
                        </div>

                        {/* Remove */}
                        <button
                          onClick={() => removeRoleEntry(key, entry.id)}
                          disabled={role.entries.length <= 1}
                          title="Remove this tier"
                          className="flex items-center justify-center text-gray-600 hover:text-red-400 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Cost summary for this role */}
                  {role.entries.some((e: RoleEntry) => e.rateCAD > 0) && (
                    <div className="mt-2 pt-2 border-t border-gray-700/50 flex flex-wrap gap-3">
                      {role.entries.filter((e: RoleEntry) => e.rateCAD > 0).map((e: RoleEntry) => {
                        const cost = Math.round(e.rateCAD * e.count * roleGrandHours);
                        return (
                          <span key={e.id} className="text-xs text-gray-500">
                            {e.count}× {e.seniority}: <span className="text-gray-300 font-medium">${cost.toLocaleString()} CAD</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ─── Teams Involved ───────────────────────────────────────────────────────────

function TeamsSection() {
  const { project } = useProjectStore();
  const teams = project.summary?.teams ?? [];

  if (teams.length === 0) return null;

  return (
    <Card>
      <h3 className="text-sm font-semibold text-gray-200 mb-4 flex items-center gap-2">
        <Users size={16} className="text-brand-400" />
        Teams Involved
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {teams.map((team, i) => (
          <div
            key={i}
            className="bg-gray-800 border border-gray-700 rounded-lg p-3 flex flex-col gap-1"
          >
            <p className="font-semibold text-gray-200 text-sm">{team.name}</p>
            <p className="text-xs text-gray-500">{team.role}</p>
            <div className="flex gap-3 mt-2">
              <div className="flex flex-col">
                <span className="text-xs text-gray-600">Size</span>
                <span className="text-sm font-semibold text-gray-300">{team.size}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-gray-600">Velocity</span>
                <span className="text-sm font-semibold text-gray-300">{team.velocity} pts/sprint</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ─── Client Delivery Process ──────────────────────────────────────────────────

function ClientDeliverySection() {
  const { project } = useProjectStore();
  if (!project.clientDeliveryProcess) return null;

  return (
    <Card>
      <h3 className="text-sm font-semibold text-gray-200 mb-4 flex items-center gap-2">
        <Truck size={16} className="text-brand-400" />
        Client Delivery Process
      </h3>
      <div className="prose-dark text-sm">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {project.clientDeliveryProcess}
        </ReactMarkdown>
      </div>
    </Card>
  );
}

// ─── Estimate Table ───────────────────────────────────────────────────────────

function EstimateTable() {
  const { project } = useProjectStore();
  const { estimates } = project;
  const [open, setOpen] = useState(true);

  const totalDev = estimates.reduce((s, e) => s + e.devHours, 0);
  const totalVariance = estimates.reduce((s, e) => s + (e.variance || 0), 0);
  const grand = project.summary?.totalHours ?? (totalDev + (2 * Math.sqrt(totalVariance)));

  return (
    <Card padding="none" className="overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-800/40 transition-colors"
      >
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <BarChart3 size={16} className="text-brand-400" />
          Hour Breakdown by Deliverable
        </h3>
        {open ? <ChevronDown size={16} className="text-gray-500" /> : <ChevronRight size={16} className="text-gray-500" />}
      </button>

      {open && (
        <div className="overflow-x-auto border-t border-gray-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800/60 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-4 py-3 text-left font-medium">Deliverable</th>
                <th className="px-3 py-3 text-center font-medium">Complexity</th>
                <th className="px-3 py-3 text-right font-medium">Expected (Dev)</th>
                <th className="px-4 py-3 text-right font-medium">Total (w/ PERT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {estimates.map((e) => (
                <tr key={e.deliverableId} className="hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 text-gray-300 font-medium">{e.deliverableName}</td>
                  <td className="px-3 py-3 text-center">
                    <ComplexityBadge complexity={e.complexity} />
                  </td>
                  <td className="px-3 py-3 text-right text-gray-400">{e.devHours}h</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-200">{Math.ceil(e.devHours + 2 * Math.sqrt(e.variance || 0))}h</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-800/50 font-semibold text-gray-200 border-t-2 border-gray-700">
                <td className="px-4 py-3" colSpan={2}>Total</td>
                <td className="px-3 py-3 text-right text-brand-300">{totalDev}h</td>
                <td className="px-4 py-3 text-right text-lg text-brand-300">{Math.ceil(grand)}h</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

// ─── Effort Estimates (Workforce Breakdown) ───────────────────────────────────

const ROLE_COLORS: Record<string, { card: string; badge: string; text: string }> = {
  developer: { card: 'border-indigo-800/60 bg-indigo-950/20', badge: 'bg-indigo-900/60 text-indigo-300', text: 'text-indigo-300' },
  qa:        { card: 'border-green-800/60  bg-green-950/20',  badge: 'bg-green-900/60  text-green-300',  text: 'text-green-300'  },
  bsa:       { card: 'border-yellow-800/60 bg-yellow-950/20', badge: 'bg-yellow-900/60 text-yellow-300', text: 'text-yellow-300' },
  pm:        { card: 'border-purple-800/60 bg-purple-950/20', badge: 'bg-purple-900/60 text-purple-300', text: 'text-purple-300' },
  cloudEng:  { card: 'border-sky-800/60    bg-sky-950/20',    badge: 'bg-sky-900/60    text-sky-300',    text: 'text-sky-300'    },
  dataEng:   { card: 'border-orange-800/60 bg-orange-950/20', badge: 'bg-orange-900/60 text-orange-300', text: 'text-orange-300' },
};

const HOURS_PER_DAY = 8;

function fmt2(n: number) { return n % 1 === 0 ? n.toString() : n.toFixed(1); }
function fmtDays(h: number) {
  const d = h / HOURS_PER_DAY;
  return d < 1 ? `${fmt2(h)}h` : `${fmt2(Math.ceil(d))}d`;
}
function fmtCAD(n: number) {
  return n === 0 ? '—' : `$${Math.round(n).toLocaleString()} CAD`;
}

function WorkforceBreakdown() {
  const { project } = useProjectStore();
  const rc = project.rolesAllocationConfig;
  const baseHours = project.overrideTotalHours ?? project.summary?.totalHours ?? 0;

  if (!rc || baseHours === 0) return null;

  type EntryRow = {
    id: string; name: string; seniority: string; count: number; velocity: number; rateCAD: number;
    percentage: number; pctSIT: number; pctUAT: number; pctPTE: number; pctPRD: number; pctDR: number;
    hours: number; sitHours: number; uatHours: number; pteHours: number; prdHours: number; drHours: number;
      totalHours: number; deliveryHours: number; cost: number;
  };
  type RoleData = {
    key: string; label: string;
    rawTotalDevHrs: number; rawTotalSitHours: number; rawTotalUatHours: number; rawTotalPteHours: number; rawTotalPrdHours: number; rawTotalDrHours: number; rawTotalDeliveryHours: number;
    summaryDevHrs: number; summarySitHours: number; summaryUatHours: number; summaryPteHours: number; summaryPrdHours: number; summaryDrHours: number; summaryDeliveryHours: number;
    totalCost: number;
    totalPercentage: number; totalPctSIT: number; totalPctUAT: number; totalPctPTE: number; totalPctPRD: number; totalPctDR: number;
    entries: EntryRow[];
  };

  const roleData: RoleData[] = ROLE_META
    .filter(({ key }) => rc[key]?.enabled)
    .map(({ key, label }) => {
      const role = rc[key];
      
      // Calculate Developer's DEV hours to use as base for other roles
      let roleBaseHours = baseHours;
      if (key !== 'developer' && rc['developer']?.enabled) {
        const devTotalPct = rc['developer'].entries.reduce((s, e) => s + e.percentage, 0);
        if (devTotalPct > 0) {
          roleBaseHours = baseHours / (devTotalPct / 100);
        }
      }

      const entries: EntryRow[] = role.entries.map((e) => {
        // For developer, hours = baseHours * (percentage / 100)
        // For others, hours = developerDevHours * (percentage / 100)
        const hours = Math.round(roleBaseHours * e.percentage / 100);
        const pctSIT = e.pctSIT ?? 0;
        const pctUAT = e.pctUAT ?? 0;
        const pctPTE = e.pctPTE ?? 0;
        const pctPRD = e.pctPRD ?? 0;
        const pctDR  = e.pctDR  ?? 0;
        
        // For developer, sitHours = hours * (pctSIT / 100)
        // For others, sitHours = developerDevHours * (pctSIT / 100)
        const sitHours = key === 'developer' ? Math.round(hours * pctSIT / 100) : Math.round(roleBaseHours * pctSIT / 100);
        const uatHours = key === 'developer' ? Math.round(hours * pctUAT / 100) : Math.round(roleBaseHours * pctUAT / 100);
        const pteHours = key === 'developer' ? Math.round(hours * pctPTE / 100) : Math.round(roleBaseHours * pctPTE / 100);
        const prdHours = key === 'developer' ? Math.round(hours * pctPRD / 100) : Math.round(roleBaseHours * pctPRD / 100);
        const drHours  = key === 'developer' ? Math.round(hours * pctDR  / 100) : Math.round(roleBaseHours * pctDR  / 100);
        
        const totalHours = hours + sitHours + uatHours + pteHours + prdHours + drHours;
        const vel = e.velocity || 1;
        const deliveryHours = totalHours / vel;
        const cost = e.rateCAD > 0 ? (totalHours / vel) * e.rateCAD : 0;
        return { id: e.id, name: e.name ?? '', seniority: e.seniority, count: e.count, velocity: e.velocity, rateCAD: e.rateCAD || 0, percentage: e.percentage, pctSIT, pctUAT, pctPTE, pctPRD, pctDR, hours, sitHours, uatHours, pteHours, prdHours, drHours, totalHours, deliveryHours, cost };
      });
      
      const rawTotalDevHrs   = entries.reduce((s, e) => s + e.hours,     0);
      const rawTotalSitHours = entries.reduce((s, e) => s + e.sitHours, 0);
      const rawTotalUatHours = entries.reduce((s, e) => s + e.uatHours, 0);
      const rawTotalPteHours = entries.reduce((s, e) => s + e.pteHours, 0);
      const rawTotalPrdHours = entries.reduce((s, e) => s + e.prdHours, 0);
      const rawTotalDrHours  = entries.reduce((s, e) => s + e.drHours,  0);
      const rawTotalDeliveryHours = entries.reduce((s, e) => s + e.deliveryHours, 0);

      const totalPercentage = entries.reduce((s, e) => s + e.percentage, 0);
      const totalPctSIT = entries.reduce((s, e) => s + e.pctSIT, 0);
      const totalPctUAT = entries.reduce((s, e) => s + e.pctUAT, 0);
      const totalPctPTE = entries.reduce((s, e) => s + e.pctPTE, 0);
      const totalPctPRD = entries.reduce((s, e) => s + e.pctPRD, 0);
      const totalPctDR  = entries.reduce((s, e) => s + e.pctDR, 0);

      let summaryDevHrs = 0, summarySitHours = 0, summaryUatHours = 0, summaryPteHours = 0, summaryPrdHours = 0, summaryDrHours = 0, summaryDeliveryHours = 0;

      if (key === 'developer') {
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
      const totalCost = entries.reduce((s, e) => s + (e.rateCAD > 0 ? e.rateCAD * e.count * roleGrandHours : 0), 0);

      return { 
        key, label, 
        rawTotalDevHrs, rawTotalSitHours, rawTotalUatHours, rawTotalPteHours, rawTotalPrdHours, rawTotalDrHours, rawTotalDeliveryHours,
        summaryDevHrs, summarySitHours, summaryUatHours, summaryPteHours, summaryPrdHours, summaryDrHours, summaryDeliveryHours,
        totalCost, totalPercentage, totalPctSIT, totalPctUAT, totalPctPTE, totalPctPRD, totalPctDR, entries 
      };
    });

  if (roleData.length === 0) return null;

  const projectTotalDevHours = roleData.reduce((s, r) => s + r.summaryDevHrs, 0);
  const projectTotalCost     = roleData.reduce((s, r) => s + r.totalCost, 0);
  const grandSit  = roleData.reduce((s, r) => s + r.summarySitHours,  0);
  const grandUat  = roleData.reduce((s, r) => s + r.summaryUatHours,  0);
  const grandPte  = roleData.reduce((s, r) => s + r.summaryPteHours,  0);
  const grandPrd  = roleData.reduce((s, r) => s + r.summaryPrdHours,  0);
  const grandDr   = roleData.reduce((s, r) => s + r.summaryDrHours,   0);
  const grandTotalEnvHours = grandSit + grandUat + grandPte + grandPrd + grandDr;
  const grandTotalHours    = projectTotalDevHours + grandTotalEnvHours;
  const projectDeliveryDays  = Math.ceil(grandTotalHours / HOURS_PER_DAY);

  return (
    <div className="flex flex-col gap-4">
      {/* Grand totals section */}
      <div className="rounded-xl border border-brand-700/50 bg-brand-950/30 p-4">
        <h4 className="text-xs font-bold text-brand-300 uppercase tracking-wider mb-4 flex items-center gap-2">
          <DollarSign size={13} />
          Total Project Summary
        </h4>

        {/* Hours breakdown table */}
        <div className="mb-4">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-700/50 text-gray-600 uppercase tracking-wide">
                <th className="pb-1.5 text-left font-medium">Role</th>
                <th className="pb-1.5 text-right font-medium">
                  <span className="inline-flex items-center justify-end gap-0.5">DEV hrs<FormulaInfo formula="Developer: AI Hrs × %DEV ÷ 100&#10;Others: Dev Hrs × %DEV ÷ 100" position="top" /></span>
                </th>
                <th className="pb-1.5 text-right font-medium">SIT hrs</th>
                <th className="pb-1.5 text-right font-medium">UAT hrs</th>
                <th className="pb-1.5 text-right font-medium">PTE hrs</th>
                <th className="pb-1.5 text-right font-medium">PRD hrs</th>
                <th className="pb-1.5 text-right font-medium">DR hrs</th>
                <th className="pb-1.5 text-right font-medium text-brand-300">Total hrs</th>
                <th className="pb-1.5 text-right font-medium">Delivery</th>
                <th className="pb-1.5 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/40">
              {roleData.map(({ key, label, summaryDevHrs, summarySitHours, summaryUatHours, summaryPteHours, summaryPrdHours, summaryDrHours, summaryDeliveryHours, totalCost }) => {
                const colors = ROLE_COLORS[key] ?? ROLE_COLORS.developer;
                const roleGrandHours = summaryDevHrs + summarySitHours + summaryUatHours + summaryPteHours + summaryPrdHours + summaryDrHours;
                return (
                  <tr key={key}>
                    <td className="py-1.5 text-left">
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${colors.badge}`}>{label}</span>
                    </td>
                    <td className="py-1.5 text-right text-gray-300">{Math.ceil(summaryDevHrs)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{Math.ceil(summarySitHours)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{Math.ceil(summaryUatHours)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{Math.ceil(summaryPteHours)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{Math.ceil(summaryPrdHours)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{Math.ceil(summaryDrHours)}h</td>
                    <td className={`py-1.5 text-right font-semibold ${colors.text}`}>{Math.ceil(roleGrandHours)}h</td>
                    <td className="py-1.5 text-right text-gray-400">{fmtDays(summaryDeliveryHours)}</td>
                    <td className="py-1.5 text-right text-gray-300">{fmtCAD(totalCost)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-brand-700/60 font-bold text-brand-300">
                <td className="py-2 text-gray-200">Grand Total</td>
                <td className="py-2 text-right">{Math.ceil(projectTotalDevHours)}h</td>
                <td className="py-2 text-right">{Math.ceil(grandSit)}h</td>
                <td className="py-2 text-right">{Math.ceil(grandUat)}h</td>
                <td className="py-2 text-right">{Math.ceil(grandPte)}h</td>
                <td className="py-2 text-right">{Math.ceil(grandPrd)}h</td>
                <td className="py-2 text-right">{Math.ceil(grandDr)}h</td>
                <td className="py-2 text-right text-xl font-mono">{Math.ceil(grandTotalHours)}h</td>
                <td className="py-2 text-right text-orange-300">{projectDeliveryDays}d</td>
                <td className="py-2 text-right text-green-300">{fmtCAD(projectTotalCost)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Summary stat boxes */}
        <div className="grid grid-cols-3 gap-4 pt-3 border-t border-gray-700/40">
          <div className="text-center">
            <p className="text-2xl font-bold font-mono text-brand-300">{Math.ceil(grandTotalHours)}h</p>
            <div className="text-xs text-gray-500 mt-0.5 inline-flex items-center justify-center gap-0.5">
              Total Effort Hours
              <FormulaInfo
                formula={`Sum of all hours across all roles and environments.\n\nDEV: ${Math.ceil(projectTotalDevHours)}h\nEnvironments: ${Math.ceil(grandTotalEnvHours)}h`}
                position="top"
              />
            </div>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold font-mono text-orange-300">{projectDeliveryDays}d</p>
            <div className="text-xs text-gray-500 mt-0.5 inline-flex items-center justify-center gap-0.5">
              Est. Delivery
              <FormulaInfo formula={`Calculated by summing the total hours across all roles.\n\nFormula: Total Hours ÷ 8 hours/day`} position="top" />
            </div>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold font-mono text-green-300">{fmtCAD(projectTotalCost)}</p>
            <div className="text-xs text-gray-500 mt-0.5 inline-flex items-center justify-center gap-0.5">
              Total Cost
              <FormulaInfo formula={`Sum of costs for all enabled roles.\n\nFormula: Σ (Hourly Rate × Number of People × Total Hours for Role)`} position="top" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Summary Stats ────────────────────────────────────────────────────────────

function SummaryStats() {
  const { project, setOverrideTotalHours } = useProjectStore();
  const s = project.summary;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (!s) return null;

  const displayHours = project.overrideTotalHours ?? s.totalHours;
  const isOverridden = project.overrideTotalHours !== undefined;

  const startEdit = () => {
    setDraft(String(displayHours));
    setEditing(true);
  };

  const commit = () => {
    const n = parseInt(draft, 10);
    if (!isNaN(n) && n >= 0) setOverrideTotalHours(n);
    setEditing(false);
  };

  const reset = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOverrideTotalHours(undefined);
  };

  const otherStats = [
    ...(s.standardDeviation > 0 ? [{ label: 'Std Dev (PERT)', value: `±${Math.ceil(s.standardDeviation)}h`, color: 'text-blue-300' }] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* AI Estimated Hours — editable */}
        <div
          className={`bg-gray-900 border rounded-xl p-4 text-center cursor-pointer group transition-colors ${isOverridden ? 'border-brand-600' : 'border-gray-800 hover:border-gray-700'}`}
          onClick={!editing ? startEdit : undefined}
          title="Click to edit"
        >
          {editing ? (
            <input
              autoFocus
              type="number"
              min={0}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false); }}
              className="w-full bg-transparent text-2xl font-bold font-mono text-brand-300 text-center border-b border-brand-500 focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <p className="text-2xl font-bold font-mono text-brand-300">{Math.ceil(displayHours)}h</p>
          )}
          <div className="flex items-center justify-center gap-1 mt-1">
            <p className="text-xs text-gray-500">AI Estimated Hours</p>
            {isOverridden && (
              <button
                onClick={reset}
                title="Reset to AI value"
                className="text-gray-600 hover:text-gray-400 transition-colors"
              >
                <RotateCcw size={10} />
              </button>
            )}
          </div>
        </div>

        {otherStats.map((stat) => (
          <div key={stat.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold font-mono ${stat.color}`}>{stat.value}</p>
            <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Roadmap ──────────────────────────────────────────────────────────────────

// ─── Assumptions ─────────────────────────────────────────────────────────────

function AssumptionsSection() {
  const { project, setAssumptions } = useProjectStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const text = project.assumptions;
  const hasText = Boolean(text?.trim());

  const startEdit = () => {
    setDraft(text ?? '');
    setEditing(true);
  };

  const save = () => {
    setAssumptions(draft);
    setEditing(false);
  };

  const cancel = () => setEditing(false);

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <FileText size={16} className="text-brand-400" />
          Assumptions
        </h3>
        {!editing && (
          <button
            onClick={startEdit}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors"
          >
            <Pencil size={12} />
            {hasText ? 'Edit' : 'Add'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            placeholder={
              '• Team availability: dev team works weekdays 8h/day\n' +
              '• Third-party APIs are available and documented\n' +
              '• Infrastructure provisioning is out of scope\n' +
              '• No major scope changes after sprint 1'
            }
            className="w-full resize-y bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono leading-relaxed"
          />
          <div className="flex gap-2">
            <button
              onClick={save}
              className="flex items-center gap-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-500 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Check size={12} /> Save
            </button>
            <button
              onClick={cancel}
              className="flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-gray-200 bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg transition-colors"
            >
              <X size={12} /> Cancel
            </button>
          </div>
        </div>
      ) : hasText ? (
        <div className="prose-dark text-sm leading-relaxed whitespace-pre-line text-gray-300">
          {text}
        </div>
      ) : (
        <p className="text-xs text-gray-600 italic">
          No assumptions recorded. Click <span className="text-gray-500">Add</span> to document the assumptions that underpin these estimates.
        </p>
      )}
    </Card>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

import { exportEffortEstimatesToExcel } from '../../utils/exportExcel';

export function EffortEstimatesPanel() {
  const { project } = useProjectStore();
  const hasEstimates = project.estimates.length > 0;

  return (
    <div className="flex flex-col h-full p-5 gap-6 overflow-y-auto">
      <SectionTitle
        icon={<BarChart3 size={20} />}
        title="Effort Estimates"
        action={
          hasEstimates ? (
            <button
              onClick={() => exportEffortEstimatesToExcel(project)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-brand-300 bg-brand-900/30 border border-brand-700/50 rounded-lg hover:bg-brand-800/40 transition-colors"
            >
              <FileText size={16} />
              Export Excel
            </button>
          ) : undefined
        }
      />

      {!hasEstimates ? (
        <EmptyState
          icon={<BarChart3 size={40} />}
          title="No estimates yet"
          description="Estimates will be generated once the AI has analysed all deliverables and tasks."
        />
      ) : (
        <>
          <SummaryStats />
          <WorkforceBreakdown />
          <RolesConfig />
          <EstimateTable />
          <TeamsSection />
          <AssumptionsSection />
          <ClientDeliverySection />
        </>
      )}
    </div>
  );
}
