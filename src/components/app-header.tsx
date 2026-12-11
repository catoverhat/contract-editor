"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CURRENT_USER, useStore } from "@/lib/store";

export function AppHeader() {
  const { reset } = useStore();
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-semibold">
          Contract Editor{" "}
          <span className="font-normal text-muted-foreground">· mock</span>
        </Link>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="hidden sm:inline">
            Signed in as {CURRENT_USER} (Legal)
          </span>
          <Button variant="outline" size="sm" onClick={reset}>
            Reset demo
          </Button>
        </div>
      </div>
      <p className="border-t border-amber-200 bg-amber-50 py-1.5 text-center text-xs text-amber-900">
        Sample data only. Your changes are saved in this browser; nobody else
        sees them.
      </p>
    </header>
  );
}
