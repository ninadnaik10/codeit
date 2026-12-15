import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" data-testid="loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function ErrorBlock({ error }: { error: unknown }) {
  return (
    <div role="alert" data-testid="error" className="rounded-md border border-destructive/50 p-4 text-sm text-destructive">
      {errorMessage(error)}
    </div>
  );
}
