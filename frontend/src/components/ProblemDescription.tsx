import ReactMarkdown from "react-markdown";

import type { Problem } from "@/lib/api";

export function ProblemDescription({ problem }: { problem: Problem }) {
  const samples = problem.testCases.filter((tc) => !tc.hidden);
  return (
    <div data-testid="problem-description" className="space-y-4">
      <h1 className="text-2xl font-bold" data-testid="problem-title">
        {problem.title}
      </h1>
      <div className="space-y-3 text-sm leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc">
        <ReactMarkdown>{problem.description}</ReactMarkdown>
      </div>
      {samples.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">Examples</h2>
          {samples.map((tc, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="text-xs text-muted-foreground">Input</div>
                <pre className="whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">{tc.input || "(empty)"}</pre>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Expected output</div>
                <pre className="whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">{tc.expectedOutput}</pre>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
