import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { logout, ROLE_LABEL, resetDemo, type User } from "@/mock-api/api";

export function AppHeader({ user }: { user: User }) {
  const navigate = useNavigate();
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="font-semibold whitespace-nowrap">
          Contract Editor{" "}
          <span className="font-normal text-muted-foreground">· mock</span>
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <span className="hidden text-right leading-tight sm:block">
            {user.name}
            <span className="block text-xs text-muted-foreground">
              {ROLE_LABEL[user.role]}
            </span>
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await logout();
              await navigate({ to: "/login" });
            }}
          >
            Sign out
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetDemo();
              location.reload(); // every open editor starts again from the sample data
            }}
          >
            Reset demo
          </Button>
        </div>
      </div>
      <p className="border-t border-amber-200 bg-amber-50 py-1.5 text-center text-xs text-amber-900">
        Sample data only. Changes are saved in this browser; nobody else sees
        them.
      </p>
    </header>
  );
}
