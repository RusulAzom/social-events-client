"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { clearCachedToken } from "@/lib/api";

export const POST_AUTH_ROUTE = "/upcoming-events";

export function useRequireAuth() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();
  const authenticated = !!session?.user;

  useEffect(() => {
    if (!isPending && !authenticated) {
      router.replace("/login");
    }
  }, [isPending, authenticated, router]);

  return { session, isPending, authenticated };
}

export function usePostAuthRedirect(authPagePath: string, isSubmitting: boolean) {
  const { data: session, isPending, refetch } = authClient.useSession();
  const router = useRouter();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isPending && !isSubmitting && session?.user) {
      router.replace(POST_AUTH_ROUTE);
    }
  }, [isPending, isSubmitting, session, router]);

  const completeAuthRedirect = useCallback(async () => {
    clearCachedToken();
    await refetch();
    router.refresh();
    router.replace(POST_AUTH_ROUTE);
    redirectTimerRef.current = setTimeout(() => {
      if (typeof window !== "undefined" && window.location.pathname === authPagePath) {
        window.location.assign(new URL(POST_AUTH_ROUTE, window.location.origin).toString());
      }
    }, 350);
  }, [authPagePath, refetch, router]);

  return { completeAuthRedirect };
}
