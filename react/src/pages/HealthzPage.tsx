import { useSession } from '../app/session.tsx';

/** Operations status, outside the app shell. Checks what this app depends on in the browser. */
export default function HealthzPage() {
  const { status, error, data } = useSession();
  let storage = 'Available';
  try { sessionStorage.setItem('healthz', '1'); sessionStorage.removeItem('healthz'); } catch { storage = 'Blocked: edits stay in memory'; }
  const state = status === 'loading' ? 'Checking' : status === 'ready' ? 'Healthy' : 'Unhealthy';
  return (
    <main className="healthz"><h1>OKR &amp; Strategy Execution Hub: {state}</h1>
      <dl><dt>Version</dt><dd>{__APP_VERSION__}</dd><dt>Strategy data</dt><dd>{status === 'ready' ? `Valid, dataset ${data!.datasetVersion}, schema ${data!.schemaVersion}` : error ?? 'Loading'}</dd><dt>Browser storage</dt><dd>{storage}</dd><dt>Checked</dt><dd>{new Date().toISOString()}</dd></dl>
    </main>
  );
}
