import { Link, useRouter } from "@tanstack/react-router";
import { CircleCheckIcon, LockIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ContractEditor } from "@/components/contract-editor";
import { ProjectBadges, StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { VersionDiff } from "@/components/version-diff";
import {
  type Contract,
  type ContractVersion,
  checkPublish,
  fillPlaceholders,
  isStale,
} from "@/lib/contracts";
import { formatDate } from "@/lib/utils";
import {
  ApiError,
  discardDraft,
  getFlowContract,
  publish,
  saveDraft,
  type User,
} from "@/mock-api/api";

export function ContractView({
  contract,
  versions,
  projects,
  user,
}: {
  contract: Contract;
  versions: ContractVersion[];
  projects: string[];
  user: User;
}) {
  const router = useRouter();
  const canEdit = user.role === "legal-editor";
  const [html, setHtml] = useState<string | null>(null); // editor text, null until legal types
  const [editorKey, setEditorKey] = useState(0); // bump to reload the editor from saved data
  const [tab, setTab] = useState("edit");

  const saved = contract.draft?.html ?? contract.published.html;
  const current = html ?? saved;
  const unsaved = current !== saved;
  // The live version this text started from. The API refuses to publish over a newer one.
  const basedOnVersion =
    contract.draft?.basedOnVersion ?? contract.published.version;
  const stale = isStale(contract, basedOnVersion);
  const examples = Object.fromEntries(
    contract.placeholders.map((p) => [p.name, p.example]),
  );

  // Call the API, reload this page's data, then report. Returns whether it worked.
  async function run(
    action: () => Promise<unknown>,
    success: string,
    reloadEditor = false,
  ) {
    try {
      await action();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      toast.error(e.message, {
        description: e.problems.join(" ") || undefined,
      });
      await router.invalidate(); // a 409 means newer data exists: show it
      return false;
    }
    await router.invalidate();
    if (reloadEditor) {
      setHtml(null);
      setEditorKey((k) => k + 1);
    }
    toast.success(success);
    return true;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Link
          to="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← All contracts
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{contract.title}</h1>
          <StatusBadge contract={contract} />
        </div>
        <p className="text-sm text-muted-foreground">
          Live: version {contract.published.version}, published{" "}
          {formatDate(contract.published.publishedAt)} by{" "}
          {contract.published.publishedBy}
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="edit">{canEdit ? "Edit" : "Text"}</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="flows">What flows receive</TabsTrigger>
        </TabsList>

        <TabsContent
          value="edit"
          className="grid gap-4 lg:grid-cols-[1fr_300px]"
        >
          <div className="space-y-3">
            <div className="rounded-lg border bg-background">
              <ContractEditor
                key={editorKey}
                // Tabs unmount hidden panels, so remounts must start from unsaved text too.
                initialHtml={current}
                placeholders={contract.placeholders}
                editable={canEdit}
                onChange={setHtml}
              />
            </div>
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto text-sm text-muted-foreground">
                  {unsaved
                    ? "Unsaved changes."
                    : contract.draft
                      ? `Draft saved ${formatDate(contract.draft.updatedAt)} by ${contract.draft.updatedBy}. Flows still get version ${contract.published.version}.`
                      : "This is the live text. Changes stay private until you publish."}
                </p>
                {contract.draft && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      run(
                        () => discardDraft(contract._id),
                        "Draft discarded.",
                        true,
                      )
                    }
                  >
                    Discard draft
                  </Button>
                )}
                <Button
                  variant="outline"
                  disabled={!unsaved && !stale}
                  onClick={async () => {
                    const ok = await run(
                      () =>
                        saveDraft(contract._id, {
                          html: current,
                          basedOnVersion: contract.published.version,
                        }),
                      "Draft saved. Flows don't see it until you publish.",
                    );
                    if (ok) setHtml(null);
                  }}
                >
                  Save draft
                </Button>
                <PublishDialog
                  contract={contract}
                  html={current}
                  basedOnVersion={basedOnVersion}
                  onPublish={(changeNote) =>
                    run(
                      () =>
                        publish(contract._id, {
                          html: current,
                          changeNote,
                          basedOnVersion,
                        }),
                      `Version ${contract.published.version + 1} is live.`,
                      true,
                    )
                  }
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Read-only. Only legal editors can change contracts.
              </p>
            )}
          </div>
          <LockedFields contract={contract} />
        </TabsContent>

        <TabsContent value="preview" className="space-y-2">
          <p className="text-sm text-muted-foreground">
            The text in the editor, filled with example values as a flow would
            fill it.
          </p>
          <div
            className="contract-html rounded-lg border bg-background p-6"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: limited to the editor's allowed tags, and values are escaped
            dangerouslySetInnerHTML={{
              __html: fillPlaceholders(current, examples),
            }}
          />
        </TabsContent>

        <TabsContent value="history">
          <History
            contract={contract}
            versions={versions}
            onRestore={
              canEdit
                ? async (v) => {
                    const ok = await run(
                      () =>
                        saveDraft(contract._id, {
                          html: v.html,
                          basedOnVersion: contract.published.version,
                        }),
                      `Version ${v.version} copied into a draft. Review it, then publish to make it live.`,
                      true,
                    );
                    if (ok) setTab("edit");
                  }
                : undefined
            }
          />
        </TabsContent>

        <TabsContent value="flows">
          <FlowView contract={contract} projects={projects} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function LockedFields({ contract }: { contract: Contract }) {
  return (
    <Card size="sm" className="h-fit">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockIcon className="size-4" /> Set by developers
        </CardTitle>
        <CardDescription>
          Flows use these to find and fill this contract, so they can't be
          changed here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <dl className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2">
          <dt className="text-muted-foreground">Key</dt>
          <dd className="font-mono">{contract.key}</dd>
          <dt className="text-muted-foreground">Language</dt>
          <dd className="uppercase">{contract.locale}</dd>
          <dt className="text-muted-foreground">Used by</dt>
          <dd>
            <ProjectBadges projects={contract.projects} />
          </dd>
        </dl>
        <div>
          <p className="mb-1.5 font-medium">Fields the flows fill in</p>
          <ul className="space-y-1.5">
            {contract.placeholders.map((p) => (
              <li
                key={p.name}
                className="flex items-center justify-between gap-2"
              >
                <span>{p.label}</span>
                <code className="field-chip">{`{{${p.name}}}`}</code>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Each one must stay in the text. Use “Insert field” to put one back.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PublishDialog({
  contract,
  html,
  basedOnVersion,
  onPublish,
}: {
  contract: Contract;
  html: string;
  basedOnVersion: number;
  onPublish: (note: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const problems = checkPublish(contract, {
    html,
    changeNote: note,
    basedOnVersion,
  });
  const next = contract.published.version + 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setNote("");
      }}
    >
      <DialogTrigger render={<Button />}>Publish…</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish version {next}</DialogTitle>
          <DialogDescription>
            It goes live as soon as you publish. Version{" "}
            {contract.published.version} stays in the history.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5 text-sm">
          <p className="text-muted-foreground">
            These projects start showing it:
          </p>
          <ProjectBadges projects={contract.projects} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="change-note">What changed and why</Label>
          <Textarea
            id="change-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Notice period reduced to 15 days after the new policy"
          />
        </div>
        {problems.length > 0 ? (
          <Alert variant="destructive">
            <AlertTitle>Can't publish yet</AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : (
          <Alert>
            <CircleCheckIcon />
            <AlertTitle>All checks passed</AlertTitle>
            <AlertDescription>
              Every field the flows send is in the text, and nothing unknown was
              added.
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            disabled={problems.length > 0}
            onClick={async () => {
              await onPublish(note.trim());
              setOpen(false);
            }}
          >
            Publish version {next}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function History({
  contract,
  versions,
  onRestore,
}: {
  contract: Contract;
  versions: ContractVersion[]; // newest first
  onRestore?: (v: ContractVersion) => void;
}) {
  const [selected, setSelected] = useState(versions[0].version);
  const v = versions.find((x) => x.version === selected) ?? versions[0];
  const previous = versions.find((x) => x.version === v.version - 1);

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      <ul className="space-y-1">
        {versions.map((x) => (
          <li key={x.version}>
            <button
              type="button"
              onClick={() => setSelected(x.version)}
              aria-current={x.version === v.version}
              className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-background aria-[current=true]:bg-background aria-[current=true]:font-medium aria-[current=true]:shadow-sm"
            >
              Version {x.version}
              {x.version === contract.published.version && (
                <span className="ml-1.5 text-xs font-normal text-green-700">
                  live
                </span>
              )}
              <span className="block text-xs font-normal text-muted-foreground">
                {formatDate(x.publishedAt)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-medium">{v.changeNote}</p>
            <p className="text-xs text-muted-foreground">
              Version {v.version}, published {formatDate(v.publishedAt)} by{" "}
              {v.publishedBy}
            </p>
          </div>
          {onRestore && v.version !== contract.published.version && (
            <Button variant="outline" size="sm" onClick={() => onRestore(v)}>
              Restore as draft
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {previous
            ? `Changes from version ${previous.version}:`
            : "First version, nothing earlier to compare."}
        </p>
        <VersionDiff before={previous?.html ?? v.html} after={v.html} />
      </div>
    </div>
  );
}

type FlowResult = { status: number; body: unknown };

function FlowView({
  contract,
  projects,
}: {
  contract: Contract;
  projects: string[];
}) {
  const [project, setProject] = useState(contract.projects[0]);
  const [result, setResult] = useState<FlowResult | null>(null);
  const items = projects.map((p) => ({ value: p, label: p }));

  // The tab remounts on every visit, so this always reads the latest published version.
  useEffect(() => {
    getFlowContract(project, contract.key, contract.locale).then(
      (body) => setResult({ status: 200, body }),
      (e: ApiError) =>
        setResult({ status: e.status, body: { error: e.message } }),
    );
  }, [project, contract.key, contract.locale]);

  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm text-muted-foreground">
        What a flow gets when it asks for this contract. It always gets the
        latest published version, never a draft. A project that doesn't use this
        contract gets 404, so no flow can load another project's contract by
        mistake.
      </p>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">Calling project</span>
        <Select
          items={items}
          value={project}
          onValueChange={(p) => p && setProject(p)}
        >
          <SelectTrigger
            aria-label="Calling project"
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
      <pre className="overflow-x-auto rounded-lg border bg-background p-4 text-xs leading-relaxed">
        {`GET /api/projects/${project}/contracts/${contract.key}?locale=${contract.locale}\n`}
        {result && (
          <span
            className={
              result.status === 200 ? "text-green-700" : "text-red-700"
            }
          >
            {result.status === 200 ? "200 OK" : `${result.status} Not Found`}
          </span>
        )}
        {result && `\n\n${JSON.stringify(result.body, null, 2)}`}
      </pre>
      <p className="font-mono text-xs text-muted-foreground">
        {`MongoDB: db.contracts.findOne({ key: "${contract.key}", locale: "${contract.locale}", projects: "${project}" })`}
      </p>
    </div>
  );
}
