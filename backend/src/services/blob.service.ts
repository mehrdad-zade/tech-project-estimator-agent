import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';
import type {
  Project,
  ProjectListItem,
  SaveProjectResponse,
} from '../types/index';

// ─── Azure container name validation ─────────────────────────────────────────
// Rules: 3–63 chars, lowercase letters/digits/hyphens only,
//        must start and end with a letter or digit, no consecutive hyphens.
// Ref:   https://learn.microsoft.com/azure/storage/blobs/storage-blobs-introduction#containers

function validateContainerName(name: string): void {
  const errors: string[] = [];

  if (name.length < 3 || name.length > 63) {
    errors.push(`• Length must be 3–63 characters (got ${name.length}).`);
  }
  if (!/^[a-z0-9]/.test(name)) {
    errors.push('• Must start with a lowercase letter or digit.');
  }
  if (!/[a-z0-9]$/.test(name)) {
    errors.push('• Must end with a lowercase letter or digit.');
  }
  if (/[^a-z0-9-]/.test(name)) {
    errors.push('• Only lowercase letters (a–z), digits (0–9), and hyphens (-) are allowed. No uppercase, spaces, or special characters.');
  }
  if (/--/.test(name)) {
    errors.push('• Consecutive hyphens (--) are not allowed.');
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid Azure Blob container name: "${name}"\n\n` +
      errors.join('\n') +
      '\n\nFix AZURE_STORAGE_CONTAINER_NAME in backend/.env.\n' +
      'Valid examples: estimates, estimate-projects, my-app-data'
    );
  }
}

// ─── Blob name helpers ────────────────────────────────────────────────────────

/**
 * Converts a project name into a URL/blob-safe slug.
 * e.g. "My Project! 2024" → "my-project-2024"
 */
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')   // replace non-alphanumeric runs with -
    .replace(/^-+|-+$/g, '')       // strip leading/trailing hyphens
    .slice(0, 50)                  // cap length to leave room for the id suffix
    || 'project';                  // fallback if name becomes empty
}

/**
 * Derives the blob filename for a project.
 * - If the project already has a blobName (re-save), keep it so we overwrite in place.
 * - Otherwise generate "<slug>-<shortId>.md" (e.g. "test2-70aa5729.md").
 */
function toBlobName(project: Project): string {
  if (project.blobName) return project.blobName;
  const slug = toSlug(project.name);
  // e.g. "2026-02-24T21-05-33" (colons replaced so it's safe in blob paths)
  const ts = new Date(project.createdAt)
    .toISOString()
    .slice(0, 19)
    .replace(/:/g, '-');
  return `${slug}-${ts}.md`;
}
/**
 * Strips non-ASCII and control characters from a string so it is safe
 * to use as an Azure Blob metadata value (HTTP header value).
 */
function sanitiseMeta(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, '').slice(0, 256);
}

function getContainerClient(): ContainerClient {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME ?? 'estimate-projects';

  if (!connectionString) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING environment variable is not set.');
  }

  validateContainerName(containerName);

  const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
  return blobServiceClient.getContainerClient(containerName);
}

async function ensureContainerExists(containerClient: ContainerClient): Promise<void> {
  try {
    await containerClient.createIfNotExists(); // defaults to private
  } catch (err: unknown) {
    // If the credential doesn't have container-management permissions (e.g. a
    // container-scoped SAS token), createIfNotExists throws 403/AuthorizationPermissionMismatch.
    // In that case the container must already exist — swallow the error and continue.
    const code = (err as { code?: string; statusCode?: number })?.code ?? '';
    const status = (err as { statusCode?: number })?.statusCode ?? 0;
    if (status === 403 || code === 'AuthorizationPermissionMismatch' || code === 'AuthorizationResourceTypeMismatch') {
      return;
    }
    throw err;
  }
}

export async function saveProject(project: Project): Promise<SaveProjectResponse> {
  try {
    const containerClient = getContainerClient();
    await ensureContainerExists(containerClient);

    const blobName = toBlobName(project);
    const content = serializeProjectToMarkdown(project);

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.upload(content, Buffer.byteLength(content, 'utf8'), {
      blobHTTPHeaders: { blobContentType: 'text/markdown; charset=utf-8' },
      metadata: {
        projectId:   sanitiseMeta(project.id),
        projectName: sanitiseMeta(project.name),
        updatedAt:   sanitiseMeta(project.updatedAt),
      },
    });

    return { blobName, url: blockBlobClient.url };
  } catch (err) {
    console.error('[saveProject] Error uploading to blob:', err);
    throw err;
  }
}

export async function listProjects(): Promise<ProjectListItem[]> {
  const containerClient = getContainerClient();
  await ensureContainerExists(containerClient);

  const projects: ProjectListItem[] = [];

  for await (const blob of containerClient.listBlobsFlat({ includeMetadata: true })) {
    if (blob.name.endsWith('.md')) {
      projects.push({
        blobName: blob.name,
        name: blob.metadata?.projectname ?? blob.name,
        updatedAt: blob.metadata?.updatedat ?? blob.properties.lastModified?.toISOString() ?? '',
        id: blob.metadata?.projectid ?? blob.name.replace('.md', ''),
      });
    }
  }

  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function loadProject(blobName: string): Promise<Project> {
  const containerClient = getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  const downloadResponse = await blockBlobClient.download(0);
  const content = await streamToString(downloadResponse.readableStreamBody);

  return deserializeProjectFromMarkdown(content);
}

export async function deleteProject(blobName: string): Promise<void> {
  const containerClient = getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.deleteIfExists();
}

// ─── Markdown serialization ───────────────────────────────────────────────────

function serializeProjectToMarkdown(project: Project): string {
  const frontmatter = [
    `---`,
    `id: ${project.id}`,
    `name: ${project.name}`,
    `description: ${project.description}`,
    `createdAt: ${project.createdAt}`,
    `updatedAt: ${project.updatedAt}`,
    `---`,
  ].join('\n');

  // Use the user-edited markdownDoc as the human-readable body when present.
  // Always append a JSON block so the full project can be round-tripped on load.
  const body = project.markdownDoc?.trim() || `# ${project.name}`;

  const jsonBlock = [
    ``,
    `<!-- project-data: do not edit below this line -->`,
    `\`\`\`json`,
    JSON.stringify(project, null, 2),
    `\`\`\``,
  ].join('\n');

  return `${frontmatter}\n\n${body}\n${jsonBlock}\n`;
}

function deserializeProjectFromMarkdown(content: string): Project {
  const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
  if (!jsonMatch) {
    throw new Error('Invalid project file format: JSON block not found.');
  }
  return JSON.parse(jsonMatch[1]) as Project;
}

async function streamToString(
  readableStream: NodeJS.ReadableStream | undefined
): Promise<string> {
  if (!readableStream) return '';
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    readableStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    readableStream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    readableStream.on('error', reject);
  });
}

export async function checkBlobHealth(): Promise<{ status: 'ok' | 'error'; message?: string; details?: any }> {
  try {
    const containerClient = getContainerClient();
    // Try to list blobs with max 1 result to verify read access
    const iterator = containerClient.listBlobsFlat().byPage({ maxPageSize: 1 });
    await iterator.next();
    return { status: 'ok' };
  } catch (err: any) {
    return { 
      status: 'error', 
      message: err.message,
      details: {
        code: err.code,
        statusCode: err.statusCode
      }
    };
  }
}
