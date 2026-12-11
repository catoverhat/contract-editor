"use client";

import Link from "next/link";
import { useState } from "react";
import { ProjectBadges, StatusBadge } from "@/components/status-badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/utils";

export function ContractList() {
  const { contracts, ready } = useStore();
  const [project, setProject] = useState("all");
  const [query, setQuery] = useState("");
  if (!ready) return null;

  const projects = [...new Set(contracts.flatMap((c) => c.projects))].sort(
    (a, b) => a.localeCompare(b),
  );
  const items = [
    { value: "all", label: "All projects" },
    ...projects.map((p) => ({ value: p, label: p })),
  ];
  const q = query.trim().toLowerCase();
  const rows = contracts.filter(
    (c) =>
      (project === "all" || c.projects.includes(project)) &&
      `${c.title} ${c.key}`.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Contracts</h1>
        <p className="text-sm text-muted-foreground">
          Edit the text of any contract. Flows keep calling it by the same key
          and get the new text as soon as you publish.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search contracts"
          placeholder="Search by title or key"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-xs bg-background"
        />
        <Select
          items={items}
          value={project}
          onValueChange={(v) => setProject(v ?? "all")}
        >
          <SelectTrigger
            aria-label="Filter by project"
            className="w-48 bg-background"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract</TableHead>
              <TableHead>Language</TableHead>
              <TableHead>Used by</TableHead>
              <TableHead>Live version</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c._id}>
                <TableCell>
                  {/* shortcut: static export writes prefetch files at paths the client doesn't request (404s on Pages); drop prefetch={false} once the app has a server. */}
                  <Link
                    href={`/contracts/${c._id}/`}
                    prefetch={false}
                    className="font-medium hover:underline"
                  >
                    {c.title}
                  </Link>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {c.key}
                  </span>
                </TableCell>
                <TableCell className="uppercase">{c.locale}</TableCell>
                <TableCell>
                  <ProjectBadges projects={c.projects} />
                </TableCell>
                <TableCell>
                  v{c.published.version}
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(c.published.publishedAt)}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusBadge contract={c} />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-8 text-center text-muted-foreground"
                >
                  No contracts match.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
