import { useState, useRef, useCallback } from 'react';
import { FileText, Code2, Eye, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useProjectStore } from '../../store/projectStore';
import { MermaidDiagram } from '../Architecture/MermaidDiagram';

type Tab = 'raw' | 'preview';

// ── PDF export via print window ───────────────────────────────────────────────
const PDF_PRINT_STYLES = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; color: #111; font-family: 'Segoe UI', system-ui, Arial, sans-serif; font-size: 13px; line-height: 1.7; }
  body { padding: 32px 48px; max-width: 960px; margin: 0 auto; }
  h1 { font-size: 1.9em; font-weight: 700; color: #111; border-bottom: 3px solid #4f46e5; padding-bottom: 8px; margin: 24px 0 16px; }
  h2 { font-size: 1.35em; font-weight: 700; color: #1e1b4b; border-bottom: 1px solid #c7d2fe; padding-bottom: 5px; margin: 28px 0 12px; page-break-after: avoid; }
  h3 { font-size: 1.05em; font-weight: 600; color: #312e81; margin: 18px 0 8px; page-break-after: avoid; }
  p { margin: 8px 0; }
  ul, ol { padding-left: 22px; margin: 8px 0; }
  li { margin: 3px 0; }
  a { color: #4f46e5; }
  strong { font-weight: 700; color: #111; }
  em { font-style: italic; }
  blockquote { border-left: 3px solid #c7d2fe; padding: 4px 12px; color: #555; margin: 8px 0; font-style: italic; background: #f5f5ff; border-radius: 0 4px 4px 0; }
  hr { border: none; border-top: 1px solid #e0e0e0; margin: 24px 0; }
  pre, code { font-family: 'Consolas', 'Courier New', monospace; font-size: 0.85em; }
  code:not(pre code) { background: #f3f4f6; color: #1e1b4b; padding: 1px 5px; border-radius: 4px; }
  pre { background: #f3f4f6; color: #1e1b4b; padding: 14px 18px; border-radius: 8px; overflow: auto; margin: 10px 0; white-space: pre-wrap; word-break: break-word; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 0.9em; page-break-inside: avoid; }
  thead th { background: #4f46e5; color: #fff; font-weight: 600; text-align: left; padding: 7px 12px; letter-spacing: 0.03em; text-transform: uppercase; font-size: 0.8em; }
  tbody tr:nth-child(even) { background: #f5f5ff; }
  tbody tr:nth-child(odd) { background: #fff; }
  tbody td { padding: 6px 12px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  .mermaid-wrapper { background: #1f2937; border-radius: 10px; padding: 20px; margin: 16px 0; text-align: center; page-break-inside: avoid; }
  .mermaid-wrapper svg { max-width: 100%; height: auto; }
  .mermaid-content { display: flex; justify-content: center; }
  @media print {
    body { padding: 16px 24px; }
    h1, h2 { page-break-after: avoid; }
    table { page-break-inside: avoid; }
    .mermaid-wrapper { page-break-inside: avoid; }
  }
`;

function downloadAsPdf(projectName: string, previewEl: HTMLElement | null) {
  if (!previewEl) return;

  // Clone the rendered preview DOM (Mermaid SVGs are already inline)
  const clone = previewEl.cloneNode(true) as HTMLElement;

  // Wrap any .mermaid-content divs in a styled wrapper so they print dark
  clone.querySelectorAll<HTMLElement>('.mermaid-content').forEach((el) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'mermaid-wrapper';
    el.parentNode?.insertBefore(wrapper, el);
    wrapper.appendChild(el);
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${projectName} — Estimate</title>
  <style>${PDF_PRINT_STYLES}</style>
</head>
<body>${clone.innerHTML}</body>
</html>`;

  const win = window.open('', '_blank', 'width=1000,height=800');
  if (!win) {
    alert('Pop-up blocked. Please allow pop-ups for this site to download PDF.');
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  // Give Tailwind/fonts a moment then trigger print (Save as PDF)
  setTimeout(() => {
    win.print();
    // Don't auto-close — let user complete the print dialog
  }, 400);
}

// ── Custom ReactMarkdown renderer for ```mermaid blocks ────────────────────────
function MermaidCodeBlock({ children }: { children?: string }) {
  const source = String(children ?? '').replace(/\n$/, '');
  return <MermaidDiagram source={source} />;
}

export function MarkdownPanel() {
  const { project, setMarkdownDoc } = useProjectStore();
  const [activeTab, setActiveTab] = useState<Tab>('preview');
  const [isDownloading, setIsDownloading] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = useCallback(async () => {
    if (!project.markdownDoc) return;
    setIsDownloading(true);
    // Brief delay to ensure any in-flight Mermaid renders finish
    await new Promise((r) => setTimeout(r, 200));
    downloadAsPdf(project.name || 'Project', previewRef.current);
    setIsDownloading(false);
  }, [project.name, project.markdownDoc]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Panel header */}
      <div className="flex-shrink-0 px-4 py-0 bg-gray-900 border-b border-gray-800 flex items-center gap-2">
        <FileText size={13} className="text-gray-500 flex-shrink-0" />

        {/* Tabs */}
        <div className="flex items-end h-full">
          <button
            onClick={() => setActiveTab('raw')}
            className={`flex items-center gap-1 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'raw'
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <Code2 size={11} />
            Raw
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'preview'
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <Eye size={11} />
            Preview
          </button>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {project.blobName && (
            <span className="text-xs text-gray-600 font-mono truncate max-w-[200px]">
              {project.blobName}
            </span>
          )}
          {project.markdownDoc && (
            <button
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              title="Download PDF"
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download size={12} />
              {isDownloading ? 'Preparing…' : 'PDF'}
            </button>
          )}
        </div>
      </div>

      {/* Raw — editable textarea */}
      {activeTab === 'raw' && (
        <textarea
          value={project.markdownDoc ?? ''}
          onChange={(e) => setMarkdownDoc(e.target.value)}
          className="flex-1 resize-none bg-gray-950 text-gray-300 text-xs font-mono p-5 focus:outline-none leading-relaxed placeholder-gray-700"
          spellCheck={false}
          placeholder={`# Project Name\n\nStart a conversation in Chat to generate your project document…`}
        />
      )}

      {/* Preview — rendered markdown with Mermaid diagram support */}
      {activeTab === 'preview' && (
        <div className="flex-1 overflow-y-auto bg-gray-950 px-8 py-6">
          {project.markdownDoc ? (
            <div ref={previewRef} className="prose-dark max-w-3xl mx-auto">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ className, children, ...rest }) {
                    const lang = /language-(\w+)/.exec(className ?? '')?.[1];
                    if (lang === 'mermaid') {
                      return <MermaidCodeBlock>{String(children)}</MermaidCodeBlock>;
                    }
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    return <code className={className} {...(rest as any)}>{children}</code>;
                  },
                }}
              >
                {project.markdownDoc}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="text-gray-600 text-sm italic mt-10 text-center">
              Start a conversation in the Chat tab to generate your project document.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
