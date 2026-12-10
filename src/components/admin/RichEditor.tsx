"use client";
import { useEffect, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import { TableKit } from "@tiptap/extension-table";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote,
  Redo2, RemoveFormatting, Strikethrough, Table as TableIcon, Underline as UnderlineIcon, Undo2, Unlink, Video as YoutubeIcon,
} from "lucide-react";
import { MediaPicker } from "./MediaPicker";

export type EditorStats = { words: number; characters: number };

/** Article body editor. Output is HTML; the server sanitises it again before saving. */
export function RichEditor({ initialHtml, onChange, onStats }: { initialHtml: string; onChange: (html: string) => void; onStats?: (s: EditorStats) => void }) {
  // Counted when the editor is ready and after every change. (Reading the counter through useEditorState
  // gave 0 for an opened article until the first keystroke, which kept "Update article" disabled.)
  const [stats, setStats] = useState<EditorStats>({ words: 0, characters: 0 });
  const measure = (e: Editor) => {
    const cc = e.storage.characterCount as { words: () => number; characters: () => number };
    setStats({ words: cc.words(), characters: cc.characters() });
  };
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", protocols: ["https", "http", "mailto", "tel"], HTMLAttributes: { rel: null, target: null } },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      Youtube.configure({ nocookie: true, modestBranding: true, controls: true, width: 640, height: 360 }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
      Placeholder.configure({ placeholder: "समाचार यहाँ लेख्नुहोस्… (Paste from Word or Google Docs works too)" }),
      CharacterCount,
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: { class: "article-body min-h-[420px] px-5 py-4 focus:outline-none", "aria-label": "Article body", role: "textbox", "aria-multiline": "true" },
    },
    onCreate: ({ editor }) => measure(editor),
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
      measure(editor);
    },
  });

  useEffect(() => {
    onStats?.(stats);
  }, [stats, onStats]);

  return (
    <div className="editor-content overflow-clip rounded-lg border border-line bg-white focus-within:border-ink-2">
      {editor ? <Toolbar editor={editor} /> : <div className="h-11 border-b border-line bg-surface" />}
      <EditorContent editor={editor} />
      <div className="flex justify-end gap-4 border-t border-line bg-surface/60 px-4 py-1.5 text-xs tabular-nums text-muted">
        <span>{(stats?.words ?? 0).toLocaleString("en-IN")} words</span>
        <span>{(stats?.characters ?? 0).toLocaleString("en-IN")} characters</span>
      </div>
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [picker, setPicker] = useState(false);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }), bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"), link: e.isActive("link"), table: e.isActive("table"),
      left: e.isActive({ textAlign: "left" }), center: e.isActive({ textAlign: "center" }), right: e.isActive({ textAlign: "right" }),
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  const [ask, setAsk] = useState<null | "link" | "video">(null);
  const [value, setValue] = useState("");
  const openAsk = (kind: "link" | "video") => {
    setValue(kind === "link" ? ((editor.getAttributes("link").href as string | undefined) ?? "") : "");
    setAsk(kind);
  };
  const [askError, setAskError] = useState("");
  const submitAsk = () => {
    const v = value.trim();
    setAskError("");
    if (ask === "link") {
      if (!v) c().extendMarkRange("link").unsetLink().run();
      else if (!/^(https?:\/\/|mailto:|tel:)/i.test(v)) return setAskError("Start the address with https://");
      else c().extendMarkRange("link").setLink({ href: v }).run();
    } else if (ask === "video") {
      if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(v)) return setAskError("Paste a YouTube video address.");
      c().setYoutubeVideo({ src: v }).run();
    }
    setAsk(null);
  };

  const i = "h-4 w-4";

  return (
    // Sticks under the phone top bar (h-14) while writing; on phones the buttons are one row that swipes sideways.
    <div className="sticky top-14 z-20 border-b border-line bg-surface lg:top-0">
      <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto px-2 py-1.5 sm:flex-wrap" role="toolbar" aria-label="Formatting">
      <ToolButton label="Heading" on={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 className={i} /></ToolButton>
      <ToolButton label="Subheading" on={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 className={i} /></ToolButton>
      <Sep />
      <ToolButton label="Bold (Ctrl+B)" on={s.bold} onClick={() => c().toggleBold().run()}><Bold className={i} /></ToolButton>
      <ToolButton label="Italic (Ctrl+I)" on={s.italic} onClick={() => c().toggleItalic().run()}><Italic className={i} /></ToolButton>
      <ToolButton label="Underline (Ctrl+U)" on={s.underline} onClick={() => c().toggleUnderline().run()}><UnderlineIcon className={i} /></ToolButton>
      <ToolButton label="Strikethrough" on={s.strike} onClick={() => c().toggleStrike().run()}><Strikethrough className={i} /></ToolButton>
      <Sep />
      <ToolButton label="Bulleted list" on={s.bullet} onClick={() => c().toggleBulletList().run()}><List className={i} /></ToolButton>
      <ToolButton label="Numbered list" on={s.ordered} onClick={() => c().toggleOrderedList().run()}><ListOrdered className={i} /></ToolButton>
      <ToolButton label="Quote" on={s.quote} onClick={() => c().toggleBlockquote().run()}><Quote className={i} /></ToolButton>
      <ToolButton label="Divider" onClick={() => c().setHorizontalRule().run()}><Minus className={i} /></ToolButton>
      <Sep />
      <ToolButton label="Align left" on={s.left} onClick={() => c().setTextAlign("left").run()}><AlignLeft className={i} /></ToolButton>
      <ToolButton label="Align centre" on={s.center} onClick={() => c().setTextAlign("center").run()}><AlignCenter className={i} /></ToolButton>
      <ToolButton label="Align right" on={s.right} onClick={() => c().setTextAlign("right").run()}><AlignRight className={i} /></ToolButton>
      <Sep />
      <ToolButton label="Add link" on={s.link} onClick={() => openAsk("link")}><Link2 className={i} /></ToolButton>
      {s.link && <ToolButton label="Remove link" onClick={() => c().unsetLink().run()}><Unlink className={i} /></ToolButton>}
      <ToolButton label="Insert image" onClick={() => setPicker(true)}><ImagePlus className={i} /></ToolButton>
      <ToolButton label="Insert YouTube video" onClick={() => openAsk("video")}><YoutubeIcon className={i} /></ToolButton>
      <ToolButton label="Insert table" on={s.table} onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon className={i} /></ToolButton>
      {s.table && (
        <span className="ml-1 flex shrink-0 items-center gap-1 text-xs">
          <button type="button" className="btn btn-sm" onClick={() => c().addRowAfter().run()}>+ Row</button>
          <button type="button" className="btn btn-sm" onClick={() => c().addColumnAfter().run()}>+ Column</button>
          <button type="button" className="btn btn-sm" onClick={() => c().deleteRow().run()}>− Row</button>
          <button type="button" className="btn btn-sm" onClick={() => c().deleteColumn().run()}>− Column</button>
          <button type="button" className="btn-danger btn-sm" onClick={() => c().deleteTable().run()}>Delete table</button>
        </span>
      )}
      <Sep />
      <ToolButton label="Clear formatting" onClick={() => c().unsetAllMarks().clearNodes().run()}><RemoveFormatting className={i} /></ToolButton>
      <ToolButton label="Undo (Ctrl+Z)" disabled={!s.undo} onClick={() => c().undo().run()}><Undo2 className={i} /></ToolButton>
      <ToolButton label="Redo (Ctrl+Shift+Z)" disabled={!s.redo} onClick={() => c().redo().run()}><Redo2 className={i} /></ToolButton>
      </div>
      {ask && (
        <div className="flex w-full flex-wrap items-center gap-2 border-t border-line px-2 py-1.5">
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); submitAsk(); }
              if (e.key === "Escape") setAsk(null);
            }}
            placeholder={ask === "link" ? "https://… (leave empty to remove the link)" : "https://www.youtube.com/watch?v=…"}
            aria-label={ask === "link" ? "Link address" : "YouTube address"}
            className="input h-10 min-w-0 flex-1 basis-full py-1 text-sm sm:h-8 sm:basis-auto sm:min-w-[240px]"
          />
          <button type="button" className="btn-primary btn-sm" onClick={submitAsk}>{ask === "link" ? "Apply link" : "Insert video"}</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setAsk(null)}>Cancel</button>
          {askError && <span role="alert" className="text-xs text-red-700">{askError}</span>}
        </div>
      )}
      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        title="Insert image"
        onSelect={(m) => c().setImage({ src: m.url, alt: m.alt_text ?? "", title: m.caption ?? undefined }).run()}
      />
    </div>
  );
}

function ToolButton({ on, label, onClick, children, disabled }: { on?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded transition lg:h-8 lg:w-8 disabled:opacity-30 ${on ? "bg-ink text-white" : "text-ink-2 hover:bg-white"}`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-line" />;
}
