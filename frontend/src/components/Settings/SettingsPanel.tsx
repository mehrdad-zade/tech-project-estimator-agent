import { Settings, CheckCircle, BookOpen, Database, RotateCcw } from 'lucide-react';
import { useState, useEffect } from 'react';
import { SectionTitle, Card, Button } from '../common/ui';
import { checkHealth, checkBlobHealth } from '../../services/api.service';
import { useProjectStore } from '../../store/projectStore';
import type { LLMInstructions } from '../../types';
import { DEFAULT_LLM_INSTRUCTIONS } from '../../types';
import toast from 'react-hot-toast';

export function SettingsPanel() {
  const [backendStatus, setBackendStatus] = useState<'unknown' | 'ok' | 'error'>('unknown');
  const [blobStatus, setBlobStatus] = useState<'unknown' | 'ok' | 'error'>('unknown');
  const [blobError, setBlobError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const { project, setLLMInstructions } = useProjectStore();

  const llm = project.llmInstructions;

  const SECTIONS: { key: keyof LLMInstructions; label: string; hint: string }[] = [
    { key: 'chat', label: 'Chat', hint: 'Instructions for how the AI should conduct the conversation and ask clarifying questions.' },
    { key: 'architecture', label: 'Architecture', hint: 'Instructions for the architecture diagram (style, depth, preferred cloud, diagram type).' },
    { key: 'deliverables', label: 'Deliverables', hint: 'Instructions for how deliverables should be categorised and described.' },
    { key: 'tasks', label: 'Tasks', hint: 'Instructions for task breakdown granularity and hour estimation approach.' },
    { key: 'estimates', label: 'Estimates', hint: 'Instructions for effort estimation methodology and QA/BA/PM hour ratios.' },
    { key: 'assumptions', label: 'Assumptions', hint: 'Instructions for what types of assumptions should always be listed.' },
    { key: 'markdown', label: 'Markdown', hint: 'Instructions for the final document format, tone, and sections to include.' },
  ];

  const testBackend = async () => {
    setChecking(true);
    setBlobError(null);
    try {
      await checkHealth();
      setBackendStatus('ok');
      
      // If backend is reachable, check blob storage
      try {
        const blobRes = await checkBlobHealth();
        if (blobRes.status === 'ok') {
          setBlobStatus('ok');
          toast.success('Backend and Blob Storage are reachable');
        } else {
          setBlobStatus('error');
          setBlobError(blobRes.message || 'Unknown error');
          toast.error('Blob Storage error');
        }
      } catch (err) {
        setBlobStatus('error');
        setBlobError(err instanceof Error ? err.message : String(err));
        toast.error('Blob Storage check failed');
      }
    } catch {
      setBackendStatus('error');
      setBlobStatus('unknown');
      toast.error('Backend unreachable');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    testBackend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col h-full p-5 gap-6 overflow-y-auto max-w-2xl">
      <SectionTitle icon={<Settings size={20} />} title="Settings" />

      {/* Backend Status */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <CheckCircle size={16} className="text-brand-400" />
            System Status
          </h3>
          <Button variant="ghost" size="sm" loading={checking} onClick={testBackend}>
            Test Connections
          </Button>
        </div>
        
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg border border-gray-700/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-800 rounded-md">
                <Settings size={16} className="text-gray-400" />
              </div>
              <div>
                <div className="text-sm font-medium text-gray-200">Backend API</div>
                <div className="text-xs text-gray-500">Core services and LLM integration</div>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                backendStatus === 'ok'
                  ? 'bg-green-900/40 text-green-300 border border-green-800/50'
                  : backendStatus === 'error'
                  ? 'bg-red-900/40 text-red-300 border border-red-800/50'
                  : 'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendStatus === 'ok'
                    ? 'bg-green-400'
                    : backendStatus === 'error'
                    ? 'bg-red-400'
                    : 'bg-gray-600'
                }`}
              />
              {backendStatus === 'ok' ? 'Connected' : backendStatus === 'error' ? 'Unreachable' : 'Checking…'}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg border border-gray-700/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-800 rounded-md">
                <Database size={16} className="text-gray-400" />
              </div>
              <div>
                <div className="text-sm font-medium text-gray-200">Azure Blob Storage</div>
                <div className="text-xs text-gray-500">Project persistence and SAS token</div>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                blobStatus === 'ok'
                  ? 'bg-green-900/40 text-green-300 border border-green-800/50'
                  : blobStatus === 'error'
                  ? 'bg-red-900/40 text-red-300 border border-red-800/50'
                  : 'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  blobStatus === 'ok'
                    ? 'bg-green-400'
                    : blobStatus === 'error'
                    ? 'bg-red-400'
                    : 'bg-gray-600'
                }`}
              />
              {blobStatus === 'ok' ? 'Connected' : blobStatus === 'error' ? 'Error' : 'Checking…'}
            </span>
          </div>
          
          {blobStatus === 'error' && blobError && (
            <div className="mt-1 p-3 bg-red-900/20 border border-red-800/50 rounded-lg text-xs text-red-400">
              <p className="font-semibold mb-1">Blob Storage Connection Failed</p>
              <p className="opacity-80">{blobError}</p>
              {blobError.includes('Signature') || blobError.includes('Authentication') ? (
                <p className="mt-2 text-red-300">
                  <strong>Hint:</strong> Your SAS token may have expired or lacks the correct permissions. 
                  Ensure it has <code className="bg-red-950 px-1 rounded">srt=sco</code> and is not expired.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </Card>

      {/* LLM Instructions per Section */}
      <Card>
        <div className="flex items-start justify-between mb-1">
          <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
            <BookOpen size={16} className="text-brand-400" />
            LLM Instructions per Section
          </h3>
          <button
            onClick={() => {
              setLLMInstructions({ ...DEFAULT_LLM_INSTRUCTIONS });
              toast.success('Instructions reset to defaults');
            }}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
            title="Reset all instructions to built-in defaults"
          >
            <RotateCcw size={11} />
            Reset to defaults
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
          Each new project starts with these pre-filled instructions. Edit them per-project to fine-tune how the AI generates each section.
        </p>
        <div className="flex flex-col gap-5">
          {SECTIONS.map(({ key, label, hint }) => (
            <div key={key}>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-gray-300">{label}</label>
                <button
                  onClick={() => setLLMInstructions({ [key]: DEFAULT_LLM_INSTRUCTIONS[key] })}
                  className="text-xs text-gray-600 hover:text-gray-400 flex items-center gap-1 transition-colors"
                  title={`Reset ${label} to default`}
                >
                  <RotateCcw size={10} />
                  reset
                </button>
              </div>
              <p className="text-xs text-gray-600 mb-1.5">{hint}</p>
              <textarea
                value={llm[key]}
                onChange={(e) => setLLMInstructions({ [key]: e.target.value })}
                rows={key === 'architecture' ? 18 : key === 'assumptions' ? 6 : 4}
                placeholder={`Instructions for ${label.toLowerCase()}…`}
                className="w-full resize-y bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 leading-relaxed font-mono"
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
