// ─── Re-export all types shared with backend ─────────────────────────────────

export type Complexity = 'small' | 'medium' | 'large';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface Deliverable {
  id: string;
  name: string;
  description: string;
  complexity: Complexity;
  category: string;
}

export interface Task {
  id: string;
  deliverableId: string;
  name: string;
  description: string;
  complexity: Complexity;
  optimistic: number;
  likely: number;
  pessimistic: number;
  expectedHours: number;
  variance: number;
}

export interface Team {
  name: string;
  size: number;
  velocity: number;
  role: string;
}

export interface TeamConfig {
  id: string;
  name: string;
  size: number;
  velocitySmall: number;   // components deliverable per hour – small complexity
  velocityMedium: number;  // components deliverable per hour – medium complexity
  velocityComplex: number; // components deliverable per hour – complex/large complexity
}

export interface LLMInstructions {
  chat: string;
  requirements: string;
  architecture: string;
  deliverables: string;
  tasks: string;
  estimates: string;
  assumptions: string;
  markdown: string;
}

const DEFAULT_LLM_INSTRUCTIONS: LLMInstructions = {
  chat:
    `You are an expert technical architect and project estimator. Your goal is to work with the user to finalize a high-level architecture and a list of deliverables that can be broken down into actionable tasks, evaluated in hours.
first produce the deliverables if all good then prompt user if they are ok to generate the architecture and if all good prompt to produce tasks and clculate the estimate

Ask focused, numbered clarifying questions in batches of 3–5. Do not produce structured output until you are confident in the full scope. Maintain a professional, consultative tone throughout.

To clarify the scope of work, ensure you cover the following areas by asking targeted questions:
- **Business & Constraints:** Business goals, user types and scale, compliance requirements (GDPR/HIPAA/SOC2), hard deadlines, and constraints.
- **Infrastructure:** Is this cloud-based, on-prem, or hybrid? Cloud provider preference? Ask about the software/vendor to determine the best hosting service (e.g., Function App/Lambda, containerization, or VMs).
- **Networking & Connectivity:** Upstream and downstream dependencies, connection mediums, and networking requirements to accurately break down networking tasks.
- **Data:** Data size, frequency, stream vs. batch processing, triggers, organic growth, retention, backup strategies, data sensitivity, and required database/storage types.
- **Security:** Requirements for authentication, authorization, access control, and encryption at rest and in transit.
- **Reliability & Performance:** Availability targets, disaster recovery plans, and potential memory/CPU usage.
- **DevOps & Observability:** Code repository, delivery solutions (manual vs. CI/CD pipelines), infrastructure monitoring tools, and application log management.
- First provide the deliverables and high level tasks and if the user is ok then produce the detailed tasks, hours required for each and calculate the total estimate. then if user is ok with results ask them if they want the architecture diagram to be geenrate`,

  requirements:
    `Provide a professional, comprehensive summary of the project requirements based on the conversation so far. This should not be a raw transcript of the chat, but a well-structured document that a reader can use to understand the full picture of what is needed. Group the requirements logically (e.g., Business Goals, Functional Requirements, Non-Functional Requirements, Constraints).`,

  architecture:
    `Produce a Mermaid flowchart (graph TD) diagram. Follow these rules strictly to ensure the diagram renders correctly and is visually professional:

SYNTAX RULES (critical for rendering):
- Use graph TD as the diagram type (top-down layout).
- Every node label that contains spaces, parentheses, slashes, or special characters MUST be quoted: A["Label with spaces"].
- Do NOT use parentheses () inside unquoted node labels — this breaks the parser.
- Use --> for directed edges and -- label --> for labelled edges.
- Keep node IDs short and alphanumeric (e.g. FE, API, DB, AUTH).
- Do not nest subgraphs more than 2 levels deep.

GROUPING & BUNDLING:
- Use subgraph blocks to visually group related concerns into named zones.
- Required zones (include only those that apply): Frontend, Backend/API, Auth & Identity, Data Layer, Infrastructure / Networking, External Integrations, Observability & Logging, CI/CD.
- Each subgraph title must be short and clear (e.g. subgraph FRONTEND["🖥 Frontend"]).

COLOR CODING (use classDef and class assignments):
- classDef frontend fill:#4f46e5,stroke:#6366f1,color:#fff
- classDef backend fill:#0f766e,stroke:#14b8a6,color:#fff
- classDef auth fill:#b45309,stroke:#f59e0b,color:#fff
- classDef data fill:#1d4ed8,stroke:#3b82f6,color:#fff
- classDef infra fill:#374151,stroke:#6b7280,color:#e5e7eb
- classDef external fill:#7c3aed,stroke:#a78bfa,color:#fff
- classDef observability fill:#065f46,stroke:#10b981,color:#fff
- Assign each node exactly one class using: class NodeId classname

READABILITY:
- Limit total nodes to 25 or fewer; merge minor nodes if needed to keep it clean.
- Use emoji prefixes in subgraph titles to aid visual scanning (e.g. 🔐 Auth, 🗄 Data, 🌐 External).
- Label all significant edges (e.g. JWT, REST/HTTPS, SQL, Events).
- Do NOT show the raw Mermaid source in your chat reply — only emit it inside the <ARCHITECTURE> XML tag.`,

  deliverables:
    'Group deliverables by functional layer: Frontend, Backend, Infrastructure, Auth, Security, Networking, Logging/Monitoring, CI/CD, External Integration, and Data. Assign complexity (small/medium/large) based on estimated development effort: small = 1–2 days, medium = 3–10 days, large = 10+ days. Each deliverable must have a concise name and a one-sentence description that a non-technical stakeholder can understand. Aim for 8–20 deliverables. Do not over-fragment — group closely related work into a single deliverable.',

  tasks:
    'Break each deliverable into 2–5 concrete developer tasks. Task names must be action-oriented and specific (e.g. "Implement JWT refresh token rotation" not "Work on auth"). For each task, provide three estimates in hours: optimistic (best case), likely (most probable), and pessimistic (worst case). Calculate the expectedHours using the PERT formula: (optimistic + 4*likely + pessimistic) / 6. Calculate the variance using the formula: ((pessimistic - optimistic) / 6)^2. Include tasks for: design, unit tests, integration with adjacent services, and documentation where applicable. Ensure total task hours per deliverable aligns with industry standards and expectations of an engineer with 3 years of experience in the field.',

  estimates:
    'Provide per-deliverable effort estimates. aggregate the total hours for all tasks of all deliverables.',

  assumptions:
    'Always list assumptions across these categories: Scope & Change Control, Team Availability, Client Responsibilities (approvals, access, credentials), Environment Provisioning, Third-Party APIs (sandbox access, SLA), Authentication Setup, Compliance (what is in vs out of scope), Testing (UAT ownership, E2E scope), and Infrastructure Costs (billed to client vs included). Be specific — vague assumptions like "normal conditions apply" are not acceptable. Each assumption must be a clear, enforceable statement that protects the delivery team from unplanned scope creep. who is responssible for each enviornment. non functional requirements. what is out of scope.',

  markdown:
    'Write in a professional consulting tone suitable for presentation to both technical leads and business stakeholders. Use active voice, present tense for architecture and capability descriptions, and future tense for delivery process steps. Keep section prose concise — prefer tables and bullet lists over long paragraphs. The document must be self-contained: a reader with no prior context should fully understand the scope, approach, and constraints from the document alone.',
};
export { DEFAULT_LLM_INSTRUCTIONS };

export interface QABSAPMConfig {
  includeQA: boolean;
  includeBA: boolean;
  includePM: boolean;
  qaPercentage: number;
  baPercentage: number;
  pmPercentage: number;
}

export type Seniority = 'junior' | 'senior' | 'lead';

export interface RoleEntry {
  id: string;
  name?: string;        // optional display name (max 20 chars)
  seniority: Seniority;
  count: number;
  rateCAD: number;      // hourly rate in Canadian dollars
  percentage: number;   // % of total dev hours this entry is responsible for (DEV env)
  velocity: number;     // productivity multiplier (1.0 = baseline)
  pctSIT?: number;  // % engagement in SIT environment (default 0)
  pctUAT?: number;  // % engagement in UAT environment (default 0)
  pctPTE?: number;  // % engagement in PTE environment (default 0)
  pctPRD?: number;  // % engagement in PRD environment (default 0)
  pctDR?: number;   // % engagement in DR environment (default 0)
}

export interface RoleAllocation {
  enabled: boolean;
  entries: RoleEntry[];
}

export interface RolesAllocationConfig {
  developer: RoleAllocation;
  qa: RoleAllocation;
  bsa: RoleAllocation;
  pm: RoleAllocation;
  cloudEng: RoleAllocation;
  dataEng: RoleAllocation;
}

export type EnvironmentId = 'dev' | 'sit' | 'uat' | 'pte' | 'prd' | 'dr';

export interface EnvironmentsConfig {
  dev: number;
  sit: number;
  uat: number;
  pte: number;
  prd: number;
  dr: number;
}

export interface EnvEmployeeEngagement {
  entryId: string;         // references RoleEntry.id
  roleName: string;        // role key (developer, qa, etc.)
  engagementPct: number;   // 0–100, default 100 for DEV, 10 for others
}

export interface EnvEngagementConfig {
  dev: EnvEmployeeEngagement[];
  sit: EnvEmployeeEngagement[];
  uat: EnvEmployeeEngagement[];
  pte: EnvEmployeeEngagement[];
  prd: EnvEmployeeEngagement[];
  dr:  EnvEmployeeEngagement[];
}

export interface EffortEstimate {
  deliverableId: string;
  deliverableName: string;
  complexity: Complexity;
  devHours: number;
  qaHours: number;
  baHours: number;
  pmHours: number;
  totalHours: number;
  variance: number;
}

export interface ProjectSummary {
  totalDevHours: number;
  totalQAHours: number;
  totalBAHours: number;
  totalPMHours: number;
  totalHours: number;
  totalVariance: number;
  standardDeviation: number;
  teams: Team[];
  estimatedWeeks: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  requirements: string;
  architecture: string;
  deliverables: Deliverable[];
  tasks: Task[];
  estimates: EffortEstimate[];
  summary: ProjectSummary | null;
  qaBsaPmConfig: QABSAPMConfig;
  rolesAllocationConfig: RolesAllocationConfig;
  environmentsConfig: EnvironmentsConfig;
  envEngagementConfig?: EnvEngagementConfig;
  clientDeliveryProcess: string;
  assumptions: string;
  llmInstructions: LLMInstructions;
  teamConfigs: TeamConfig[];
  blobName?: string;
  markdownDoc?: string;
  overrideTotalHours?: number;
}

export interface ProjectListItem {
  blobName: string;
  name: string;
  updatedAt: string;
  id: string;
}

// ─── UI-only types ────────────────────────────────────────────────────────────

export type TabId =
  | 'chat'
  | 'architecture'
  | 'deliverables'
  | 'tasks'
  | 'estimates'
  | 'settings';

export interface Tab {
  id: TabId;
  label: string;
  icon: string;
  badge?: number;
}
