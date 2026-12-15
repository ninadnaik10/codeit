import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

function summary(markdown: string): string {
  const text = markdown.replace(/[#*`>_[\]()-]/g, "").replace(/\s+/g, " ").trim();
  return text.length > 140 ? `${text.slice(0, 140)}...` : text;
}

export default function PracticePage() {
  const [search, setSearch] = useState("");
  const problems = useQuery({ queryKey: ["problems"], queryFn: api.listProblems });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="flex-1 text-3xl font-bold">Practice problems</h1>
        <Input
          className="max-w-xs"
          placeholder="Search problems"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="problem-search"
        />
      </div>
      {problems.isPending ? (
        <LoadingBlock />
      ) : problems.isError ? (
        <ErrorBlock error={problems.error} />
      ) : (
        (() => {
          const q = search.trim().toLowerCase();
          const list = problems.data.filter((p) => !q || p.title.toLowerCase().includes(q));
          if (list.length === 0) return <p className="text-sm text-muted-foreground">No problems found.</p>;
          return (
            <div className="grid gap-4 md:grid-cols-2" data-testid="problem-list">
              {list.map((p) => (
                <Card key={p.id} data-testid={`problem-card-${p.id}`}>
                  <CardHeader className="flex-row items-start gap-4 space-y-0">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg">{p.title}</CardTitle>
                      <CardDescription>{summary(p.description)}</CardDescription>
                    </div>
                    <Button asChild size="sm" data-testid={`practice-problem-${p.id}`}>
                      <Link to={`/practice/${p.id}`}>Solve</Link>
                    </Button>
                  </CardHeader>
                </Card>
              ))}
            </div>
          );
        })()
      )}
    </div>
  );
}
