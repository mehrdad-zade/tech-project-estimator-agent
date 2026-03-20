import { useState, useRef, useEffect } from 'react';
import {
  Brain,
  Save,
  FolderOpen,
  Plus,
  CheckSquare,
  BarChart3,
  Layers,
  MessageSquare,
  Network,
  Settings,
  Loader2,
  X,
  Check,
  FilePlus,
  Clock,
  ChevronLeft,
  ChevronRight,
  FileText,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useProjectStore } from './store/projectStore';
import { useProjects } from './hooks/useProjects';
import { useAutoSave } from './hooks/useAutoSave';
import { ChatPanel } from './components/Chat/ChatPanel';
import { ArchitecturePanel } from './components/Architecture/ArchitecturePanel';
import { DeliverablesPanel } from './components/Deliverables/DeliverablesPanel';
import { TasksPanel } from './components/Tasks/TasksPanel';
import { EffortEstimatesPanel } from './components/EffortEstimates/EffortEstimatesPanel';
import { SettingsPanel } from './components/Settings/SettingsPanel';
import { MarkdownPanel } from './components/Markdown/MarkdownPanel';
import { cn } from './components/common/ui';
import type { TabId } from './types';

// ─── Tab config ───────────────────────────────────────────────────────────────

interface TabConfig {
  id: TabId;
  label: string;
  Icon: LucideIcon;
  badge?: (c: TabCounts) => number | undefined;
}

interface TabCounts {
  messages: number;
  deliverables: number;
  tasks: number;
  estimates: number;
}

const TABS: TabConfig[] = [
  { id: 'chat', label: 'Chat', Icon: MessageSquare, badge: (c) => c.messages || undefined },
  { id: 'architecture', label: 'Architecture', Icon: Network },
  { id: 'deliverables', label: 'Deliverables', Icon: Layers, badge: (c) => c.deliverables || undefined },
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare, badge: (c) => c.tasks || undefined },
  { id: 'estimates', label: 'Estimates', Icon: BarChart3, badge: (c) => c.estimates || undefined },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

// ─── Reusable header button ───────────────────────────────────────────────────

function HeaderBtn({
  icon,
  children,
  className,
  ...props
}: { icon: React.ReactNode; children?: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        'flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-gray-100',
        'px-2.5 py-1.5 rounded-lg hover:bg-gray-800 transition-colors select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
    >
      {icon}
      {children && <span className="hidden sm:inline">{children}</span>}
    </button>
  );
}

// ─── Inline name input (New Project / Save As) ────────────────────────────────

function InlineInput({
  placeholder,
  defaultValue = '',
  onConfirm,
  onCancel,
}: {
  placeholder: string;
  defaultValue?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  return (
    <div className="flex items-center gap-1">
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onConfirm(value.trim());
          if (e.key === 'Escape') onCancel();
        }}
        placeholder={placeholder}
        className="text-xs bg-gray-800 border border-gray-700 rounded-lg px-2.5 py-1.5 text-gray-100 focus:outline-none focus:ring-1 focus:ring-brand-500 w-40"
      />
      <button
        onClick={() => onConfirm(value.trim())}
        className="p-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white transition-colors"
      >
        <Check size={12} />
      </button>
      <button
        onClick={onCancel}
        className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-500 transition-colors"
      >
        <X size={12} />
      </button>
    </div>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────

function Header() {
  const { project } = useProjectStore();
  const {
    projectList,
    isLoadingList,
    refetchList,
    handleSave,
    handleSaveAs,
    handleLoad,
    handleDelete,
    handleNew,
    isSaving,
    isLoading,
  } = useProjects();

  const [mode, setMode] = useState<'idle' | 'new' | 'saveAs'>('idle');
  const [loadOpen, setLoadOpen] = useState(false);
  const loadRef = useRef<HTMLDivElement>(null);

  // Fetch project list when load dropdown opens; close on outside click
  useEffect(() => {
    if (!loadOpen) return;
    refetchList();
    const handler = (e: MouseEvent) => {
      if (loadRef.current && !loadRef.current.contains(e.target as Node)) {
        setLoadOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [loadOpen, refetchList]);

  return (
    <header className="flex-shrink-0 bg-gray-900 border-b border-gray-800 px-4 py-2 flex items-center gap-3 min-h-[44px]">
      {/* Logo + title */}
      <div className="flex items-center gap-2.5 flex-shrink-0">
        <div className="flex items-center justify-center h-7 w-7 rounded-lg bg-brand-600">
          <Brain size={14} className="text-white" />
        </div>
        <span className="text-sm font-bold text-gray-100">Estimate Agent</span>
      </div>

      {/* Separator + project name */}
      <div className="h-4 w-px bg-gray-700 flex-shrink-0" />
      <span
        className="text-sm font-medium text-brand-300 max-w-[200px] truncate flex-shrink-0"
        title={project.name}
      >
        {project.name}
      </span>

      <div className="flex-1" />

      {/* Controls */}
      <div className="flex items-center gap-1">
        {/* New Project */}
        {mode === 'new' ? (
          <InlineInput
            placeholder="Project name…"
            onConfirm={(name) => { handleNew(name || 'New Project'); setMode('idle'); }}
            onCancel={() => setMode('idle')}
          />
        ) : (
          <HeaderBtn icon={<Plus size={13} />} onClick={() => setMode('new')}>
            New Project
          </HeaderBtn>
        )}

        {/* Save */}
        <HeaderBtn
          icon={isSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          onClick={handleSave}
          disabled={isSaving}
        >
          Save
        </HeaderBtn>

        {/* Save As */}
        {mode === 'saveAs' ? (
          <InlineInput
            placeholder="New name…"
            defaultValue={project.name}
            onConfirm={(name) => { if (name) handleSaveAs(name); setMode('idle'); }}
            onCancel={() => setMode('idle')}
          />
        ) : (
          <HeaderBtn icon={<FilePlus size={13} />} onClick={() => setMode('saveAs')}>
            Save As
          </HeaderBtn>
        )}

        {/* Load */}
        <div className="relative" ref={loadRef}>
          <HeaderBtn
            icon={<FolderOpen size={13} />}
            onClick={() => setLoadOpen((o) => !o)}
            className={loadOpen ? 'bg-gray-800 text-gray-100' : ''}
          >
            Load
          </HeaderBtn>

          {loadOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-80 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
              <div className="px-3 py-2.5 border-b border-gray-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-300">Load Project</span>
                {isLoadingList && <Loader2 size={12} className="text-gray-500 animate-spin" />}
              </div>
              <div className="max-h-72 overflow-y-auto">
                {isLoadingList ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-gray-600 text-xs">
                    <Loader2 size={14} className="animate-spin" />
                    Fetching projects…
                  </div>
                ) : projectList.length === 0 ? (
                  <p className="py-8 text-center text-xs text-gray-600">No saved projects found</p>
                ) : (
                  projectList.map((p) => (
                    <div
                      key={p.id}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2.5 hover:bg-gray-800 transition-colors group',
                        'border-b border-gray-800/50 last:border-0',
                        project.id === p.id && 'bg-brand-900/30'
                      )}
                    >
                      <button
                        disabled={isLoading}
                        onClick={() => { handleLoad(p.blobName.replace('.md', '')); setLoadOpen(false); }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-xs font-medium text-gray-200 truncate">{p.name}</div>
                        <div className="flex items-center gap-1 text-xs text-gray-600 mt-0.5">
                          <Clock size={10} />
                          <span>{new Date(p.updatedAt).toLocaleString()}</span>
                        </div>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Are you sure you want to delete "${p.name}"?`)) {
                            handleDelete(p.blobName.replace('.md', ''));
                          }
                        }}
                        className="p-1.5 rounded hover:bg-red-900/40 text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                        title="Delete Project"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ─── Tab bar ──────────────────────────────────────────────────────────────────

function TabBar() {
  const { activeTab, setActiveTab, project } = useProjectStore();

  const counts: TabCounts = {
    messages: project.messages.length,
    deliverables: project.deliverables.length,
    tasks: project.tasks.length,
    estimates: project.estimates.length,
  };

  return (
    <nav className="flex-shrink-0 bg-gray-900 border-b border-gray-800">
      <div className="flex overflow-x-auto no-scrollbar">
        {TABS.map(({ id, label, Icon, badge }) => {
          const count = badge?.(counts);
          const isActive = activeTab === id;

          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                'flex items-center gap-2 px-4 py-3 text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0',
                'focus:outline-none focus:ring-inset focus:ring-1 focus:ring-brand-500',
                isActive
                  ? 'text-brand-300 border-b-2 border-brand-500'
                  : 'text-gray-500 hover:text-gray-300 border-b-2 border-transparent'
              )}
            >
              <Icon size={14} />
              <span>{label}</span>
              {count !== undefined && count > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-xs bg-brand-900/80 text-brand-300 border border-brand-800/60 leading-none">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// ─── Panel content ────────────────────────────────────────────────────────────

function PanelContent() {
  const { activeTab } = useProjectStore();

  const panels: Record<TabId, React.ReactNode> = {
    chat: <ChatPanel />,
    architecture: <ArchitecturePanel />,
    deliverables: <DeliverablesPanel />,
    tasks: <TasksPanel />,
    estimates: <EffortEstimatesPanel />,
    settings: <SettingsPanel />,
  };

  return (
    <main className="flex-1 min-h-0 animate-fade-in">
      {panels[activeTab]}
    </main>
  );
}

// ─── App root ─────────────────────────────────────────────────────────────────

export default function App() {
  useAutoSave();

  const [mdOpen, setMdOpen] = useState<boolean>(
    () => localStorage.getItem('md-drawer') !== 'closed'
  );

  const toggleMd = () => {
    setMdOpen((prev) => {
      const next = !prev;
      localStorage.setItem('md-drawer', next ? 'open' : 'closed');
      return next;
    });
  };

  return (
    <div className="h-screen flex flex-col bg-gray-950 overflow-hidden">
      <Header />

      {/* Body: left pane (tabs + content) | right pane (markdown drawer) */}
      <div className="flex flex-1 min-h-0">
        {/* Left — tabs + panels */}
        <div className="flex flex-col min-w-0 border-r border-gray-800" style={{ flex: '3 1 0' }}>
          <TabBar />
          <PanelContent />
        </div>

        {/* Right — collapsible markdown drawer */}
        {mdOpen ? (
          <div className="flex flex-col min-w-0 min-h-0 overflow-hidden border-l border-gray-800" style={{ flex: '2 1 0' }}>
            {/* Drawer header with collapse button */}
            <div className="flex-shrink-0 flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
                <FileText size={13} className="text-brand-400" />
                Markdown
              </div>
              <button
                onClick={toggleMd}
                title="Collapse markdown panel"
                className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            <MarkdownPanel />
          </div>
        ) : (
          /* Collapsed strip */
          <div className="flex-shrink-0 w-8 flex flex-col items-center border-l border-gray-800 bg-gray-900 pt-3 gap-2">
            <button
              onClick={toggleMd}
              title="Expand markdown panel"
              className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            {/* Rotated label */}
            <div
              className="text-xs font-semibold text-gray-600 select-none"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', letterSpacing: '0.1em' }}
            >
              MD
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

