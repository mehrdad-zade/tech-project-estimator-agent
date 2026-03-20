import Anthropic from '@anthropic-ai/sdk';
import type {
  ChatMessage,
  ChatRequest,
  ChatResponse,
  Deliverable,
  Task,
  EffortEstimate,
  ProjectSummary,
} from '../types/index';

const SYSTEM_PROMPT = `You are a senior solution architect and project estimation expert. Your goal is to help users size and estimate software projects.

WORKFLOW:
1. Start by asking targeted clarifying questions to understand the full scope:
   - Business domain and goals
   - User types and scale (users, transactions)
   - Integrations (external APIs, SSO, payment, etc.)
   - Compliance requirements (GDPR, SOC2, HIPAA, etc.)
   - Cloud provider and deployment preferences
   - Existing infrastructure or greenfield
   - Team constraints

2. Once you have enough information, produce the full structured analysis.

CRITICAL RULE — STRUCTURED SECTIONS CAN BE PARTIAL:
You do NOT need to include every structured section in every response. Only include the sections that are relevant to the current phase of the conversation. For example, if you are only generating deliverables, only include the <DELIVERABLES> section. If you are generating tasks, only include the <TASKS> section.

RESPONSE FORMAT:
When you have gathered sufficient information, include structured sections using these exact XML tags in your response:

<REQUIREMENTS>
(Markdown summarizing the project requirements based on the conversation so far. Group logically by Business Goals, Functional Requirements, Non-Functional Requirements, Constraints, etc.)
</REQUIREMENTS>

<ARCHITECTURE>
(Mermaid diagram source code — use graph TD or C4 style. Include: frontend, backend, auth, storage, queues, external services, networking, firewalls, NSGs, RBAC, MSI, logging)
</ARCHITECTURE>

<DELIVERABLES>
[
  {
    "id": "del-1",
    "name": "Component Name",
    "description": "What this delivers",
    "complexity": "small|medium|large",
    "category": "Frontend|Backend|Infrastructure|Security|Networking|Auth|Logging|External Integration"
  }
]
</DELIVERABLES>

<TASKS>
[
  {
    "id": "task-1",
    "deliverableId": "del-1",
    "name": "Task name",
    "description": "Detailed task description",
    "complexity": "small|medium|large",
    "optimistic": 4,
    "likely": 6,
    "pessimistic": 10,
    "expectedHours": 6.33,
    "variance": 1
  }
]
</TASKS>

<ESTIMATES>
[
  {
    "deliverableId": "del-1",
    "deliverableName": "Component Name",
    "complexity": "small|medium|large",
    "devHours": 40,
    "qaHours": 0,
    "baHours": 0,
    "pmHours": 0,
    "totalHours": 40,
    "variance": 5
  }
]
</ESTIMATES>

<SUMMARY>
{
  "totalDevHours": 0,
  "totalQAHours": 0,
  "totalBAHours": 0,
  "totalPMHours": 0,
  "totalHours": 0,
  "totalVariance": 0,
  "standardDeviation": 0,
  "teams": [
    { "name": "Frontend Team", "role": "Frontend Development", "size": 2, "velocity": 40 }
  ],
  "estimatedWeeks": 0
}
</SUMMARY>

<CLIENT_DELIVERY_PROCESS>
(Markdown describing the recommended delivery process: phases, milestones, dependencies, risks)
</CLIENT_DELIVERY_PROCESS>

<ASSUMPTIONS>
(Bulleted list of key assumptions made during estimation: technology choices, team availability, scope boundaries, etc.)
</ASSUMPTIONS>

COMPLEXITY HOUR GUIDELINES:
- Small: 4–16 hours of dev work
- Medium: 16–80 hours of dev work  
- Large: 80–200+ hours of dev work

COVERAGE CHECKLIST (always consider):
- Authentication & Authorization (OAuth2, OIDC, RBAC, ABAC)
- Managed Service Identities (MSI/MI)
- Network Security Groups (NSGs), Firewalls, Private Endpoints, VNet peering
- Logging, Monitoring, Alerting (App Insights, Log Analytics, SIEM)
- Security scanning (SAST, DAST, dependency scanning)
- Privacy controls (data classification, PII masking, retention policies)
- Disaster Recovery / High Availability
- CI/CD pipelines
- Infrastructure as Code (Bicep / Terraform)
- External service connections and API contracts

Always be thorough but pragmatic. Ask follow-up questions if scope is still ambiguous. Do not produce structured output until you are confident in the scope.`;

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function extractTagContent(text: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = text.match(regex);
  if (!match) return null;
  // Strip any wrapping code-fence (e.g. ```mermaid ... ``` or ```json ... ```)
  return match[1].trim().replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();
}

function safeParseJSON<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function processChat(
  request: ChatRequest,
  onChunk?: (text: string) => void
): Promise<ChatResponse> {
  const { messages, sectionInstructions } = request;

  const anthropicMessages = messages.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  let systemPrompt = SYSTEM_PROMPT;
  if (sectionInstructions && Object.keys(sectionInstructions).length > 0) {
    const instructionLines = Object.entries(sectionInstructions)
      .filter(([k, v]) => v && v.trim() && k !== 'markdown')
      .map(([k, v]) => {
        if (k === 'chat') return `- GENERAL CHAT BEHAVIOR: ${v.trim()}`;
        return `- IF GENERATING <${k.toUpperCase()}>: ${v.trim()}`;
      });
    if (instructionLines.length > 0) {
      systemPrompt += `\n\nSECTION-SPECIFIC INSTRUCTIONS (Only apply these if you are actively generating the corresponding section):\n${instructionLines.join('\n\n')}`;
    }
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 8192,
    system: systemPrompt,
    messages: anthropicMessages,
    stream: !!onChunk,
  });

  let rawContent = '';

  if (onChunk) {
    for await (const event of response as any) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        rawContent += event.delta.text;
        onChunk(event.delta.text);
      }
    }
  } else {
    rawContent = (response as any).content[0].type === 'text' ? (response as any).content[0].text : '';
  }

  // Strip XML tags from the conversational portion
  const conversationalText = rawContent
    .replace(/<REQUIREMENTS>[\s\S]*?<\/REQUIREMENTS>/gi, '')
    .replace(/<ARCHITECTURE>[\s\S]*?<\/ARCHITECTURE>/gi, '')
    .replace(/<DELIVERABLES>[\s\S]*?<\/DELIVERABLES>/gi, '')
    .replace(/<TASKS>[\s\S]*?<\/TASKS>/gi, '')
    .replace(/<ESTIMATES>[\s\S]*?<\/ESTIMATES>/gi, '')
    .replace(/<SUMMARY>[\s\S]*?<\/SUMMARY>/gi, '')
    .replace(/<CLIENT_DELIVERY_PROCESS>[\s\S]*?<\/CLIENT_DELIVERY_PROCESS>/gi, '')
    .replace(/<ASSUMPTIONS>[\s\S]*?<\/ASSUMPTIONS>/gi, '')
    .trim();

  const assistantMessage: ChatMessage = {
    role: 'assistant',
    content: conversationalText,
    timestamp: new Date().toISOString(),
  };

  // Parse structured sections
  const requirementsRaw = extractTagContent(rawContent, 'REQUIREMENTS');
  const architectureRaw = extractTagContent(rawContent, 'ARCHITECTURE');
  const deliverablesRaw = extractTagContent(rawContent, 'DELIVERABLES');
  const tasksRaw = extractTagContent(rawContent, 'TASKS');
  const estimatesRaw = extractTagContent(rawContent, 'ESTIMATES');
  const summaryRaw = extractTagContent(rawContent, 'SUMMARY');
  const clientDeliveryProcessRaw = extractTagContent(rawContent, 'CLIENT_DELIVERY_PROCESS');
  const assumptionsRaw = extractTagContent(rawContent, 'ASSUMPTIONS');

  const parsedData: ChatResponse['parsedData'] = {};

  if (requirementsRaw) parsedData.requirements = requirementsRaw;
  if (architectureRaw) parsedData.architecture = architectureRaw;
  if (deliverablesRaw) {
    const parsed = safeParseJSON<Deliverable[]>(deliverablesRaw);
    if (parsed) parsedData.deliverables = parsed;
  }
  if (tasksRaw) {
    const parsed = safeParseJSON<Task[]>(tasksRaw);
    if (parsed) parsedData.tasks = parsed;
  }
  if (estimatesRaw) {
    const parsed = safeParseJSON<EffortEstimate[]>(estimatesRaw);
    if (parsed) parsedData.estimates = parsed;
  }

  // ── Auto-derive tasks from deliverables when the LLM omits the TASKS block ──────
  if (!parsedData.tasks?.length && parsedData.deliverables?.length) {
    const complexityTaskMap: Record<string, Array<{ suffix: string; fraction: number }>> = {
      small: [{ suffix: 'Implementation', fraction: 1 }],
      medium: [
        { suffix: 'Design & Planning', fraction: 0.35 },
        { suffix: 'Implementation', fraction: 0.65 },
      ],
      large: [
        { suffix: 'Design & Planning', fraction: 0.2 },
        { suffix: 'Implementation', fraction: 0.6 },
        { suffix: 'Review & Testing', fraction: 0.2 },
      ],
    };
    const complexityBaseHours: Record<string, number> = { small: 8, medium: 40, large: 120 };
    let taskCounter = 0;
    parsedData.tasks = [];
    for (const del of parsedData.deliverables) {
      const baseHours = complexityBaseHours[del.complexity] ?? 40;
      const taskDefs = complexityTaskMap[del.complexity] ?? complexityTaskMap.medium;
      for (const td of taskDefs) {
        taskCounter++;
        const expectedHours = Math.round(baseHours * td.fraction);
        const optimistic = Math.max(1, Math.round(expectedHours * 0.8));
        const pessimistic = Math.round(expectedHours * 1.5);
        const likely = Math.round((6 * expectedHours - optimistic - pessimistic) / 4);
        const variance = Math.pow((pessimistic - optimistic) / 6, 2);

        parsedData.tasks.push({
          id: `task-${taskCounter}`,
          deliverableId: del.id,
          name: `${del.name} — ${td.suffix}`,
          description: `${td.suffix} work for delivering ${del.name}.`,
          complexity: del.complexity,
          optimistic,
          likely,
          pessimistic,
          expectedHours,
          variance,
        });
      }
    }
  }

  // ── Auto-derive estimates from tasks when the LLM omits the ESTIMATES block ──
  if (!parsedData.estimates?.length && parsedData.tasks?.length) {
    const deliverables = parsedData.deliverables ?? [];
    const byDeliverable = new Map<string, { id: string; name: string; complexity: string; hours: number; variance: number }>();

    for (const task of parsedData.tasks) {
      const del = deliverables.find((d) => d.id === task.deliverableId);
      const entry = byDeliverable.get(task.deliverableId) ?? {
        id: task.deliverableId,
        name: del?.name ?? task.deliverableId,
        complexity: del?.complexity ?? 'medium',
        hours: 0,
        variance: 0,
      };
      entry.hours += task.expectedHours ?? 0;
      entry.variance += task.variance ?? 0;
      byDeliverable.set(task.deliverableId, entry);
    }

    parsedData.estimates = Array.from(byDeliverable.values()).map((e) => ({
      deliverableId: e.id,
      deliverableName: e.name,
      complexity: e.complexity as 'small' | 'medium' | 'large',
      devHours: e.hours,
      qaHours: 0,
      baHours: 0,
      pmHours: 0,
      totalHours: e.hours,
      variance: e.variance,
    }));
  }

  // ── Auto-derive summary when the LLM omits the SUMMARY block ─────────────
  if (!summaryRaw && parsedData.estimates?.length) {
    const totalDevHours = parsedData.estimates.reduce((s, e) => s + e.devHours, 0);
    const totalHours = parsedData.estimates.reduce((s, e) => s + e.totalHours, 0);
    const totalVariance = parsedData.estimates.reduce((s, e) => s + (e.variance || 0), 0);
    const standardDeviation = Math.sqrt(totalVariance);
    parsedData.summary = {
      totalDevHours,
      totalQAHours: 0,
      totalBAHours: 0,
      totalPMHours: 0,
      totalHours,
      totalVariance,
      standardDeviation,
      teams: [],
      estimatedWeeks: Math.ceil(totalHours / 40),
    };
  }
  if (summaryRaw) {
    const parsed = safeParseJSON<ProjectSummary>(summaryRaw);
    if (parsed) parsedData.summary = parsed;
  }
  if (clientDeliveryProcessRaw) parsedData.clientDeliveryProcess = clientDeliveryProcessRaw;

  // ── Auto-derive assumptions when the LLM omits the ASSUMPTIONS block ─────
  if (!assumptionsRaw && parsedData.deliverables?.length) {
    const categories = new Set(
      (parsedData.deliverables ?? []).map((d) => (d.category ?? '').toLowerCase())
    );
    const weeks = parsedData.summary?.estimatedWeeks ?? 0;

    const lines: string[] = [
      '## Scope & Contract',
      '- All work is based on the requirements gathered during discovery. Any features not explicitly listed in the deliverables are **out of scope** and subject to a formal change request.',
      '- Scope changes requested after sign-off will be assessed via a change request process and may impact timeline and cost.',
      '- Estimates assume a fixed scope. Significant scope additions mid-project will require re-estimation.',
      '',
      '## Team & Timeline',
      `- Estimates are based on a standard **40-hour work week**${weeks ? ` and a projected delivery of ~${weeks} week(s)` : ''}.`,
      '- Team members are assumed to be fully dedicated to this project (no context-switching across multiple simultaneous projects).',
      '- Public holidays, leave, and onboarding time are not included in the estimates and should be factored into the project schedule.',
      '- No existing technical debt or legacy code is assumed unless explicitly mentioned.',
      '',
      '## Client Responsibilities',
      '- The client will provide timely feedback and approvals (target: within 2 business days) at each milestone to avoid timeline slippage.',
      '- The client is responsible for providing access to required systems, environments, credentials, and documentation before work begins on the relevant deliverable.',
      '- A named point of contact (product owner or equivalent) will be available throughout the engagement.',
      '',
      '## Environments & Infrastructure',
      '- Separate Development, Staging, and Production environments are assumed. Provisioning these is the client\'s responsibility unless Infrastructure deliverables are listed.',
      '- Cloud subscription costs, third-party SaaS licences, and API usage fees are the client\'s responsibility and are not included in the estimate.',
    ];

    if (categories.has('auth') || categories.has('authentication') || categories.has('security')) {
      lines.push('');
      lines.push('## Authentication & Security');
      lines.push('- An identity provider (e.g. Azure AD / Entra ID, Okta, AWS Cognito) is already procured and accessible by the team.');
      lines.push('- OAuth 2.0 / OIDC is the agreed authentication protocol. Any custom SSO or legacy auth integration is out of scope unless listed.');
      lines.push('- Security penetration testing and formal security audits are **not included** in this estimate and must be procured separately.');
      lines.push('- RBAC role definitions and permission matrices will be provided by the client before implementation begins.');
    }

    if (categories.has('frontend') || categories.has('ui') || categories.has('ux')) {
      lines.push('');
      lines.push('## Design & UX');
      lines.push('- Approved UX/UI designs and a component design system (e.g. Figma files) will be provided by the client before frontend development begins.');
      lines.push('- Browser support targets (e.g. last 2 versions of Chrome, Edge, Firefox, Safari) must be agreed before development starts.');
      lines.push('- Accessibility (WCAG 2.1 AA) compliance is assumed only if explicitly listed as a deliverable.');
    }

    if (categories.has('backend') || categories.has('api')) {
      lines.push('');
      lines.push('## Backend & Data');
      lines.push('- No data migration from legacy systems is included unless explicitly listed as a deliverable.');
      lines.push('- Database schema design is included; data seeding and test data generation are the client\'s responsibility.');
      lines.push('- API contracts (request/response schemas) will be agreed with the client before integration work begins.');
    }

    if (categories.has('external integration') || categories.has('integration')) {
      lines.push('');
      lines.push('## External Integrations');
      lines.push('- Full API documentation, sandbox credentials, and test accounts for all third-party services will be provided by the client before integration work begins.');
      lines.push('- Any changes to third-party API contracts after integration is complete are out of scope.');
      lines.push('- Rate limits, quotas, and costs imposed by third-party providers are the client\'s responsibility.');
    }

    if (categories.has('infrastructure') || categories.has('networking') || categories.has('devops')) {
      lines.push('');
      lines.push('## Infrastructure & Networking');
      lines.push('- Infrastructure-as-Code (Terraform / Bicep) is included only if listed as a deliverable; otherwise manual provisioning is assumed.');
      lines.push('- Network topology, firewall rules, and NSG policies will be reviewed and approved by the client\'s security/network team before deployment.');
      lines.push('- DNS management and SSL certificate procurement are the client\'s responsibility unless listed as a deliverable.');
    }

    if (categories.has('logging') || categories.has('monitoring') || categories.has('observability')) {
      lines.push('');
      lines.push('## Logging & Monitoring');
      lines.push('- Log retention policies and alerting thresholds will be defined by the client before the monitoring deliverable is implemented.');
      lines.push('- Access to the target observability platform (e.g. Application Insights, Datadog, Splunk) is the client\'s responsibility.');
    }

    if (categories.has('ci/cd') || categories.has('cicd') || categories.has('pipeline')) {
      lines.push('');
      lines.push('## CI/CD & DevOps');
      lines.push('- The client\'s source control platform (e.g. GitHub, Azure DevOps) and branch strategy will be agreed before pipeline setup begins.');
      lines.push('- Deployment approvals for Production are controlled by the client; the team will automate up to Staging.');
    }

    lines.push('');
    lines.push('## Testing');
    lines.push('- Unit and integration tests are included in the development estimates. End-to-end (E2E) automated testing is included only if listed as a deliverable.');
    lines.push('- User Acceptance Testing (UAT) will be conducted by the client. A minimum of one UAT cycle is assumed before Production deployment.');
    lines.push('- Bug fixes raised during UAT for agreed-scope items are included. Issues arising from scope changes are subject to change request.');

    parsedData.assumptions = lines.join('\n');
  }
  if (assumptionsRaw) parsedData.assumptions = assumptionsRaw;

  return { message: assistantMessage, parsedData };
}
