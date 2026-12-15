import { Badge } from "@/components/ui/badge";
import type { CaseResult, Submission } from "@/lib/api";

function StatusBadge({ status, ok }: { status: string; ok: boolean }) {
  return (
    <Badge variant={ok ? "default" : "destructive"} data-testid="result-status">
      {status}
    </Badge>
  );
}

function OutputBlock({ label, value, testId }: { label: string; value: string | null; testId: string }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <pre data-testid={testId} className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">
        {value}
      </pre>
    </div>
  );
}

interface ResultPanelProps {
  view: "run" | "submit";
  runResult: CaseResult | null;
  submission: Submission | null;
  pending: boolean;
}

export function ResultPanel({ view, runResult, submission, pending }: ResultPanelProps) {
  let body: React.ReactNode;
  if (pending) {
    body = <p className="text-sm text-muted-foreground">Running...</p>;
  } else if (view === "run" && runResult) {
    body = (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <StatusBadge status={runResult.status} ok={!runResult.stderr && !runResult.compileOutput} />
          {runResult.timeMs !== null && <span className="text-xs text-muted-foreground">{runResult.timeMs} ms</span>}
          {runResult.memoryKb !== null && <span className="text-xs text-muted-foreground">{runResult.memoryKb} KB</span>}
        </div>
        <OutputBlock label="Output" value={runResult.stdout ?? ""} testId="result-stdout" />
        <OutputBlock label="Error" value={runResult.stderr} testId="result-stderr" />
        <OutputBlock label="Compiler output" value={runResult.compileOutput} testId="result-compile-output" />
      </div>
    );
  } else if (view === "submit" && submission) {
    const allPassed = submission.passed === submission.total && submission.total > 0;
    body = (
      <div className="space-y-2">
        <div className="flex items-center gap-2" data-testid="submission-summary">
          <StatusBadge status={submission.status} ok={allPassed} />
          <span className="text-sm" data-testid="submission-passed">
            {submission.passed}/{submission.total} passed
          </span>
          {submission.timeMs !== null && <span className="text-xs text-muted-foreground">{submission.timeMs} ms</span>}
        </div>
        <ul className="space-y-1">
          {submission.results.map((r, i) => (
            <li key={i} data-testid={`case-result-${i}`} className="flex items-center gap-2 text-sm">
              <span>Test case {i + 1}</span>
              <Badge variant={r.passed ? "secondary" : "destructive"}>{r.passed ? "Passed" : r.status}</Badge>
            </li>
          ))}
        </ul>
        {submission.results.find((r) => r.compileOutput) && (
          <OutputBlock
            label="Compiler output"
            value={submission.results.find((r) => r.compileOutput)?.compileOutput ?? null}
            testId="result-compile-output"
          />
        )}
      </div>
    );
  } else {
    body = <p className="text-sm text-muted-foreground">Run or submit your code to see results.</p>;
  }

  return (
    <section data-testid="result-panel" className="rounded-md border p-3">
      <h2 className="mb-2 text-sm font-semibold">Results</h2>
      {body}
    </section>
  );
}
