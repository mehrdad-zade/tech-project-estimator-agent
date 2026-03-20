// ─── Shared domain types used by both frontend and backend ───────────────────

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
  velocity: number; // story points per sprint
  role: string;
}

export interface QABSAPMConfig {
  includeQA: boolean;
  includeBA: boolean;
  includePM: boolean;
  qaPercentage: number;
  baPercentage: number;
  pmPercentage: number;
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
  architecture: string; // mermaid diagram source
  deliverables: Deliverable[];
  tasks: Task[];
  estimates: EffortEstimate[];
  summary: ProjectSummary | null;
  qaBsaPmConfig: QABSAPMConfig;
  clientDeliveryProcess: string;
  blobName?: string;
  markdownDoc?: string;
}

// ─── API request/response types ──────────────────────────────────────────────

export interface ChatRequest {
  projectId: string;
  messages: ChatMessage[];
  projectContext?: Partial<Project>;
  sectionInstructions?: Record<string, string>;
}

export interface ChatResponse {
  message: ChatMessage;
  parsedData?: {
    requirements?: string;
    architecture?: string;
    deliverables?: Deliverable[];
    tasks?: Task[];
    estimates?: EffortEstimate[];
    summary?: ProjectSummary;
    clientDeliveryProcess?: string;
    assumptions?: string;
  };
}

export interface SaveProjectRequest {
  project: Project;
}

export interface SaveProjectResponse {
  blobName: string;
  url: string;
}

export interface ListProjectsResponse {
  projects: ProjectListItem[];
}

export interface ProjectListItem {
  blobName: string;
  name: string;
  updatedAt: string;
  id: string;
}

export interface LoadProjectResponse {
  project: Project;
}
