import { useState } from 'react';
import { Network, Code } from 'lucide-react';
import { MermaidDiagram } from './MermaidDiagram';
import { SectionTitle, Button, EmptyState } from '../common/ui';
import { useProjectStore } from '../../store/projectStore';

export function ArchitecturePanel() {
  const { project, setArchitecture } = useProjectStore();
  const [showSource, setShowSource] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(project.architecture);

  const hasArchitecture = Boolean(project.architecture.trim());

  const handleSaveEdit = () => {
    setArchitecture(draft);
    setEditing(false);
  };

  return (
    <div className="flex flex-col h-full p-5 gap-5 overflow-y-auto">
      <SectionTitle
        icon={<Network size={20} />}
        title="High Level Architecture"
        action={
          hasArchitecture ? (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<Code size={14} />}
                onClick={() => setShowSource((s) => !s)}
              >
                {showSource ? 'Diagram' : 'Source'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraft(project.architecture);
                  setEditing(true);
                }}
              >
                Edit
              </Button>
            </div>
          ) : undefined
        }
      />

      {!hasArchitecture ? (
        <EmptyState
          icon={<Network size={40} />}
          title="No architecture yet"
          description="Chat with the AI and provide your project details. The architecture diagram will appear here once the AI has enough context."
        />
      ) : editing ? (
        <div className="flex flex-col gap-3 flex-1">
          <p className="text-xs text-gray-500">Edit the Mermaid diagram source below:</p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 min-h-64 font-mono text-sm bg-gray-800 border border-gray-700 rounded-xl p-4 text-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/50 resize-none"
          />
          <div className="flex gap-2">
            <Button onClick={handleSaveEdit}>Save</Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      ) : showSource ? (
        <div className="flex-1">
          <pre className="font-mono text-xs text-gray-400 bg-gray-800/50 border border-gray-800 rounded-xl p-4 overflow-auto whitespace-pre-wrap leading-relaxed">
            {project.architecture}
          </pre>
        </div>
      ) : (
        <div className="flex-1">
          <MermaidDiagram source={project.architecture} />
        </div>
      )}
    </div>
  );
}
