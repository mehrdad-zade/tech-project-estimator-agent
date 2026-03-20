import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useProjectStore } from '../store/projectStore';
import {
  saveProject,
  listProjects,
  loadProjectFromBlob,
  deleteProjectFromBlob,
} from '../services/api.service';
import type { Project } from '../types';

export function useProjects() {
  const queryClient = useQueryClient();

  const {
    project,
    loadProject,
    markSaved,
    setIsSaving,
    newProject,
    updateProjectName,
    rebuildMarkdownDoc,
  } = useProjectStore();

  // List projects from blob
  const {
    data: projectList = [],
    isLoading: isLoadingList,
    refetch: refetchList,
  } = useQuery({
    queryKey: ['projects'],
    queryFn: listProjects,
    staleTime: 30_000,
  });

  // Save current project (optional name override for Save As)
  const saveMutation = useMutation({
    mutationFn: (projectData?: Project) => saveProject(projectData ?? project),
    onMutate: () => setIsSaving(true),
    onSuccess: (data) => {
      markSaved(data.blobName);
      toast.success('Project saved to Azure Blob Storage');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: Error) => {
      toast.error(`Save failed: ${err.message}`);
    },
    onSettled: () => setIsSaving(false),
  });

  // Load a project from blob
  const loadMutation = useMutation({
    mutationFn: (id: string) => loadProjectFromBlob(id),
    onSuccess: (loaded) => {
      loadProject(loaded);
      toast.success(`Loaded: ${loaded.name}`);
    },
    onError: (err: Error) => {
      toast.error(`Load failed: ${err.message}`);
    },
  });

  // Delete a project from blob
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProjectFromBlob(id),
    onSuccess: () => {
      toast.success('Project deleted');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: Error) => {
      toast.error(`Delete failed: ${err.message}`);
    },
  });

  const handleSave = useCallback(() => {
    // Rebuild with a fresh updatedAt so the timestamp in the .md file is current
    rebuildMarkdownDoc();
    const fresh = useProjectStore.getState().project;
    saveMutation.mutate(fresh);
  }, [saveMutation, rebuildMarkdownDoc]);
  const handleSaveAs = useCallback(
    (newName: string) => {
      const renamed: Project = { ...project, name: newName };
      updateProjectName(newName);
      saveMutation.mutate(renamed);
    },
    [project, updateProjectName, saveMutation]
  );
  const handleLoad = useCallback((id: string) => loadMutation.mutate(id), [loadMutation]);
  const handleDelete = useCallback((id: string) => deleteMutation.mutate(id), [deleteMutation]);
  const handleNew = useCallback(
    (name?: string) => {
      newProject(name);
      // Zustand set() is synchronous — getState() reflects the new project immediately
      const fresh = useProjectStore.getState().project;
      saveMutation.mutate(fresh);
    },
    [newProject, saveMutation]
  );

  return {
    projectList,
    isLoadingList,
    refetchList,
    handleSave,
    handleSaveAs,
    handleLoad,
    handleDelete,
    handleNew,
    isSaving: saveMutation.isPending,
    isLoading: loadMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
