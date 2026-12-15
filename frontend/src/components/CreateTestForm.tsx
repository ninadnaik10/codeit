import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";

import { CreateQuestionForm } from "@/components/CreateQuestionForm";
import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, type Problem, type Test } from "@/lib/api";

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Test name is required"),
  description: z.string().trim(),
});

type Details = z.infer<typeof detailsSchema>;

export function CreateTestForm({ groupId, onCreated }: { groupId: string; onCreated?: (test: Test) => void }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2>(1);
  const [details, setDetails] = useState<Details | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [source, setSource] = useState<"existing" | "new">("existing");

  const groupProblems = useQuery({ queryKey: ["group", groupId, "problems"], queryFn: () => api.groupProblems(groupId) });
  const publicProblems = useQuery({ queryKey: ["problems"], queryFn: api.listProblems });
  const form = useForm<Details>({ resolver: zodResolver(detailsSchema), defaultValues: { name: "", description: "" } });

  const mutation = useMutation({
    mutationFn: () => api.createTest(groupId, { ...details!, problemIds: selected }),
    onSuccess: (test) => {
      toast.success(`Test "${test.name}" created`);
      void queryClient.invalidateQueries({ queryKey: ["group", groupId, "tests"] });
      onCreated?.(test);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const problems: Problem[] = [];
  const seen = new Set<string>();
  for (const p of [...(groupProblems.data ?? []), ...(publicProblems.data ?? [])]) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      problems.push(p);
    }
  }

  const toggle = (id: string, on: boolean) =>
    setSelected((cur) => (on ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id)));

  if (step === 1) {
    return (
      <form
        onSubmit={form.handleSubmit((v) => {
          setDetails(v);
          setStep(2);
        })}
        className="space-y-4"
        noValidate
        data-testid="test-step-1"
      >
        <p className="text-sm text-muted-foreground">Step 1 of 2: test details</p>
        <div className="space-y-1">
          <Label htmlFor="test-name">Name</Label>
          <Input id="test-name" data-testid="test-name-input" {...form.register("name")} />
          {form.formState.errors.name && (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.name.message}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="test-description">Description</Label>
          <Textarea id="test-description" data-testid="test-description-input" {...form.register("description")} />
        </div>
        <Button type="submit" data-testid="test-next">
          Next: add questions
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-4" data-testid="test-step-2">
      <p className="text-sm text-muted-foreground">
        Step 2 of 2: questions for <span className="font-medium text-foreground">{details?.name}</span>
      </p>
      <Tabs value={source} onValueChange={(v) => setSource(v as "existing" | "new")}>
        <TabsList>
          <TabsTrigger value="existing" data-testid="test-tab-existing">Existing questions</TabsTrigger>
          <TabsTrigger value="new" data-testid="test-tab-new">Create new</TabsTrigger>
        </TabsList>
        <TabsContent value="existing">
          {groupProblems.isPending || publicProblems.isPending ? (
            <LoadingBlock rows={2} />
          ) : groupProblems.isError ? (
            <ErrorBlock error={groupProblems.error} />
          ) : problems.length === 0 ? (
            <p className="text-sm text-muted-foreground">No questions yet. Use "Create new".</p>
          ) : (
            <ul className="max-h-60 space-y-1 overflow-auto rounded-md border p-2">
              {problems.map((p) => (
                <li key={p.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      data-testid={`test-problem-${p.id}`}
                      checked={selected.includes(p.id)}
                      onChange={(e) => toggle(p.id, e.target.checked)}
                    />
                    {p.title}
                    <Badge variant="outline">{p.groupId ? "Group" : "Public"}</Badge>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="new">
          <CreateQuestionForm
            groupId={groupId}
            onCreated={(p) => {
              toggle(p.id, true);
              setSource("existing");
            }}
          />
        </TabsContent>
      </Tabs>
      <p className="text-sm" data-testid="test-selected-count">
        {selected.length} question{selected.length === 1 ? "" : "s"} selected
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setStep(1)} data-testid="test-back">
          Back
        </Button>
        <Button
          type="button"
          disabled={selected.length === 0 || mutation.isPending}
          onClick={() => mutation.mutate()}
          data-testid="create-test-submit"
        >
          {mutation.isPending ? "Creating..." : "Create test"}
        </Button>
      </div>
    </div>
  );
}
