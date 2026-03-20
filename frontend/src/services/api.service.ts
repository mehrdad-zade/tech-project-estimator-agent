import type {
  ChatMessage,
  Project,
  ProjectListItem,
  LLMInstructions,
} from '../types';

const BASE_URL = '/api';

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

// ─── Chat API ─────────────────────────────────────────────────────────────────

export interface ChatApiResponse {
  message: ChatMessage;
  parsedData?: {
    requirements?: string;
    architecture?: string;
    deliverables?: Project['deliverables'];
    tasks?: Project['tasks'];
    estimates?: Project['estimates'];
    summary?: Project['summary'];
    clientDeliveryProcess?: string;
    assumptions?: string;
  };
}

export async function sendChatMessage(
  projectId: string,
  messages: ChatMessage[],
  sectionInstructions?: LLMInstructions,
  onChunk?: (text: string) => void
): Promise<ChatApiResponse> {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId, messages, sectionInstructions }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let done = false;
  let buffer = '';

  while (!done) {
    const { value, done: readerDone } = await reader.read();
    done = readerDone;
    if (value) {
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const dataStr = line.slice(6);
          if (!dataStr.trim()) continue;
          try {
            const data = JSON.parse(dataStr);
            if (data.type === 'chunk' && onChunk) {
              onChunk(data.text);
            } else if (data.type === 'done') {
              return data.result;
            } else if (data.type === 'error') {
              throw new Error(data.message);
            }
          } catch (e) {
            // ignore parse errors for incomplete chunks
          }
        }
      }
    }
  }
  throw new Error('Stream ended without done event');
}

// ─── Blob / Projects API ──────────────────────────────────────────────────────

export async function listProjects(): Promise<ProjectListItem[]> {
  const res = await request<{ projects: ProjectListItem[] }>('/blob/projects');
  return res.projects;
}

export async function saveProject(project: Project): Promise<{ blobName: string; url: string }> {
  return request<{ blobName: string; url: string }>('/blob/projects', {
    method: 'POST',
    body: JSON.stringify({ project }),
  });
}

export async function loadProjectFromBlob(id: string): Promise<Project> {
  const res = await request<{ project: Project }>(`/blob/projects/${id}`);
  return res.project;
}

export async function deleteProjectFromBlob(id: string): Promise<void> {
  await request(`/blob/projects/${id}`, { method: 'DELETE' });
}

export async function checkHealth(): Promise<{ status: string }> {
  return request<{ status: string }>('/health');
}

export async function checkBlobHealth(): Promise<{ status: 'ok' | 'error'; message?: string; details?: any }> {
  return request<{ status: 'ok' | 'error'; message?: string; details?: any }>('/health/blob');
}
