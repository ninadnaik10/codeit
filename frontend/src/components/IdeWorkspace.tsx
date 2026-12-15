import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Send } from "lucide-react";
import { toast } from "sonner";

import { CodeEditor } from "@/components/CodeEditor";
import { ProblemDescription } from "@/components/ProblemDescription";
import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { ResultPanel } from "@/components/ResultPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, LANGUAGES, type CaseResult, type Problem, type Submission } from "@/lib/api";

const TEMPLATES: Record<number, string> = {
  50: "#include <stdio.h>\n\nint main(void) {\n    return 0;\n}\n",
  54: "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n",
  62: "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n    }\n}\n",
  71: "import sys\n\n",
};

function languageName(id: number): string {
  return LANGUAGES.find((l) => l.id === id)?.name ?? String(id);
}

function SubmissionHistory({ problemId }: { problemId: string }) {
  const query = useQuery({ queryKey: ["submissions", problemId], queryFn: () => api.problemSubmissions(problemId) });
  if (query.isPending) return <LoadingBlock />;
  if (query.isError) return <ErrorBlock error={query.error} />;
  if (query.data.length === 0) return <p className="text-sm text-muted-foreground">No submissions yet.</p>;
  return (
    <ul className="space-y-2" data-testid="submission-history">
      {query.data.map((s) => (
        <li key={s.id} className="flex items-center gap-2 text-sm">
          <Badge variant={s.passed === s.total ? "default" : "destructive"}>{s.status}</Badge>
          <span>
            {s.passed}/{s.total}
          </span>
          <span className="text-muted-foreground">{languageName(s.languageId)}</span>
          <span className="ml-auto text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}

interface IdeWorkspaceProps {
  problem: Problem;
  testId?: string | null;
}

export function IdeWorkspace({ problem, testId = null }: IdeWorkspaceProps) {
  const queryClient = useQueryClient();
  const [languageId, setLanguageId] = useState<number>(54);
  const [codeByLanguage, setCodeByLanguage] = useState<Record<number, string>>(() => ({ ...TEMPLATES }));
  const [stdin, setStdin] = useState<string>(() => problem.testCases.find((tc) => !tc.hidden)?.input ?? "");
  const [view, setView] = useState<"run" | "submit">("run");
  const [runResult, setRunResult] = useState<CaseResult | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);

  const code = codeByLanguage[languageId] ?? "";

  const run = useMutation({
    mutationFn: () => {
      const sample = problem.testCases.find((tc) => !tc.hidden && tc.input.trim() === stdin.trim());
      return api.run({ languageId, code, stdin, ...(sample ? { expectedOutput: sample.expectedOutput } : {}) });
    },
    onMutate: () => setView("run"),
    onSuccess: (result) => setRunResult(result),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = useMutation({
    mutationFn: () => api.submit({ problemId: problem.id, languageId, code, ...(testId ? { testId } : {}) }),
    onMutate: () => setView("submit"),
    onSuccess: (result) => {
      setSubmission(result);
      void queryClient.invalidateQueries({ queryKey: ["submissions", problem.id] });
      toast.success(`Submitted: ${result.passed}/${result.total} passed`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const busy = run.isPending || submit.isPending;

  return (
    <div className="grid gap-6 lg:grid-cols-2" data-testid="ide">
      <div className="min-w-0">
        <Tabs defaultValue="description">
          <TabsList>
            <TabsTrigger value="description">Description</TabsTrigger>
            <TabsTrigger value="submissions" data-testid="submissions-tab">
              Submissions
            </TabsTrigger>
          </TabsList>
          <TabsContent value="description">
            <ProblemDescription problem={problem} />
          </TabsContent>
          <TabsContent value="submissions">
            <SubmissionHistory problemId={problem.id} />
          </TabsContent>
        </Tabs>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="flex items-center gap-2">
          <Select value={String(languageId)} onValueChange={(v) => setLanguageId(Number(v))}>
            <SelectTrigger className="w-40" data-testid="language-select" aria-label="Language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.id} value={String(l.id)} data-testid={`language-option-${l.id}`}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" onClick={() => run.mutate()} disabled={busy} data-testid="run-button">
              <Play className="mr-1 h-4 w-4" />
              Run
            </Button>
            <Button onClick={() => submit.mutate()} disabled={busy} data-testid="submit-button">
              <Send className="mr-1 h-4 w-4" />
              Submit
            </Button>
          </div>
        </div>
        <CodeEditor
          value={code}
          languageId={languageId}
          onChange={(value) => setCodeByLanguage((prev) => ({ ...prev, [languageId]: value }))}
        />
        <div className="space-y-1">
          <Label htmlFor="stdin">Custom input</Label>
          <Textarea
            id="stdin"
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            rows={3}
            className="font-mono text-xs"
            data-testid="stdin-input"
          />
        </div>
        <ResultPanel view={view} runResult={runResult} submission={submission} pending={busy} />
      </div>
    </div>
  );
}
