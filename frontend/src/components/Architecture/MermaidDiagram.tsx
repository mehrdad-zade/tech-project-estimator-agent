import { useEffect, useRef, useState, Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { cn } from '../common/ui';

const MERMAID_CONFIG = {
  startOnLoad: false,
  theme: 'dark' as const,
  themeVariables: {
    darkMode: true,
    background: '#111827',
    primaryColor: '#4f46e5',
    primaryTextColor: '#f3f4f6',
    primaryBorderColor: '#6366f1',
    lineColor: '#6b7280',
    secondaryColor: '#1f2937',
    tertiaryColor: '#111827',
    nodeBorder: '#6366f1',
    clusterBkg: '#1f2937',
    titleColor: '#f3f4f6',
    edgeLabelBackground: '#111827',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  securityLevel: 'loose' as const,
  flowchart: { htmlLabels: true, curve: 'basis' },
};

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null;

function getMermaid(): Promise<typeof import('mermaid').default> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      const m = mod.default;
      m.initialize(MERMAID_CONFIG);
      return m;
    }).catch((err) => {
      mermaidPromise = null;
      throw err;
    });
  }
  return mermaidPromise;
}

// ─── Error Boundary ───────────────────────────────────────────────────────────

interface BoundaryState { error: string | null }

class MermaidErrorBoundary extends Component<{ children: ReactNode; source: string }, BoundaryState> {
  state: BoundaryState = { error: null };
  static getDerivedStateFromError(err: unknown): BoundaryState {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error('[MermaidDiagram] boundary caught:', err, info);
  }
  componentDidUpdate(prev: { source: string }) {
    if (prev.source !== this.props.source && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) return <MermaidErrorBox error={this.state.error} source={this.props.source} />;
    return this.props.children;
  }
}

function MermaidErrorBox({ error, source }: { error: string; source: string }) {
  return (
    <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-4 text-sm text-red-400">
      <p className="font-semibold mb-1">Diagram render error</p>
      <pre className="text-xs whitespace-pre-wrap opacity-80">{error}</pre>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-red-500 hover:text-red-400">View source</summary>
        <pre className="mt-2 text-xs text-gray-400 whitespace-pre-wrap font-mono">{source}</pre>
      </details>
    </div>
  );
}

// ─── Diagram component ────────────────────────────────────────────────────────

interface MermaidDiagramProps {
  source: string;
  className?: string;
}

function MermaidDiagramInner({ source, className }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!source.trim() || !containerRef.current) return;

    setError(null);
    setRendered(false);

    let cancelled = false;

    // In Mermaid v10, render(id, text) creates a temporary element in the DOM,
    // renders the SVG, and returns it. We don't need to create any scratch elements.
    // We just need to provide a unique ID so it doesn't conflict with anything.
    const id = `mermaid-${Math.random().toString(36).slice(2)}`;

    getMermaid()
      .then((m) => {
        // Strip any accidental backtick fences the LLM may have included
        const clean = source.trim()
          .replace(/^```[\w]*\n?/, '')
          .replace(/\n?```$/, '')
          .trim();
        return m.render(id, clean);
      })
      .then(({ svg }) => {
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
          setRendered(true);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [source]);

  if (error) return <MermaidErrorBox error={error} source={source} />;

  return (
    <div className={cn('relative overflow-auto bg-gray-800/30 rounded-xl p-4 min-h-48', className)}>
      {!rendered && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="text-gray-500 text-sm animate-pulse">Rendering diagram…</div>
        </div>
      )}
      {/* 
        CRITICAL: This div must remain completely empty in React's eyes. 
        If React puts children here (like a loading state), and we overwrite 
        innerHTML with Mermaid's SVG, React will throw "The object can not be found here" 
        when it tries to unmount the loading state.
      */}
      <div ref={containerRef} className="mermaid-content" />
    </div>
  );
}

export function MermaidDiagram(props: MermaidDiagramProps) {
  return (
    <MermaidErrorBoundary source={props.source}>
      <MermaidDiagramInner {...props} />
    </MermaidErrorBoundary>
  );
}


