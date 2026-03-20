import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type {
  Project,
  ChatMessage,
  Deliverable,
  Task,
  EffortEstimate,
  ProjectSummary,
  QABSAPMConfig,
  RolesAllocationConfig,
  RoleAllocation,
  RoleEntry,
  EnvironmentsConfig,
  EnvironmentId,
  EnvEngagementConfig,
  EnvEmployeeEngagement,
  TabId,
  LLMInstructions,
  TeamConfig,
} from '../types';
import { DEFAULT_LLM_INSTRUCTIONS } from '../types';
import { buildMarkdownDoc, buildInitialMarkdownDoc } from '../utils/buildMarkdown';

const DEFAULT_QABSAPM: QABSAPMConfig = {
  includeQA: false,
  includeBA: false,
  includePM: false,
  qaPercentage: 20,
  baPercentage: 15,
  pmPercentage: 10,
};

function defaultRole(percentage: number, enabled = false): RoleAllocation {
  return {
    enabled,
    entries: [{ id: uuidv4(), seniority: 'senior', count: 1, rateCAD: 100, percentage, velocity: 1.0, name: '', pctSIT: 0, pctUAT: 0, pctPTE: 0, pctPRD: 0, pctDR: 0 }],
  };
}

const DEFAULT_ROLES_ALLOCATION: RolesAllocationConfig = {
  developer: defaultRole(100, true),
  qa:        defaultRole(20,  false),
  bsa:       defaultRole(15,  false),
  pm:        defaultRole(10,  false),
  cloudEng:  defaultRole(15,  false),
  dataEng:   defaultRole(15,  false),
};

const DEFAULT_ENVIRONMENTS: EnvironmentsConfig = {
  dev: 1,
  sit: 0,
  uat: 0,
  pte: 0,
  prd: 0,
  dr:  0,
};

const ENV_KEYS: EnvironmentId[] = ['dev', 'sit', 'uat', 'pte', 'prd', 'dr'];

/** Rebuild the env-engagement matrix from roles + env counts, preserving existing percentages. */
function syncEnvEngagement(
  envCfg: EnvironmentsConfig,
  rolesCfg: RolesAllocationConfig,
  existing?: EnvEngagementConfig,
): EnvEngagementConfig {
  const result = {} as EnvEngagementConfig;
  for (const envKey of ENV_KEYS) {
    const count = envCfg[envKey] ?? 0;
    if (count === 0) {
      result[envKey] = [];
      continue;
    }
    const defaultPct = envKey === 'dev' ? 100 : 10;
    const prevMap = new Map<string, number>(
      (existing?.[envKey] ?? []).map((e) => [e.entryId, e.engagementPct]),
    );
    const entries: EnvEmployeeEngagement[] = [];
    for (const roleKey of Object.keys(rolesCfg) as (keyof RolesAllocationConfig)[]) {
      const role = rolesCfg[roleKey];
      if (!role.enabled) continue;
      for (const entry of role.entries) {
        entries.push({
          entryId: entry.id,
          roleName: roleKey,
          engagementPct: prevMap.has(entry.id) ? prevMap.get(entry.id)! : defaultPct,
        });
      }
    }
    result[envKey] = entries;
  }
  return result;
}

function createNewProject(name = 'New Project'): Project {
  const now = new Date().toISOString();
  const defaultRoles: RolesAllocationConfig = {
    developer: defaultRole(100, true),
    qa:        defaultRole(20,  false),
    bsa:       defaultRole(15,  false),
    pm:        defaultRole(10,  false),
    cloudEng:  defaultRole(15,  false),
    dataEng:   defaultRole(15,  false),
  };
  const defaultEnvs = { ...DEFAULT_ENVIRONMENTS };
  return {
    id: uuidv4(),
    name,
    description: '',
    createdAt: now,
    updatedAt: now,
    messages: [],
    requirements: '',
    architecture: '',
    deliverables: [],
    tasks: [],
    estimates: [],
    summary: null,
    qaBsaPmConfig: { ...DEFAULT_QABSAPM },
    rolesAllocationConfig: defaultRoles,
    environmentsConfig: defaultEnvs,
    envEngagementConfig: syncEnvEngagement(defaultEnvs, defaultRoles),
    clientDeliveryProcess: '',
    assumptions: '',
    llmInstructions: { ...DEFAULT_LLM_INSTRUCTIONS },
    teamConfigs: [],
    markdownDoc: buildInitialMarkdownDoc(name, now),
  };
}

interface ProjectState {
  // Current project
  project: Project;
  activeTab: TabId;
  isSending: boolean;
  isSaving: boolean;
  chatInputValue: string;

  // Actions - project lifecycle
  newProject: (name?: string) => void;
  loadProject: (project: Project) => void;
  updateProjectName: (name: string) => void;
  updateProjectDescription: (description: string) => void;

  // Actions - chat
  addMessage: (message: ChatMessage) => void;
  updateLastMessage: (content: string) => void;
  setIsSending: (v: boolean) => void;
  setChatInputValue: (v: string) => void;

  // Actions - structured data
  setRequirements: (text: string) => void;
  setArchitecture: (mermaid: string) => void;
  setDeliverables: (deliverables: Deliverable[]) => void;
  removeDeliverable: (id: string) => void;
  setTasks: (tasks: Task[]) => void;
  removeTask: (id: string) => void;
  setEstimates: (estimates: EffortEstimate[]) => void;
  setSummary: (summary: ProjectSummary) => void;
  setClientDeliveryProcess: (text: string) => void;

  // Actions - QA/BA/PM config
  updateQABSAPMConfig: (config: Partial<QABSAPMConfig>) => void;
  updateRoleAllocation: (role: keyof RolesAllocationConfig, patch: Partial<RoleAllocation>) => void;
  addRoleEntry: (role: keyof RolesAllocationConfig) => void;
  removeRoleEntry: (role: keyof RolesAllocationConfig, id: string) => void;
  updateRoleEntry: (role: keyof RolesAllocationConfig, id: string, patch: Partial<RoleEntry>) => void;
  updateEnvironmentsConfig: (patch: Partial<EnvironmentsConfig>) => void;
  updateEnvEngagement: (env: EnvironmentId, entryId: string, engagementPct: number) => void;
  recalculateEstimatesWithRoles: () => void;

  // Actions - markdown doc
  setMarkdownDoc: (doc: string) => void;
  rebuildMarkdownDoc: () => void;

  // Actions - assumptions
  setAssumptions: (text: string) => void;
  setOverrideTotalHours: (hours: number | undefined) => void;

  // Actions - LLM instructions
  setLLMInstructions: (instructions: Partial<LLMInstructions>) => void;

  // Actions - team configs
  addTeamConfig: (tc: TeamConfig) => void;
  updateTeamConfig: (id: string, patch: Partial<TeamConfig>) => void;
  removeTeamConfig: (id: string) => void;

  // Actions - navigation
  setActiveTab: (tab: TabId) => void;
  setIsSaving: (v: boolean) => void;

  // Mark project as saved to blob
  markSaved: (blobName: string) => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      project: createNewProject(),
      activeTab: 'chat',
      isSending: false,
      isSaving: false,
      chatInputValue: '',

      newProject: (name) =>
        set({ project: createNewProject(name), activeTab: 'chat' }),

      loadProject: (project) => {
        // If the stored markdownDoc is empty (e.g. uploaded externally or pre-dates this field),
        // rebuild it from the structured data so the Markdown tab is never blank.
        const markdownDoc = project.markdownDoc?.trim()
          ? project.markdownDoc
          : buildMarkdownDoc(project);
        // Backfill any llmInstruction fields that are blank with the current defaults
        // (handles projects saved before default instructions were introduced)
        const llmInstructions: LLMInstructions = { ...DEFAULT_LLM_INSTRUCTIONS };
        const stored = project.llmInstructions ?? {};
        (Object.keys(DEFAULT_LLM_INSTRUCTIONS) as (keyof LLMInstructions)[]).forEach((k) => {
          if (stored[k]?.trim()) llmInstructions[k] = stored[k];
        });
        // Backfill rolesAllocationConfig and environmentsConfig for old projects
        const rolesAllocationConfig: RolesAllocationConfig = (() => {
          const stored = project.rolesAllocationConfig;
          if (!stored) return {
            developer: defaultRole(100, true),
            qa:        defaultRole(20,  false),
            bsa:       defaultRole(15,  false),
            pm:        defaultRole(10,  false),
            cloudEng:  defaultRole(15,  false),
            dataEng:   defaultRole(15,  false),
          };
          // Migrate old format (flat seniority+count, or entries without percentage)
          const migrate = (r: RoleAllocation & { seniority?: string; count?: number; percentage?: number }, defPct: number): RoleAllocation => {
            if (r.entries?.length) {
              return {
                enabled: r.enabled,
                entries: r.entries.map((e) => ({
                  ...e,
                  name: (e as any).name ?? '',
                  rateCAD: e.rateCAD ?? 100,
                  percentage: (e as any).percentage ?? (r as any).percentage ?? defPct,
                  velocity: (e as any).velocity ?? 1.0,
                  pctSIT: (e as any).pctSIT ?? 0,
                  pctUAT: (e as any).pctUAT ?? 0,
                  pctPTE: (e as any).pctPTE ?? 0,
                  pctPRD: (e as any).pctPRD ?? 0,
                  pctDR: (e as any).pctDR ?? (e as any).pctPostProd ?? 0,
                })),
              };
            }
            return {
              enabled: r.enabled,
              entries: [{ id: uuidv4(), name: '', seniority: (r.seniority ?? 'senior') as import('../types').Seniority, count: r.count ?? 1, rateCAD: (r as any).rateCAD ?? 100, percentage: (r as any).percentage ?? defPct, velocity: (r as any).velocity ?? 1.0, pctSIT: (r as any).pctSIT ?? 0, pctUAT: (r as any).pctUAT ?? 0, pctPTE: (r as any).pctPTE ?? 0, pctPRD: (r as any).pctPRD ?? 0, pctDR: (r as any).pctDR ?? (r as any).pctPostProd ?? 0 }],
            };
          };
          return {
            developer: migrate(stored.developer as any, 100),
            qa:        migrate(stored.qa        as any, 20),
            bsa:       migrate(stored.bsa       as any, 15),
            pm:        migrate(stored.pm        as any, 10),
            cloudEng:  migrate(stored.cloudEng  as any, 15),
            dataEng:   migrate(stored.dataEng   as any, 15),
          };
        })();
        const environmentsConfig: EnvironmentsConfig = project.environmentsConfig ?? { ...DEFAULT_ENVIRONMENTS };
        const envEngagementConfig: EnvEngagementConfig = project.envEngagementConfig
          ?? syncEnvEngagement(environmentsConfig, rolesAllocationConfig);
        set({ project: { ...project, markdownDoc, llmInstructions, rolesAllocationConfig, environmentsConfig, envEngagementConfig }, activeTab: 'chat' });
      },

      updateProjectName: (name) =>
        set((s) => ({
          project: { ...s.project, name, updatedAt: new Date().toISOString() },
        })),

      updateProjectDescription: (description) =>
        set((s) => ({
          project: { ...s.project, description, updatedAt: new Date().toISOString() },
        })),

      addMessage: (message) =>
        set((s) => ({
          project: {
            ...s.project,
            messages: [...s.project.messages, message],
            updatedAt: new Date().toISOString(),
          },
        })),

      updateLastMessage: (content) =>
        set((s) => {
          const messages = [...s.project.messages];
          if (messages.length > 0) {
            messages[messages.length - 1] = {
              ...messages[messages.length - 1],
              content,
            };
          }
          return {
            project: { ...s.project, messages, updatedAt: new Date().toISOString() },
          };
        }),

      setIsSending: (v) => set({ isSending: v }),
      setChatInputValue: (v) => set({ chatInputValue: v }),

      setRequirements: (requirements) =>
        set((s) => ({
          project: { ...s.project, requirements, updatedAt: new Date().toISOString() },
        })),

      setArchitecture: (architecture) =>
        set((s) => ({
          project: { ...s.project, architecture, updatedAt: new Date().toISOString() },
        })),

      setDeliverables: (deliverables) =>
        set((s) => ({
          project: { ...s.project, deliverables, updatedAt: new Date().toISOString() },
        })),

      removeDeliverable: (id) => {
        set((s) => {
          const deliverable = s.project.deliverables.find((d) => d.id === id);
          if (!deliverable) return s;
          
          const deliverables = s.project.deliverables.filter((d) => d.id !== id);
          const tasks = s.project.tasks.filter((t) => t.deliverableId !== id);
          const estimates = s.project.estimates.filter((e) => e.deliverableId !== id);
          
          let assumptions = s.project.assumptions || '';
          const outOfScopeRegex = /(###\s*Out of Scope\s*\n)([\s\S]*?)(?=\n###|$)/i;
          if (outOfScopeRegex.test(assumptions)) {
            assumptions = assumptions.replace(outOfScopeRegex, (_match, header, content) => {
              return `${header}${content.trim()}\n- ${deliverable.name}\n`;
            });
          } else {
            assumptions = `${assumptions.trim()}\n\n### Out of Scope\n- ${deliverable.name}\n`;
          }

          const updatedAt = new Date().toISOString();
          const updated = { ...s.project, deliverables, tasks, estimates, assumptions, updatedAt };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        });
        get().recalculateEstimatesWithRoles();
      },

      setTasks: (tasks) =>
        set((s) => ({
          project: { ...s.project, tasks, updatedAt: new Date().toISOString() },
        })),

      removeTask: (id) => {
        set((s) => {
          const task = s.project.tasks.find((t) => t.id === id);
          if (!task) return s;
          
          const tasks = s.project.tasks.filter((t) => t.id !== id);
          
          const estimates = s.project.estimates.map((e) => {
            if (e.deliverableId === task.deliverableId) {
              return { 
                ...e, 
                devHours: Math.max(0, e.devHours - (task.expectedHours || 0)),
                variance: Math.max(0, (e.variance || 0) - (task.variance || 0))
              };
            }
            return e;
          });
          
          let assumptions = s.project.assumptions || '';
          const outOfScopeRegex = /(###\s*Out of Scope\s*\n)([\s\S]*?)(?=\n###|$)/i;
          if (outOfScopeRegex.test(assumptions)) {
            assumptions = assumptions.replace(outOfScopeRegex, (_match, header, content) => {
              return `${header}${content.trim()}\n- ${task.name}\n`;
            });
          } else {
            assumptions = `${assumptions.trim()}\n\n### Out of Scope\n- ${task.name}\n`;
          }

          const updatedAt = new Date().toISOString();
          const updated = { ...s.project, tasks, estimates, assumptions, updatedAt };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        });
        get().recalculateEstimatesWithRoles();
      },


      setEstimates: (estimates) => {
        // Calculate total hours
        const total = estimates.reduce((sum, e) => sum + e.totalHours, 0);
        // Assign complexity based on percentage of total
        const updated = estimates.map((e) => {
          const pct = total > 0 ? (e.totalHours / total) * 100 : 0;
          let complexity: 'small' | 'medium' | 'large' = 'small';
          if (pct < 25) complexity = 'small';
          else if (pct < 70) complexity = 'medium';
          else complexity = 'large';
          return { ...e, complexity };
        });
        set((s) => ({
          project: { ...s.project, estimates: updated, updatedAt: new Date().toISOString() },
        }));
      },

      setSummary: (summary) =>
        set((s) => ({
          project: { ...s.project, summary, updatedAt: new Date().toISOString() },
        })),

      setClientDeliveryProcess: (clientDeliveryProcess) =>
        set((s) => ({
          project: { ...s.project, clientDeliveryProcess, updatedAt: new Date().toISOString() },
        })),

      updateQABSAPMConfig: (config) =>
        set((s) => ({
          project: {
            ...s.project,
            qaBsaPmConfig: { ...s.project.qaBsaPmConfig, ...config },
            updatedAt: new Date().toISOString(),
          },
        })),

      updateRoleAllocation: (role, patch) =>
        set((s) => {
          const updatedAt = new Date().toISOString();
          const newRoles = {
            ...s.project.rolesAllocationConfig,
            [role]: { ...s.project.rolesAllocationConfig[role], ...patch },
          };
          const updated: Project = {
            ...s.project,
            rolesAllocationConfig: newRoles,
            envEngagementConfig: syncEnvEngagement(s.project.environmentsConfig, newRoles, s.project.envEngagementConfig),
            updatedAt,
          };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        }),

      addRoleEntry: (role) =>
        set((s) => {
          const updatedAt = new Date().toISOString();
          const newRoles = {
            ...s.project.rolesAllocationConfig,
            [role]: {
              ...s.project.rolesAllocationConfig[role],
              entries: [
                ...s.project.rolesAllocationConfig[role].entries,
                { id: uuidv4(), seniority: 'senior' as const, count: 1, rateCAD: 100, percentage: 20, velocity: 1.0, name: '', pctSIT: 0, pctUAT: 0, pctPTE: 0, pctPRD: 0, pctDR: 0 },
              ],
            },
          };
          const updated: Project = {
            ...s.project,
            rolesAllocationConfig: newRoles,
            envEngagementConfig: syncEnvEngagement(s.project.environmentsConfig, newRoles, s.project.envEngagementConfig),
            updatedAt,
          };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        }),

      removeRoleEntry: (role, id) =>
        set((s) => {
          const current = s.project.rolesAllocationConfig[role];
          const entries = current.entries.filter((e) => e.id !== id);
          const updatedAt = new Date().toISOString();
          const newRoles = {
            ...s.project.rolesAllocationConfig,
            [role]: { ...current, entries: entries.length ? entries : current.entries },
          };
          const updated: Project = {
            ...s.project,
            rolesAllocationConfig: newRoles,
            envEngagementConfig: syncEnvEngagement(s.project.environmentsConfig, newRoles, s.project.envEngagementConfig),
            updatedAt,
          };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        }),

      updateRoleEntry: (role, id, patch) =>
        set((s) => {
          const updatedAt = new Date().toISOString();
          const newRoles = {
            ...s.project.rolesAllocationConfig,
            [role]: {
              ...s.project.rolesAllocationConfig[role],
              entries: s.project.rolesAllocationConfig[role].entries.map((e) =>
                e.id === id ? { ...e, ...patch } : e
              ),
            },
          };
          const updated: Project = {
            ...s.project,
            rolesAllocationConfig: newRoles,
            // Re-sync labels (name might have changed) but preserve engagement %
            envEngagementConfig: syncEnvEngagement(s.project.environmentsConfig, newRoles, s.project.envEngagementConfig),
            updatedAt,
          };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        }),

      updateEnvironmentsConfig: (patch) =>
        set((s) => {
          const updatedAt = new Date().toISOString();
          const newEnvs = { ...s.project.environmentsConfig, ...patch };
          const updated: Project = {
            ...s.project,
            environmentsConfig: newEnvs,
            envEngagementConfig: syncEnvEngagement(newEnvs, s.project.rolesAllocationConfig, s.project.envEngagementConfig),
            updatedAt,
          };
          return { project: { ...updated, markdownDoc: buildMarkdownDoc(updated) } };
        }),

      updateEnvEngagement: (env, entryId, engagementPct) =>
        set((s) => {
          const prev = s.project.envEngagementConfig ?? syncEnvEngagement(s.project.environmentsConfig, s.project.rolesAllocationConfig);
          const updatedEnv = (prev[env] ?? []).map((e) =>
            e.entryId === entryId ? { ...e, engagementPct } : e
          );
          return {
            project: {
              ...s.project,
              envEngagementConfig: { ...prev, [env]: updatedEnv },
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      recalculateEstimatesWithRoles: () => {
        const { project } = get();
        const { rolesAllocationConfig, estimates } = project;
        const rc = rolesAllocationConfig ?? DEFAULT_ROLES_ALLOCATION;

        // Derive percentages from per-entry values (sum across all entries for that role)
        const qaPct  = rc.qa.enabled  ? rc.qa.entries.reduce((s, e) => s + e.percentage, 0)  : 0;
        const baPct  = rc.bsa.enabled ? rc.bsa.entries.reduce((s, e) => s + e.percentage, 0) : 0;
        const pmPct  = rc.pm.enabled  ? rc.pm.entries.reduce((s, e) => s + e.percentage, 0)  : 0;

        // Sync the legacy qaBsaPmConfig so the estimate table toggles stay in sync
        const syncedLegacy: QABSAPMConfig = {
          includeQA: rc.qa.enabled,
          includeBA: rc.bsa.enabled,
          includePM: rc.pm.enabled,
          qaPercentage: qaPct,
          baPercentage: baPct,
          pmPercentage: pmPct,
        };

        // Recalculate role hours
        let updated = estimates.map((e) => {
          return {
            ...e,
            qaHours: 0,
            baHours: 0,
            pmHours: 0,
            totalHours: e.devHours,
          };
        });

        // Re-assign complexity based on new total hours
        const total = updated.reduce((sum, e) => sum + e.totalHours, 0);
        updated = updated.map((e) => {
          const pct = total > 0 ? (e.totalHours / total) * 100 : 0;
          let complexity: 'small' | 'medium' | 'large' = 'small';
          if (pct < 25) complexity = 'small';
          else if (pct < 70) complexity = 'medium';
          else complexity = 'large';
          return { ...e, complexity };
        });

        const totalDev = updated.reduce((s, e) => s + e.devHours, 0);
        const totalVariance = updated.reduce((s, e) => s + (e.variance || 0), 0);
        const standardDeviation = Math.sqrt(totalVariance);
        
        // AI Estimated Hours = Total Expected + 2 * SD (95% Confidence)
        const totalHours = totalDev + (2 * standardDeviation);

        set((s) => {
          const updatedAt = new Date().toISOString();
          const p: Project = {
            ...s.project,
            estimates: updated,
            qaBsaPmConfig: syncedLegacy,
            summary: s.project.summary
              ? {
                  ...s.project.summary,
                  totalDevHours: totalDev,
                  totalQAHours: 0,
                  totalBAHours: 0,
                  totalPMHours: 0,
                  totalHours,
                  totalVariance,
                  standardDeviation,
                  estimatedWeeks: Math.ceil(totalHours / 40),
                }
              : null,
            updatedAt,
          };
          return { project: { ...p, markdownDoc: buildMarkdownDoc(p) } };
        });
      },

      setActiveTab: (activeTab) => set({ activeTab }),
      setIsSaving: (v) => set({ isSaving: v }),

      setMarkdownDoc: (markdownDoc) =>
        set((s) => ({
          project: { ...s.project, markdownDoc, updatedAt: new Date().toISOString() },
        })),

      rebuildMarkdownDoc: () =>
        set((s) => {
          // Always stamp a fresh updatedAt so the timestamp in the document body is current
          const updatedAt = new Date().toISOString();
          const updated = { ...s.project, updatedAt };
          return {
            project: {
              ...updated,
              markdownDoc: buildMarkdownDoc(updated),
            },
          };
        }),

      setAssumptions: (assumptions) =>
        set((s) => ({
          project: { ...s.project, assumptions, updatedAt: new Date().toISOString() },
        })),

      setOverrideTotalHours: (overrideTotalHours) =>
        set((s) => {
          const updatedAt = new Date().toISOString();
          const updated = { ...s.project, overrideTotalHours, updatedAt };
          return {
            project: { ...updated, markdownDoc: buildMarkdownDoc(updated) },
          };
        }),

      setLLMInstructions: (instructions) =>
        set((s) => ({
          project: {
            ...s.project,
            llmInstructions: { ...s.project.llmInstructions, ...instructions },
            updatedAt: new Date().toISOString(),
          },
        })),

      addTeamConfig: (tc) =>
        set((s) => ({
          project: {
            ...s.project,
            teamConfigs: [...s.project.teamConfigs, tc],
            updatedAt: new Date().toISOString(),
          },
        })),

      updateTeamConfig: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            teamConfigs: s.project.teamConfigs.map((tc) =>
              tc.id === id ? { ...tc, ...patch } : tc
            ),
            updatedAt: new Date().toISOString(),
          },
        })),

      removeTeamConfig: (id) =>
        set((s) => ({
          project: {
            ...s.project,
            teamConfigs: s.project.teamConfigs.filter((tc) => tc.id !== id),
            updatedAt: new Date().toISOString(),
          },
        })),

      markSaved: (blobName) =>
        set((s) => ({
          // Do NOT update updatedAt here — that would re-trigger useAutoSave and
          // create an infinite save loop. blobName is metadata-only.
          project: { ...s.project, blobName },
        })),
    }),
    {
      name: 'estimate-agent-project',
      partialize: (s) => ({ project: s.project }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const p = state.project;
        if (!p) return;
        // Migrate rolesAllocationConfig from old flat format to entries array
        const migrateRole = (r: any | undefined, pct: number, enabled: boolean): RoleAllocation => {
          if (r?.entries?.length) {
            return {
              enabled: r.enabled ?? enabled,
              entries: r.entries.map((e: any) => ({
                ...e,
                name: e.name ?? '',
                rateCAD: e.rateCAD ?? 100,
                percentage: e.percentage ?? r.percentage ?? pct,
                velocity: e.velocity ?? 1.0,
                pctSIT: e.pctSIT ?? 0,
                pctUAT: e.pctUAT ?? 0,
                pctPTE: e.pctPTE ?? 0,
                pctPRD: e.pctPRD ?? 0,
                pctDR: e.pctDR ?? e.pctPostProd ?? 0,
              })),
            };
          }
          return {
            enabled: r?.enabled ?? enabled,
            entries: [{ id: uuidv4(), name: '', seniority: (r?.seniority ?? 'senior') as import('../types').Seniority, count: r?.count ?? 1, rateCAD: r?.rateCAD ?? 100, percentage: r?.percentage ?? pct, velocity: r?.velocity ?? 1.0, pctSIT: r?.pctSIT ?? 0, pctUAT: r?.pctUAT ?? 0, pctPTE: r?.pctPTE ?? 0, pctPRD: r?.pctPRD ?? 0, pctDR: r?.pctDR ?? r?.pctPostProd ?? 0 }],
          };
        };
        const stored = p.rolesAllocationConfig as (RolesAllocationConfig & Record<string, any>) | undefined;
        const rolesAllocationConfig: RolesAllocationConfig = {
          developer: migrateRole(stored?.developer, 100, true),
          qa:        migrateRole(stored?.qa,        20,  false),
          bsa:       migrateRole(stored?.bsa,       15,  false),
          pm:        migrateRole(stored?.pm,        10,  false),
          cloudEng:  migrateRole(stored?.cloudEng,  15,  false),
          dataEng:   migrateRole(stored?.dataEng,   15,  false),
        };
        const environmentsConfig: EnvironmentsConfig = p.environmentsConfig ?? { ...DEFAULT_ENVIRONMENTS };
        const envEngagementConfig: EnvEngagementConfig = p.envEngagementConfig
          ?? syncEnvEngagement(environmentsConfig, rolesAllocationConfig);
        // Backfill llmInstructions
        const llmInstructions: LLMInstructions = { ...DEFAULT_LLM_INSTRUCTIONS };
        const storedInstr = p.llmInstructions ?? {};
        (Object.keys(DEFAULT_LLM_INSTRUCTIONS) as (keyof LLMInstructions)[]).forEach((k) => {
          if (storedInstr[k]?.trim()) llmInstructions[k] = storedInstr[k];
        });
        state.project = { ...p, rolesAllocationConfig, environmentsConfig, envEngagementConfig, llmInstructions };
      },
    }
  )
);
