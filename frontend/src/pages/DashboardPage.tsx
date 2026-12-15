import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { CreateGroupForm } from "@/components/CreateGroupForm";
import { ErrorBlock, LoadingBlock } from "@/components/QueryStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, type Group } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function GroupList({ groups, role, testId }: { groups: Group[]; role: "admin" | "member"; testId: string }) {
  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">{role === "admin" ? "You have not created any groups." : "You have not joined any groups."}</p>;
  }
  return (
    <ul className="divide-y" data-testid={testId}>
      {groups.map((g) => (
        <li key={g.id} className="flex items-center gap-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{g.name}</div>
            <div className="truncate text-xs text-muted-foreground">{g.description}</div>
          </div>
          <Badge variant="outline" className="font-mono">
            {g.id}
          </Badge>
          <Button asChild size="sm" variant="secondary" data-testid={`view-group-${g.id}`}>
            <Link to={`/groups/${g.id}`}>View</Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const groups = useQuery({ queryKey: ["groups"], queryFn: api.listGroups });

  const join = useMutation({
    mutationFn: (id: string) => api.joinGroup(id),
    onSuccess: (group) => {
      toast.success(`Joined "${group.name}"`);
      setCode("");
      void queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const trimmed = code.trim().toLowerCase();
  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    if (trimmed) join.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold" data-testid="dashboard-welcome">
        Welcome, {user?.name}
      </h1>
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Join a group</CardTitle>
            <CardDescription>Enter the 8-character group code.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onJoin} className="flex gap-2">
              <Label htmlFor="join-code" className="sr-only">
                Group code
              </Label>
              <Input
                id="join-code"
                placeholder="Group code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={8}
                data-testid="join-group-input"
              />
              <Button type="submit" disabled={!trimmed || join.isPending} data-testid="join-group-button">
                Join
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Create a group</CardTitle>
            <CardDescription>Create your own group and invite others to code.</CardDescription>
          </CardHeader>
          <CardContent>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="create-group-button">Create group</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create group</DialogTitle>
                  <DialogDescription>Members join using the generated code.</DialogDescription>
                </DialogHeader>
                <CreateGroupForm
                  onCreated={(g) => {
                    setDialogOpen(false);
                    navigate(`/groups/${g.id}`);
                  }}
                />
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Practice</CardTitle>
            <CardDescription>Begin your coding journey on CodeIt today.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" data-testid="practice-link">
              <Link to="/practice">Browse problems</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
      {groups.isPending ? (
        <LoadingBlock />
      ) : groups.isError ? (
        <ErrorBlock error={groups.error} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Groups you manage</CardTitle>
            </CardHeader>
            <CardContent>
              <GroupList groups={groups.data.admin} role="admin" testId="admin-groups" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Joined groups</CardTitle>
            </CardHeader>
            <CardContent>
              <GroupList groups={groups.data.member} role="member" testId="member-groups" />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
