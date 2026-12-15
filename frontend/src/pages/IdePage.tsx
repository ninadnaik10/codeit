import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { IdeWorkspace } from "@/components/IdeWorkspace";
import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { api } from "@/lib/api";

export default function IdePage() {
  const { problemId = "", testId } = useParams();
  const problem = useQuery({ queryKey: ["problem", problemId], queryFn: () => api.getProblem(problemId) });

  if (problem.isPending) return <LoadingBlock rows={6} />;
  if (problem.isError) return <ErrorBlock error={problem.error} />;
  return <IdeWorkspace key={problem.data.id} problem={problem.data} testId={testId ?? null} />;
}
