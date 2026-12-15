import { Link } from "react-router-dom";

import bgImage from "@/assets/background.jpg";
import examImage from "@/assets/exampaper.png";
import groupImage from "@/assets/group2.jpg";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect } from "react";

import { wakeServer } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const features = [
  { title: "Practice", description: "Solve public problems in C, C++, Java and Python.", image: bgImage },
  { title: "Groups", description: "Create a group and invite others with an 8-character code.", image: groupImage },
  { title: "Tests", description: "Run timed coding exams and review every submission.", image: examImage },
];

export default function LandingPage() {
  const { user } = useAuth();
  useEffect(() => wakeServer(), []);
  return (
    <div className="min-h-screen">
      <div
        role="status"
        data-testid="render-warning"
        className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        This app runs on a Render free instance. The server sleeps when idle and can take about 60 seconds to wake up
        and respond. Your first request may be slow.
      </div>
      <header className="container flex h-16 items-center justify-between">
        <Logo className="h-10" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Button asChild data-testid="landing-dashboard">
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" data-testid="landing-login">
                <Link to="/login">Login</Link>
              </Button>
              <Button asChild data-testid="landing-signup">
                <Link to="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </header>
      <section className="container py-16 text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Start Scripting Your Success Story with CodeIt
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          A competitive coding and exam platform for learners and educators.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild size="lg">
            <Link to={user ? "/dashboard" : "/signup"}>Get started</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/practice">Practice</Link>
          </Button>
        </div>
      </section>
      <section className="container grid gap-6 pb-16 md:grid-cols-3">
        {features.map((f) => (
          <Card key={f.title} className="overflow-hidden">
            <img src={f.image} alt="" className="h-40 w-full object-cover" />
            <CardHeader>
              <CardTitle>{f.title}</CardTitle>
              <CardDescription>{f.description}</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </section>
    </div>
  );
}
