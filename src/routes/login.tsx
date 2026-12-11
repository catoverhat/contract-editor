import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DEMO_USERS, login, ROLE_LABEL } from "@/mock-api/api";

export const Route = createFileRoute("/login")({ component: Login });

// Mock of the company sign-in: pick an account, no password. The real app redirects to SSO.
function Login() {
  const navigate = useNavigate();
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in to Contract Editor</CardTitle>
          <CardDescription>
            Mock sign-in: choose a demo account. The real app uses the
            company&apos;s single sign-on, and your role comes from your SSO
            group. Never enter a real password here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {DEMO_USERS.map((u) => (
            <Button
              key={u.id}
              variant="outline"
              className="h-auto w-full justify-start px-3 py-2 text-left"
              onClick={async () => {
                await login(u.id);
                await navigate({ to: "/" });
              }}
            >
              <span>
                <span className="block font-medium">{u.name}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {u.title} · {ROLE_LABEL[u.role]}
                </span>
              </span>
            </Button>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
