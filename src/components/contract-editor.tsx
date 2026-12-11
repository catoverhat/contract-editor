import { EditorContent, mergeAttributes, Node, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  BoldIcon,
  BracesIcon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Placeholder } from "@/lib/contracts";

// {{name}} becomes one locked chip, so legal can move or delete it but never mistype it.
const Field = Node.create({
  name: "field",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return {
      name: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-field") ?? "",
        renderHTML: (attrs) => ({ "data-field": attrs.name }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-field]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { class: "field-chip" }),
      `{{${node.attrs.name}}}`,
    ];
  },
  renderText({ node }) {
    return `{{${node.attrs.name}}}`;
  },
});

const toEditor = (html: string) =>
  html.replace(/\{\{(\w+)\}\}/g, '<span data-field="$1"></span>');
const fromEditor = (html: string) =>
  html.replace(/<span[^>]*data-field="(\w+)"[^>]*>[^<]*<\/span>/g, "{{$1}}");

export function ContractEditor({
  initialHtml,
  placeholders,
  editable,
  onChange,
}: {
  initialHtml: string;
  placeholders: Placeholder[];
  editable: boolean;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    editable,
    // Only what a contract needs. Anything else pasted in (scripts, styles, Word markup) is dropped.
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
        link: false,
        trailingNode: false,
      }),
      Field,
    ],
    content: toEditor(initialHtml),
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: "contract-html min-h-[420px] px-5 py-4 focus:outline-none",
        "aria-label": "Contract text",
      },
    },
    onUpdate: ({ editor }) => onChange(fromEditor(editor.getHTML())),
  });

  if (!editor) return <div className="min-h-[470px]" />;
  const chain = () => editor.chain().focus();

  if (!editable) return <EditorContent editor={editor} />;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1 border-b p-1.5">
        <Tool
          label="Bold"
          active={editor.isActive("bold")}
          onClick={() => chain().toggleBold().run()}
        >
          <BoldIcon />
        </Tool>
        <Tool
          label="Italic"
          active={editor.isActive("italic")}
          onClick={() => chain().toggleItalic().run()}
        >
          <ItalicIcon />
        </Tool>
        <Tool
          label="Underline"
          active={editor.isActive("underline")}
          onClick={() => chain().toggleUnderline().run()}
        >
          <UnderlineIcon />
        </Tool>
        <Tool
          label="Section heading"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <Heading2Icon />
        </Tool>
        <Tool
          label="Subheading"
          active={editor.isActive("heading", { level: 3 })}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <Heading3Icon />
        </Tool>
        <Tool
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => chain().toggleBulletList().run()}
        >
          <ListIcon />
        </Tool>
        <Tool
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrderedIcon />
        </Tool>
        <Tool label="Undo" onClick={() => chain().undo().run()}>
          <Undo2Icon />
        </Tool>
        <Tool label="Redo" onClick={() => chain().redo().run()}>
          <Redo2Icon />
        </Tool>
        <span className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button type="button" variant="outline" size="sm" />}
          >
            <BracesIcon /> Insert field
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {placeholders.map((p) => (
              <DropdownMenuItem
                key={p.name}
                onClick={() =>
                  chain()
                    .insertContent({ type: "field", attrs: { name: p.name } })
                    .run()
                }
              >
                {p.label}
                <span className="ml-auto pl-4 font-mono text-xs text-muted-foreground">{`{{${p.name}}}`}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

function Tool({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant={active ? "secondary" : "ghost"}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
