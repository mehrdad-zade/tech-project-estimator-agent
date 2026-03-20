import { FolderOpen, Plus, Trash2, Clock, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { SectionTitle, Button, Input, EmptyState, LoadingSpinner } from '../common/ui';
import { useProjects } from '../../hooks/useProjects';
import { useProjectStore } from '../../store/projectStore';
import type { ProjectListItem } from '../../types';

function ProjectCard({
  project,
  isCurrent,
  onLoad,
  onDelete,
}: {
  project: ProjectListItem;
  isCurrent: boolean;
  onLoad: () => void;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const updatedAt = new Date(project.updatedAt).toLocaleString();

  return (
    <div
      className={`bg-gray-900 border rounded-xl p-4 transition-colors ${
        isCurrent ? 'border-brand-600/60' : 'border-gray-800 hover:border-gray-700'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-gray-200 text-sm truncate">{project.name}</h3>
            {isCurrent && (
              <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-brand-900/50 text-brand-300 border border-brand-800/50">
                current
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-1">
            <Clock size={11} />
            <span>{updatedAt}</span>
          </div>
          <p className="text-xs text-gray-600 mt-1 font-mono truncate">{project.blobName}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {!isCurrent && (
            <Button variant="secondary" size="sm" onClick={onLoad}>
              Load
            </Button>
          )}
          {!confirmDelete ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={13} />}
              onClick={() => setConfirmDelete(true)}
              className="text-red-500 hover:text-red-400 hover:bg-red-900/20"
            />
          ) : (
            <div className="flex gap-1">
              <Button variant="danger" size="sm" onClick={onDelete}>
                Confirm
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProjectsPanel() {
  const { project, updateProjectName } = useProjectStore();
  const {
    projectList,
    isLoadingList,
    refetchList,
    handleSave,
    handleLoad,
    handleDelete,
    handleNew,
    isSaving,
  } = useProjects();

  const [newName, setNewName] = useState('');

  const onCreateNew = () => {
    const name = newName.trim() || 'New Project';
    handleNew(name);
    setNewName('');
  };

  return (
    <div className="flex flex-col h-full p-5 gap-6 overflow-y-auto">
      <SectionTitle
        icon={<FolderOpen size={20} />}
        title="Projects"
        action={
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} />}
            loading={isLoadingList}
            onClick={() => refetchList()}
          >
            Refresh
          </Button>
        }
      />

      {/* Current project */}
      <div className="bg-gray-900 border border-brand-600/40 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-200 mb-4">Current Project</h3>
        <div className="flex flex-col gap-3">
          <Input
            label="Project Name"
            value={project.name}
            onChange={(e) => updateProjectName(e.target.value)}
            placeholder="My Awesome Project"
          />
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              loading={isSaving}
              onClick={handleSave}
              className="flex-1"
            >
              {project.blobName ? 'Save to Blob' : 'Save to Azure Blob'}
            </Button>
          </div>
        </div>
      </div>

      {/* Create new */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-200 mb-4 flex items-center gap-2">
          <Plus size={16} className="text-brand-400" />
          Start New Project
        </h3>
        <div className="flex gap-2">
          <Input
            placeholder="Project name (optional)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onCreateNew()}
            className="flex-1"
          />
          <Button variant="secondary" size="md" onClick={onCreateNew}>
            Create
          </Button>
        </div>
      </div>

      {/* Project list from blob */}
      <div>
        <h3 className="text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider text-xs">
          Saved Projects ({projectList.length})
        </h3>

        {isLoadingList ? (
          <div className="flex justify-center py-10">
            <LoadingSpinner size="lg" />
          </div>
        ) : projectList.length === 0 ? (
          <EmptyState
            icon={<FolderOpen size={36} />}
            title="No saved projects"
            description="Save your current project to Azure Blob Storage to see it here."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {projectList.map((p) => (
              <ProjectCard
                key={p.blobName}
                project={p}
                isCurrent={p.id === project.id}
                onLoad={() => handleLoad(p.id)}
                onDelete={() => handleDelete(p.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
