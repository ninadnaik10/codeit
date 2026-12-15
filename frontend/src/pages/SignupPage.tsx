import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";

import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const schema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

export default function SignupPage() {
  const { user, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = form.formState;

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async ({ name, email, password }: FormValues) => {
    setServerError(null);
    try {
      await registerUser({ name, email, password });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  const fields = [
    { name: "name", label: "Name", type: "text", autoComplete: "name" },
    { name: "email", label: "Email", type: "email", autoComplete: "email" },
    { name: "password", label: "Password", type: "password", autoComplete: "new-password" },
    { name: "confirmPassword", label: "Confirm password", type: "password", autoComplete: "new-password" },
  ] as const;

  return (
    <AuthShell title="Create account" description="Join CodeIt and start coding.">
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate data-testid="signup-form">
        {fields.map((f) => (
          <div key={f.name} className="space-y-1">
            <Label htmlFor={`signup-${f.name}`}>{f.label}</Label>
            <Input
              id={`signup-${f.name}`}
              type={f.type}
              autoComplete={f.autoComplete}
              data-testid={`signup-${f.name}`}
              {...form.register(f.name)}
            />
            {errors[f.name] && (
              <p role="alert" className="text-sm text-destructive">
                {errors[f.name]?.message}
              </p>
            )}
          </div>
        ))}
        {serverError && (
          <p role="alert" className="text-sm text-destructive" data-testid="signup-error">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting} data-testid="signup-submit">
          {isSubmitting ? "Creating account..." : "Sign up"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
