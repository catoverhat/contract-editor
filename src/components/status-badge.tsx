import { Badge } from "@/components/ui/badge";
import type { Contract } from "@/lib/contracts";

export function StatusBadge({ contract }: { contract: Contract }) {
  return contract.draft ? (
    <Badge
      variant="outline"
      className="border-amber-300 bg-amber-50 text-amber-800"
    >
      Draft pending
    </Badge>
  ) : (
    <Badge variant="secondary">Published</Badge>
  );
}

export function ProjectBadges({ projects }: { projects: string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {projects.map((p) => (
        <Badge key={p} variant="outline" className="font-mono">
          {p}
        </Badge>
      ))}
    </span>
  );
}
