"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import {
  loginAction,
  resendConfirmationAction,
  type AuthActionState,
} from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AuthActionState = {
  status: "idle",
  message: "",
};

interface LoginFormProps {
  configured: boolean;
  nextPath?: string;
  queryMessage?: string | null;
}

export function LoginForm({
  configured,
  nextPath,
  queryMessage,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );
  const [resendState, resendAction, isResending] = useActionState(
    resendConfirmationAction,
    initialState
  );

  const activeAlert =
    resendState.status !== "idle" ? resendState : state;

  return (
    <div className="mt-6 space-y-4">
      <form action={formAction} className="space-y-4" noValidate>
        {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

        {queryMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{queryMessage}</span>
          </div>
        ) : null}

        {activeAlert.status === "error" && activeAlert.message ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{activeAlert.message}</span>
          </div>
        ) : null}

        {activeAlert.status === "success" && activeAlert.message ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{activeAlert.message}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email Address</Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="student@example.com"
            required
            disabled={!configured || isPending}
            hasError={Boolean(state.fieldErrors?.email)}
          />
          {state.fieldErrors?.email ? (
            <p className="text-xs font-medium text-red-700 dark:text-red-400">
              {state.fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            disabled={!configured || isPending}
            hasError={Boolean(state.fieldErrors?.password)}
          />
          {state.fieldErrors?.password ? (
            <p className="text-xs font-medium text-red-700 dark:text-red-400">
              {state.fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          className="w-full"
          disabled={!configured || isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Signing In...
            </>
          ) : (
            "Sign In"
          )}
        </Button>
      </form>

      {state.needsEmailConfirmation && state.unconfirmedEmail ? (
        <form action={resendAction} className="pt-1">
          <input
            type="hidden"
            name="email"
            value={state.unconfirmedEmail}
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={isResending}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            {isResending
              ? "Resending Verification Email..."
              : `Resend verification email to ${state.unconfirmedEmail}`}
          </Button>
        </form>
      ) : null}

      <p className="text-center text-sm text-muted-foreground">
        New to the platform?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary hover:underline"
        >
          Create a student account
        </Link>
      </p>
    </div>
  );
}
