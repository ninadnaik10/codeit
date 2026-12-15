import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, LANGUAGES, type Submission } from "@/lib/api";

export default function AdminSubmissionsPage() {
  const { testId = "" } = useParams();
  const test = useQuery({ queryKey: ["test", testId], queryFn: () => api.getTest(testId) });
  const submissions = useQuery({ queryKey: ["test", testId, "submissions"], queryFn: () => api.testSubmissions(testId) });
  const [selected, setSelected] = useState<Submission | null>(null);

  const problemTitle = (id: string) => test.data?.problems.find((p) => p.id === id)?.title ?? id;
  const languageName = (id: number) => LANGUAGES.find((l) => l.id === id)?.name ?? String(id);

  return (
    <div className="space-y-6">
      <div>
        {test.data && (
          <Link to={`/groups/${test.data.groupId}`} className="text-sm text-muted-foreground underline">
            Back to group
          </Link>
        )}
        <h1 className="text-3xl font-bold">Submissions{test.data ? `: ${test.data.name}` : ""}</h1>
      </div>
      {submissions.isPending ? (
        <LoadingBlock />
      ) : submissions.isError ? (
        <ErrorBlock error={submissions.error} />
      ) : submissions.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No submissions yet.</p>
      ) : (
        <Table data-testid="admin-submissions-table">
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Problem</TableHead>
              <TableHead>Language</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Passed</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.data.map((s) => (
              <TableRow key={s.id} data-testid={`submission-row-${s.id}`}>
                <TableCell>{s.userName}</TableCell>
                <TableCell>{problemTitle(s.problemId)}</TableCell>
                <TableCell>{languageName(s.languageId)}</TableCell>
                <TableCell>
                  <Badge variant={s.passed === s.total && s.total > 0 ? "default" : "destructive"}>{s.status}</Badge>
                </TableCell>
                <TableCell>
                  {s.passed}/{s.total}
                </TableCell>
                <TableCell>{s.timeMs !== null ? `${s.timeMs} ms` : "-"}</TableCell>
                <TableCell>{new Date(s.createdAt).toLocaleString()}</TableCell>
                <TableCell>
                  <Button size="sm" variant="outline" onClick={() => setSelected(s)} data-testid={`view-code-${s.id}`}>
                    Code
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {selected?.userName}: {selected ? problemTitle(selected.problemId) : ""}
            </DialogTitle>
          </DialogHeader>
          <pre className="max-h-[60vh] overflow-auto rounded-md bg-muted p-3 text-xs" data-testid="submission-code">
            {selected?.code}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
