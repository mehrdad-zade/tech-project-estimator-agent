import { useCallback } from 'react';
import { useProjectStore } from '../store/projectStore';
import { sendChatMessage, saveProject } from '../services/api.service';
import type { ChatMessage } from '../types';

export function useChat() {
  const {
    project,
    addMessage,
    updateLastMessage,
    setIsSending,
    isSending,
    setRequirements,
    setArchitecture,
    setDeliverables,
    setTasks,
    setEstimates,
    setSummary,
    setClientDeliveryProcess,
    setAssumptions,
    setActiveTab,
    rebuildMarkdownDoc,
    markSaved,
  } = useProjectStore();

  const send = useCallback(
    async (content: string) => {
      if (!content.trim() || isSending) return;

      const userMessage: ChatMessage = {
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
      };

      addMessage(userMessage);
      setIsSending(true);

      // Add an empty assistant message that we will stream into
      addMessage({
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
      });

      try {
        const allMessages = [...project.messages, userMessage];
        let accumulatedText = '';

        const response = await sendChatMessage(
          project.id, 
          allMessages, 
          project.llmInstructions,
          (chunk) => {
            accumulatedText += chunk;
            // Strip XML tags on the fly so the user only sees the conversational text
            const displayContent = accumulatedText
              .replace(/<REQUIREMENTS>[\s\S]*?(<\/REQUIREMENTS>|$)/gi, '')
              .replace(/<ARCHITECTURE>[\s\S]*?(<\/ARCHITECTURE>|$)/gi, '')
              .replace(/<DELIVERABLES>[\s\S]*?(<\/DELIVERABLES>|$)/gi, '')
              .replace(/<TASKS>[\s\S]*?(<\/TASKS>|$)/gi, '')
              .replace(/<ESTIMATES>[\s\S]*?(<\/ESTIMATES>|$)/gi, '')
              .replace(/<SUMMARY>[\s\S]*?(<\/SUMMARY>|$)/gi, '')
              .replace(/<CLIENT_DELIVERY_PROCESS>[\s\S]*?(<\/CLIENT_DELIVERY_PROCESS>|$)/gi, '')
              .replace(/<ASSUMPTIONS>[\s\S]*?(<\/ASSUMPTIONS>|$)/gi, '')
              .trim();
            
            updateLastMessage(displayContent);
          }
        );

        // Final update with the properly stripped message from the backend
        updateLastMessage(response.message.content);

        // Hydrate structured panels if AI returned data
        const d = response.parsedData;
        if (d) {
          if (d.requirements) setRequirements(d.requirements);
          if (d.architecture) {
            setArchitecture(d.architecture);
            setActiveTab('architecture');
          }
          if (d.deliverables?.length) setDeliverables(d.deliverables);
          if (d.tasks?.length) setTasks(d.tasks);
          if (d.estimates?.length) setEstimates(d.estimates);
          if (d.summary) setSummary(d.summary);
          if (d.clientDeliveryProcess) setClientDeliveryProcess(d.clientDeliveryProcess);
          if (d.assumptions) setAssumptions(d.assumptions);
        }
        // Rebuild the markdown document with all updated project data
        rebuildMarkdownDoc();
        // Auto-save silently after every assistant reply
        const latest = useProjectStore.getState().project;
        saveProject(latest)
          .then((r) => markSaved(r.blobName))
          .catch(() => { /* silent — user can manually save if needed */ });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        let displayMessage = `Sorry, an error occurred: ${errorMessage}. Please check your API key in Settings.`;
        
        if (errorMessage === 'Failed to fetch' || errorMessage.includes('Connection error') || errorMessage.includes('timeout')) {
          displayMessage = `Sorry, the request timed out or the connection was lost. This usually happens when the AI takes too long to generate a massive response. Try asking it to generate smaller sections at a time.`;
        }

        const errorMsg: ChatMessage = {
          role: 'assistant',
          content: displayMessage,
          timestamp: new Date().toISOString(),
        };
        addMessage(errorMsg);
        rebuildMarkdownDoc();
        // Auto-save even on error so the log message is persisted
        const latest = useProjectStore.getState().project;
        saveProject(latest)
          .then((r) => markSaved(r.blobName))
          .catch(() => { /* silent */ });
      } finally {
        setIsSending(false);
      }
    },
    [
      project,
      isSending,
      addMessage,
      setIsSending,
      setRequirements,
      setArchitecture,
      setDeliverables,
      setTasks,
      setEstimates,
      setSummary,
      setClientDeliveryProcess,
      setAssumptions,
      setActiveTab,
      rebuildMarkdownDoc,
      markSaved,
    ]
  );

  return { send, isSending, messages: project.messages };
}
