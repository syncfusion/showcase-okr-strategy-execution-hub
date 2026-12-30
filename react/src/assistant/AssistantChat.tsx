import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { AIAssistViewComponent, type PromptRequestEventArgs } from '@syncfusion/ej2-react-interactive-chat';
import { TASKS } from '../adapters/sampleAssistant.ts';
import type { ReviewSuggestion } from '../application/ports.ts';
import { assistant, useScope, useSession } from '../app/session.tsx';
import { STATUS_TONE } from '../domain/scoring.ts';
import { quarterView } from '../domain/view.ts';

export default function AssistantChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate(), [suggestion, setSuggestion] = useState<{ draft: ReviewSuggestion; quarter: string } | null>(null);
  const view = useRef<AIAssistViewComponent>(null), pending = useRef<AbortController | null>(null);
  const session = useSession(), scope = useScope(session.data), latest = useRef({ session, scope });
  latest.current = { session, scope }; // the control keeps its first handlers, so they read the current session here
  const stop = () => { pending.current?.abort(); pending.current = null; };
  useEffect(() => { if (!open) stop(); }, [open]);
  useEffect(() => stop, []);

  async function onPrompt(args: PromptRequestEventArgs) {
    const { session: s, scope: c } = latest.current, prompt = args.prompt ?? '';
    stop();
    setSuggestion(null);
    if (!s.data) return;
    const run = new AbortController();
    pending.current = run;
    try {
      const answer = await assistant.answer({ schemaVersion: s.data.schemaVersion, datasetVersion: s.data.datasetVersion, sessionRevision: s.revision, asOfDate: s.data.demoToday, quarter: c.quarter,
        filters: { ...c.filters, statuses: c.filters.statuses.filter(x => x in STATUS_TONE) }, // schedule statuses belong to other pages
        selectedId: c.selectedId, prompt, snapshot: { data: s.data, view: quarterView(s.data, c.quarter) } }, run.signal);
      if (run.signal.aborted) return;
      view.current?.addPromptResponse(answer.text);
      if (answer.suggestion) setSuggestion({ draft: answer.suggestion, quarter: c.quarter });
    } catch {
      view.current?.addPromptResponse(run.signal.aborted ? '<p>Stopped.</p>' : '<p>That did not work. Nothing was changed. Try again.</p>');
    }
  }
  // Only this button turns a suggestion into a draft, and the visitor still has to save it there.
  const insert = () => { const { draft, quarter } = suggestion!; setSuggestion(null); onClose(); void navigate(`/reviews?quarter=${quarter}`, { state: { draft } }); };
  return (<>
    <div className="assistant-chat"><AIAssistViewComponent id="strategy-assistant" ref={view} height="100%" width="100%" showHeader={false} promptSuggestions={TASKS} promptSuggestionsHeader="Try asking"
      promptPlaceholder="Ask about this quarter" promptRequest={args => void onPrompt(args)} stopRespondingClick={stop} /></div>
    {suggestion && <div className="assistant-suggestion"><span>Use this text in a review?</span><ButtonComponent isPrimary onClick={insert}>Insert into draft</ButtonComponent></div>}
  </>);
}
