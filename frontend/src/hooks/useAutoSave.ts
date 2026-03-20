import { useEffect, useRef } from 'react';
import { useProjectStore } from '../store/projectStore';
import { saveProject } from '../services/api.service';

const DEBOUNCE_MS = 2000;

/**
 * Automatically saves the project to blob storage whenever `project.updatedAt`
 * changes, debounced by DEBOUNCE_MS to avoid hammering the API on every keystroke.
 *
 * The very first render is skipped (no-op when the app loads from persisted state).
 * Silent — no toasts; errors are swallowed so the user experience is uninterrupted.
 */
export function useAutoSave() {
  const { project, markSaved, setIsSaving } = useProjectStore();
  const updatedAt = project.updatedAt;

  // Track whether this is the initial mount
  const isFirst = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }

    // Clear any pending debounce
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(async () => {
      try {
        setIsSaving(true);
        // Always read the freshest project at the time of the actual save
        const latest = useProjectStore.getState().project;
        const result = await saveProject(latest);
        markSaved(result.blobName);
      } catch {
        // Silent — user can always hit Save manually
      } finally {
        setIsSaving(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
}
