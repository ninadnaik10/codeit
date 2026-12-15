import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { CreateQuestionForm } from "@/components/CreateQuestionForm";
import { CreateTestForm } from "@/components/CreateTestForm";
import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, type Test } from "@/lib/api";

function TestsTable({ tests, admin }: { tests: Test[]; admin: boolean }) {
  if (tests.length === 0) return <p className="text-sm text-muted-foreground">No tests yet.</p>;
  return (
    <Table data-testid="tests-table">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Problems</TableHead>
          <TableHead>Created</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {tests.map((t) => (
          <TableRow key={t.id} data-testid={`test-row-${t.id}`}>
            <TableCell className="font-medium">{t.name}</TableCell>
            <TableCell>{t.problemIds.length}</TableCell>
            <TableCell>{new Date(t.createdAt).toLocaleDateString()}</TableCell>
            <TableCell className="space-x-2 text-right">
              <Button asChild size="sm" variant="secondary" data-testid={`open-test-${t.id}`}>
                <Link to={`/tests/${t.id}`}>Open</Link>
              </Button>
              {admin && (
                <Button asChild size="sm" variant="outline" data-testid={`test-submissions-${t.id}`}>
                  <Link to={`/tests/${t.id}/submissions`}>Submissions</Link>
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function AdminSections({ groupId }: { groupId: string }) {
  const members = useQuery({ queryKey: ["group", groupId, "members"], queryFn: () => api.groupMembers(groupId) });
  const problems = useQuery({ queryKey: ["group", groupId, "problems"], queryFn: () => api.groupProblems(groupId) });
  const tests = useQuery({ queryKey: ["group", groupId, "tests"], queryFn: () => api.groupTests(groupId) });
  const [questionOpen, setQuestionOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);

  return (
    <Tabs defaultValue="tests">
      <TabsList>
        <TabsTrigger value="tests" data-testid="tab-tests">Tests</TabsTrigger>
        <TabsTrigger value="problems" data-testid="tab-problems">Problems</TabsTrigger>
        <TabsTrigger value="members" data-testid="tab-members">Members</TabsTrigger>
      </TabsList>
      <TabsContent value="tests" className="space-y-3">
        <Dialog open={testOpen} onOpenChange={setTestOpen}>
          <DialogTrigger asChild>
            <Button data-testid="create-test-button">New test</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create test</DialogTitle>
            </DialogHeader>
            <CreateTestForm groupId={groupId} onCreated={() => setTestOpen(false)} />
          </DialogContent>
        </Dialog>
        {tests.isPending ? <LoadingBlock /> : tests.isError ? <ErrorBlock error={tests.error} /> : <TestsTable tests={tests.data} admin />}
      </TabsContent>
      <TabsContent value="problems" className="space-y-3">
        <Dialog open={questionOpen} onOpenChange={setQuestionOpen}>
          <DialogTrigger asChild>
            <Button data-testid="create-question-button">New question</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create question</DialogTitle>
            </DialogHeader>
            <CreateQuestionForm groupId={groupId} onCreated={() => setQuestionOpen(false)} />
          </DialogContent>
        </Dialog>
        {problems.isPending ? (
          <LoadingBlock />
        ) : problems.isError ? (
          <ErrorBlock error={problems.error} />
        ) : problems.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No problems yet.</p>
        ) : (
          <ul className="divide-y" data-testid="group-problems">
            {problems.data.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <span className="flex-1 font-medium">{p.title}</span>
                <Badge variant="outline">{p.testCases.length} cases</Badge>
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
      <TabsContent value="members">
        {members.isPending ? (
          <LoadingBlock />
        ) : members.isError ? (
          <ErrorBlock error={members.error} />
        ) : members.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet. Share the group code.</p>
        ) : (
          <Table data-testid="members-table">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.data.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.name}</TableCell>
                  <TableCell>{m.email}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>
    </Tabs>
  );
}

function MemberSections({ groupId }: { groupId: string }) {
  const tests = useQuery({ queryKey: ["group", groupId, "tests"], queryFn: () => api.groupTests(groupId) });
  return (
    <div className="space-y-3">
      <h2 className="text-xl font-semibold">Tests</h2>
      {tests.isPending ? <LoadingBlock /> : tests.isError ? <ErrorBlock error={tests.error} /> : <TestsTable tests={tests.data} admin={false} />}
    </div>
  );
}

export default function GroupPage() {
  const { groupId = "" } = useParams();
  const group = useQuery({ queryKey: ["group", groupId], queryFn: () => api.getGroup(groupId) });

  if (group.isPending) return <LoadingBlock />;
  if (group.isError) return <ErrorBlock error={group.error} />;
  const g = group.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-bold" data-testid="group-name">{g.name}</h1>
          <p className="text-muted-foreground">{g.description}</p>
        </div>
        <div className="text-right">
          <Badge data-testid="group-role">{g.role}</Badge>
          <div className="mt-1 text-sm">
            Code: <span className="font-mono" data-testid="group-code">{g.id}</span>
          </div>
        </div>
      </div>
      {g.role === "admin" ? <AdminSections groupId={g.id} /> : <MemberSections groupId={g.id} />}
    </div>
  );
}
