import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, type Group } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(100, "Name is too long"),
  description: z.string().trim().max(1000, "Description is too long"),
});

type FormValues = z.infer<typeof schema>;

export function CreateGroupForm({ onCreated }: { onCreated?: (group: Group) => void }) {
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: "", description: "" } });
  const mutation = useMutation({
    mutationFn: (values: FormValues) => api.createGroup(values),
    onSuccess: (group) => {
      toast.success(`Group "${group.name}" created. Code: ${group.id}`);
      void queryClient.invalidateQueries({ queryKey: ["groups"] });
      form.reset();
      onCreated?.(group);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4" noValidate>
      <div className="space-y-1">
        <Label htmlFor="group-name">Name</Label>
        <Input id="group-name" data-testid="group-name-input" {...form.register("name")} />
        {errors.name && (
          <p role="alert" className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>
      <div className="space-y-1">
        <Label htmlFor="group-description">Description</Label>
        <Textarea id="group-description" data-testid="group-description-input" {...form.register("description")} />
        {errors.description && (
          <p role="alert" className="text-sm text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>
      <Button type="submit" disabled={mutation.isPending} data-testid="create-group-submit">
        {mutation.isPending ? "Creating..." : "Create group"}
      </Button>
    </form>
  );
}
