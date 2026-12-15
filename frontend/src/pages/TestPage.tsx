import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";

import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type Problem } from "@/lib/api";

function downloadHidden(problem: Problem) {
  const hidden = problem.testCases
    .filter((tc) => tc.hidden)
    .map((tc) => ({ input: tc.input, expectedOutput: tc.expectedOutput, hidden: true }));
  const blob = new Blob([JSON.stringify(hidden, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${problem.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || problem.id}-hidden-testcases.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function QuestionInfo({ problem, index }: { problem: Problem; index: number }) {
  const visible = problem.testCases.filter((tc) => !tc.hidden);
  const hiddenCount = problem.testCases.length - visible.length;
  return (
    <Card data-testid={`question-info-${problem.id}`}>
      <CardHeader>
        <CardTitle className="text-lg">
          {index + 1}. {problem.title}
        </CardTitle>
        <CardDescription>
          {problem.testCases.length} test cases, {problem.testCases.filter((tc) => tc.hidden).length} hidden
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 text-sm leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1">
          <ReactMarkdown>{problem.description}</ReactMarkdown>
        </div>
        <div className="space-y-2">
          {visible.map((tc, i) => (
            <div key={i} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2" data-testid={`question-case-${problem.id}-${i}`}>
              <div>
                <div className="text-xs text-muted-foreground">Sample {i + 1}</div>
                <pre className="whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">{tc.input || "(empty)"}</pre>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Expected output</div>
                <pre className="whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">{tc.expectedOutput}</pre>
              </div>
            </div>
          ))}
        </div>
        {hiddenCount > 0 && (
          <div className="flex items-center gap-3">
            <Badge variant="secondary">{hiddenCount} hidden</Badge>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => downloadHidden(problem)}
              data-testid={`download-hidden-${problem.id}`}
            >
              Download hidden test cases
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function TestPage() {
  const { testId = "" } = useParams();
  const test = useQuery({ queryKey: ["test", testId], queryFn: () => api.getTest(testId) });
  const groupId = test.data?.groupId ?? "";
  const group = useQuery({ queryKey: ["group", groupId], queryFn: () => api.getGroup(groupId), enabled: !!groupId });

  if (test.isPending || (groupId && group.isPending)) return <LoadingBlock />;
  if (test.isError) return <ErrorBlock error={test.error} />;
  if (group.isError) return <ErrorBlock error={group.error} />;
  const t = test.data;
  const admin = group.data?.role === "admin";

  return (
    <div className="space-y-6">
      <div>
        <Link to={`/groups/${t.groupId}`} className="text-sm text-muted-foreground underline">
          Back to group
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold" data-testid="test-name">{t.name}</h1>
          {admin && (
            <Button asChild size="sm" variant="outline" data-testid="test-view-submissions">
              <Link to={`/tests/${t.id}/submissions`}>Submissions</Link>
            </Button>
          )}
        </div>
        <p className="text-muted-foreground">{t.description}</p>
      </div>
      {t.problems.length === 0 ? (
        <p className="text-sm text-muted-foreground">This test has no problems.</p>
      ) : admin ? (
        <div className="space-y-4" data-testid="test-problems">
          {t.problems.map((p, i) => (
            <QuestionInfo key={p.id} problem={p} index={i} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2" data-testid="test-problems">
          {t.problems.map((p, i) => (
            <Card key={p.id}>
              <CardHeader className="flex-row items-center gap-4 space-y-0">
                <div className="flex-1">
                  <CardTitle className="text-lg">
                    {i + 1}. {p.title}
                  </CardTitle>
                  <CardDescription>{p.testCases.length} test cases</CardDescription>
                </div>
                <Button asChild data-testid={`solve-problem-${p.id}`}>
                  <Link to={`/tests/${t.id}/problems/${p.id}`}>Solve</Link>
                </Button>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
