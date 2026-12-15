import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, type Problem } from "@/lib/api";
import { parseTestCasesFile, TESTCASE_FILE_ACCEPT } from "@/lib/testcaseFile";

const schema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
  testCases: z
    .array(
      z.object({
        input: z.string(),
        expectedOutput: z.string().min(1, "Expected output is required"),
        hidden: z.boolean(),
      }),
    )
    .min(1, "Add at least one test case"),
});

type FormValues = z.infer<typeof schema>;

interface CreateQuestionFormProps {
  groupId: string | null;
  onCreated?: (problem: Problem) => void;
}

export function CreateQuestionForm({ groupId, onCreated }: CreateQuestionFormProps) {
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", description: "", testCases: [{ input: "", expectedOutput: "", hidden: false }] },
  });
  const { fields, append, remove, replace } = useFieldArray({ control: form.control, name: "testCases" });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const cases = parseTestCasesFile(file.name, await file.text());
      replace(cases.map((c) => ({ input: c.input, expectedOutput: c.expectedOutput, hidden: c.hidden ?? false })));
      toast.success(`Loaded ${cases.length} test cases from ${file.name}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  const mutation = useMutation({
    mutationFn: (values: FormValues) => api.createProblem({ ...values, groupId }),
    onSuccess: (problem) => {
      toast.success(`Question "${problem.title}" created`);
      if (groupId) void queryClient.invalidateQueries({ queryKey: ["group", groupId, "problems"] });
      void queryClient.invalidateQueries({ queryKey: ["problems"] });
      form.reset();
      onCreated?.(problem);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4" noValidate>
      <div className="space-y-1">
        <Label htmlFor="question-title">Title</Label>
        <Input id="question-title" data-testid="question-title-input" {...form.register("title")} />
        {errors.title && (
          <p role="alert" className="text-sm text-destructive">
            {errors.title.message}
          </p>
        )}
      </div>
      <div className="space-y-1">
        <Label htmlFor="question-description">Description (markdown)</Label>
        <Textarea
          id="question-description"
          rows={5}
          data-testid="question-description-input"
          {...form.register("description")}
        />
        {errors.description && (
          <p role="alert" className="text-sm text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Test cases</Label>
          <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" asChild>
            <label className="cursor-pointer">
              <Upload className="mr-1 h-4 w-4" />
              Upload file
              <input
                type="file"
                accept={TESTCASE_FILE_ACCEPT}
                className="sr-only"
                data-testid="testcase-file-input"
                onChange={(e) => void handleFile(e)}
              />
            </label>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="add-testcase-button"
            onClick={() => append({ input: "", expectedOutput: "", hidden: false })}
          >
            <Plus className="mr-1 h-4 w-4" />
            Add test case
          </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          File formats: JSON <code>[{"{"}"input": "1 2", "expectedOutput": "3", "hidden": false{"}"}]</code> or CSV with
          header <code>input,expectedOutput,hidden</code>. Uploading replaces the cases below.
        </p>
        {fields.map((field, i) => (
          <div key={field.id} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2" data-testid={`testcase-${i}`}>
            <div className="space-y-1">
              <Label htmlFor={`tc-input-${i}`}>Input {i + 1}</Label>
              <Textarea
                id={`tc-input-${i}`}
                rows={2}
                className="font-mono text-xs"
                data-testid={`testcase-input-${i}`}
                {...form.register(`testCases.${i}.input`)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`tc-output-${i}`}>Expected output {i + 1}</Label>
              <Textarea
                id={`tc-output-${i}`}
                rows={2}
                className="font-mono text-xs"
                data-testid={`testcase-output-${i}`}
                {...form.register(`testCases.${i}.expectedOutput`)}
              />
              {errors.testCases?.[i]?.expectedOutput && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.testCases[i]?.expectedOutput?.message}
                </p>
              )}
            </div>
            <div className="flex items-center justify-between sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" data-testid={`testcase-hidden-${i}`} {...form.register(`testCases.${i}.hidden`)} />
                Hidden
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove(i)}
                disabled={fields.length === 1}
                aria-label={`Remove test case ${i + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
        {errors.testCases?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.testCases.message}
          </p>
        )}
      </div>
      <Button type="submit" disabled={mutation.isPending} data-testid="create-question-submit">
        {mutation.isPending ? "Saving..." : "Create question"}
      </Button>
    </form>
  );
}
