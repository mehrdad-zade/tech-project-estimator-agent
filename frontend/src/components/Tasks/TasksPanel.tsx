import { useState } from 'react';
import { CheckSquare, Clock, ChevronDown, ChevronRight, Trash2, FileText } from 'lucide-react';
import { Badge, SectionTitle, EmptyState } from '../common/ui';
import { useProjectStore } from '../../store/projectStore';
import { useChat } from '../../hooks/useChat';
import type { Task } from '../../types';

function ComplexityBadge({ complexity }: { complexity: Task['complexity'] }) {
  const map = { small: 'small', medium: 'medium', large: 'large' } as const;
  return <Badge label={complexity} variant={map[complexity]} />;
}

function DeliverableSection({
  deliverableId,
  deliverableName,
  tasks,
  onDeleteDeliverable,
  onDeleteTask,
}: {
  deliverableId: string;
  deliverableName: string;
  tasks: Task[];
  onDeleteDeliverable: (id: string, name: string) => void;
  onDeleteTask: (id: string, name: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const totalExpected = tasks.reduce((s, t) => s + (t.expectedHours || 0), 0);
  const totalVariance = tasks.reduce((s, t) => s + (t.variance || 0), 0);
  const totalHours = Math.ceil(totalExpected + (2 * Math.sqrt(totalVariance)));

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-800/50 transition-colors group">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 flex-1 text-left"
        >
          {open ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
          <span className="font-semibold text-gray-200 text-sm">{deliverableName}</span>
          <span className="text-xs text-gray-600">({tasks.length} tasks)</span>
        </button>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Clock size={12} />
            <span>{totalHours}h</span>
          </div>
          <button
            onClick={() => onDeleteDeliverable(deliverableId, deliverableName)}
            className="p-1 rounded hover:bg-red-900/40 text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
            title="Delete Deliverable"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Rows */}
      {open && (
        <div className="border-t border-gray-800 divide-y divide-gray-800">
          {tasks.map((task) => (
            <div key={task.id} className="px-4 py-3 hover:bg-gray-800/30 transition-colors group">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-300 leading-snug">{task.name}</p>
                  {task.description && (
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">{task.description}</p>
                  )}
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                    <span title="Optimistic">O: {task.optimistic}h</span>
                    <span title="Most Likely">M: {task.likely}h</span>
                    <span title="Pessimistic">P: {task.pessimistic}h</span>
                    <span title="Variance">Var: {task.variance?.toFixed(2)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <ComplexityBadge complexity={task.complexity} />
                  <div className="flex items-center gap-1 text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded" title="Expected Hours">
                    <Clock size={10} />
                    <span>{Math.ceil(task.expectedHours || 0)}h</span>
                  </div>
                  <button
                    onClick={() => onDeleteTask(task.id, task.name)}
                    className="p-1 rounded hover:bg-red-900/40 text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                    title="Delete Task"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── TasksPanel ───────────────────────────────────────────────────────────────

import { exportDeliverablesToExcel } from '../../utils/exportExcel';

export function TasksPanel() {
  const { project, removeDeliverable, removeTask } = useProjectStore();
  const { tasks, deliverables } = project;
  const { send } = useChat();

  const deliverableMap = deliverables.reduce<Record<string, string>>((acc, d) => {
    acc[d.id] = d.name;
    return acc;
  }, {});

  const grouped = tasks.reduce<Record<string, Task[]>>((acc, t) => {
    const key = t.deliverableId;
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  const handleDeleteDeliverable = (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the deliverable "${name}" and all its tasks?`)) return;
    removeDeliverable(id);
    send(`The user has deleted the deliverable "${name}". Please update the architecture on markdown and the high level architecture section of the ui to reflect this change.`);
  };

  const handleDeleteTask = (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the task "${name}"?`)) return;
    removeTask(id);
    send(`The user has deleted the task "${name}". Please update the architecture on markdown and the high level architecture section of the ui to reflect this change.`);
  };

  return (
    <div className="flex flex-col h-full p-5 gap-5 overflow-y-auto">
      <SectionTitle
        icon={<CheckSquare size={20} />}
        title="Tasks"
        action={
          tasks.length > 0 ? (
            <button
              onClick={() => exportDeliverablesToExcel(project)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-brand-300 bg-brand-900/30 border border-brand-700/50 rounded-lg hover:bg-brand-800/40 transition-colors"
            >
              <FileText size={16} />
              Export Excel
            </button>
          ) : undefined
        }
      />

      {tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare size={40} />}
          title="No tasks yet"
          description="Tasks will be generated once deliverables are identified by the AI."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {Object.entries(grouped).map(([deliverableId, groupTasks]) => (
            <DeliverableSection
              key={deliverableId}
              deliverableId={deliverableId}
              deliverableName={deliverableMap[deliverableId] ?? deliverableId}
              tasks={groupTasks}
              onDeleteDeliverable={handleDeleteDeliverable}
              onDeleteTask={handleDeleteTask}
            />
          ))}
          {/* ungrouped tasks */}
          {tasks
            .filter((t) => !grouped[t.deliverableId])
            .map((task) => (
              <div key={task.id} className="text-sm flex items-center justify-between group">
                <span>{task.name}</span>
                <button
                  onClick={() => handleDeleteTask(task.id, task.name)}
                  className="p-1 rounded hover:bg-red-900/40 text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  title="Delete Task"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
