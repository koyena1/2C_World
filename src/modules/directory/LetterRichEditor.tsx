import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Letter editor: a contentEditable surface over the plain-text template format used everywhere else.
 *  - {{variable}} slots show as non-editable chips
 *  - **bold**, *italic*, __underline__ and "• " / "1. " list lines round-trip through the editor
 * The parent owns the text; this component only converts text <-> editable HTML.
 */

const CHIP_CLASS =
  'inline-flex items-center px-1.5 py-px mx-0.5 rounded-md text-[12px] font-medium align-baseline bg-[color:var(--cc-accent-soft)] text-[color:var(--cc-accent)] select-all';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const chipHtml = (key: string) => `<span contenteditable="false" data-var="${key}" class="${CHIP_CLASS}">${key}</span>`;

const inlineToHtml = (s: string) =>
  esc(s)
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => chipHtml(k))
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^\w])__([^_\n]+)__/g, '$1<u>$2</u>')
    .replace(/\*([^*\n]+)\*/g, '<i>$1</i>');

const BULLET = /^•\s?/;
const NUMBERED = /^\d+\.\s/;

export const bodyToHtml = (body: string): string => {
  const lines = body.split('\n');
  let html = '';
  for (let i = 0; i < lines.length; ) {
    if (BULLET.test(lines[i]) || NUMBERED.test(lines[i])) {
      const ordered = NUMBERED.test(lines[i]);
      const test = ordered ? NUMBERED : BULLET;
      let items = '';
      while (i < lines.length && test.test(lines[i])) {
        items += `<li>${inlineToHtml(lines[i].replace(test, '')) || '<br>'}</li>`;
        i++;
      }
      html += ordered ? `<ol class="list-decimal pl-5">${items}</ol>` : `<ul class="list-disc pl-5">${items}</ul>`;
      continue;
    }
    html += `<div>${inlineToHtml(lines[i]) || '<br>'}</div>`;
    i++;
  }
  return html;
};

const inlineText = (n: Node): string => {
  if (n.nodeType === Node.TEXT_NODE) return (n.textContent ?? '').replace(/\u00a0/g, ' ');
  if (!(n instanceof HTMLElement)) return '';
  if (n.dataset.var) return `{{${n.dataset.var}}}`;
  if (n.tagName === 'BR') return '\n';
  const inner = Array.from(n.childNodes).map(inlineText).join('');
  if (!inner.trim()) return inner;
  const style = n.style;
  const bold = n.tagName === 'B' || n.tagName === 'STRONG' || style.fontWeight === 'bold' || Number(style.fontWeight) >= 600;
  const italic = n.tagName === 'I' || n.tagName === 'EM' || style.fontStyle === 'italic';
  const under = n.tagName === 'U' || style.textDecoration.includes('underline') || style.textDecorationLine.includes('underline');
  let out = inner;
  if (under) out = `__${out}__`;
  if (italic) out = `*${out}*`;
  if (bold) out = `**${out}**`;
  return out;
};

/** Converts the editable DOM back to the template text. */
export const serializeEditor = (root: HTMLElement): string => {
  let out = '';
  const block = (text: string) => {
    if (out && !out.endsWith('\n')) out += '\n';
    out += `${text.replace(/\n$/, '')}\n`;
  };
  root.childNodes.forEach((child) => {
    if (child instanceof HTMLElement && (child.tagName === 'DIV' || child.tagName === 'P')) {
      block(child.childNodes.length === 1 && (child.firstChild as HTMLElement)?.tagName === 'BR' ? '' : inlineText(child));
    } else if (child instanceof HTMLElement && (child.tagName === 'UL' || child.tagName === 'OL')) {
      const ordered = child.tagName === 'OL';
      Array.from(child.children).forEach((li, idx) => block(`${ordered ? `${idx + 1}. ` : '• '}${inlineText(li)}`));
    } else {
      out += inlineText(child);
    }
  });
  return out.replace(/\n$/, '');
};

export interface LetterRichEditorHandle {
  /** Inserts {{key}} at the caret (or at the end when the editor never had focus). */
  insertVariable: (key: string) => void;
}

interface LetterRichEditorProps {
  value: string;
  onChange: (value: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  readOnly?: boolean;
  /** Extra toolbar content placed after the formatting buttons (e.g. the Variables menu). */
  toolbarExtra?: React.ReactNode;
  className?: string;
}

const TOOL =
  'w-7 h-7 inline-flex items-center justify-center rounded-md cc-text hover:bg-[color:var(--cc-accent-soft)] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none';
const TOOL_ON = 'bg-[color:var(--cc-accent-soft)] text-[color:var(--cc-accent)]';

export const LetterRichEditor = forwardRef<LetterRichEditorHandle, LetterRichEditorProps>(
  ({ value, onChange, onUndo, onRedo, canUndo, canRedo, readOnly, toolbarExtra, className }, ref) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const lastValue = useRef<string | null>(null);
    const savedRange = useRef<Range | null>(null);
    const [active, setActive] = useState({ bold: false, italic: false, underline: false });

    // Rewrite the DOM only when the text changed from outside (template switch, undo, variable insert at end).
    useEffect(() => {
      const root = rootRef.current;
      if (!root || value === lastValue.current) return;
      root.innerHTML = bodyToHtml(value);
      lastValue.current = value;
    }, [value]);

    const emit = useCallback(() => {
      const root = rootRef.current;
      if (!root) return;
      const text = serializeEditor(root);
      lastValue.current = text;
      onChange(text);
    }, [onChange]);

    // Remember the caret inside the editor so toolbar / palette clicks insert where the user was typing.
    useEffect(() => {
      const onSel = () => {
        const sel = window.getSelection();
        const root = rootRef.current;
        if (!sel || !sel.rangeCount || !root) return;
        const range = sel.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) return;
        savedRange.current = range.cloneRange();
        setActive({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
        });
      };
      document.addEventListener('selectionchange', onSel);
      return () => document.removeEventListener('selectionchange', onSel);
    }, []);

    const restoreSelection = () => {
      const root = rootRef.current;
      if (!root) return false;
      root.focus();
      const range = savedRange.current;
      if (!range || !root.contains(range.commonAncestorContainer)) return false;
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      return true;
    };

    const exec = (command: string, arg?: string) => {
      if (readOnly) return;
      restoreSelection();
      document.execCommand(command, false, arg);
      emit();
    };

    useImperativeHandle(ref, () => ({
      insertVariable: (key: string) => {
        if (readOnly) return;
        if (restoreSelection()) {
          document.execCommand('insertHTML', false, `${chipHtml(key)}&nbsp;`);
          emit();
        } else {
          onChange(`${value}${value && !value.endsWith(' ') && !value.endsWith('\n') ? ' ' : ''}{{${key}}}`);
        }
      },
    }));

    const onKeyDown = (e: React.KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        onUndo();
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        onRedo();
      }
    };

    // Toolbar buttons keep the editor's selection (mousedown would otherwise blur it).
    const keep = (e: React.MouseEvent) => e.preventDefault();

    return (
      <div className={cn('rounded-xl border border-[color:var(--cc-card-border)] bg-[color:var(--cc-card-bg)] flex flex-col min-h-0', className)}>
        <div className="flex items-center gap-0.5 flex-wrap px-2 py-1.5 border-b border-[color:var(--cc-divider)]" role="toolbar" aria-label="Formatting">
          <button type="button" className={cn(TOOL, active.bold && TOOL_ON)} onMouseDown={keep} onClick={() => exec('bold')} disabled={readOnly} aria-pressed={active.bold} title="Bold (Ctrl+B)">
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={cn(TOOL, active.italic && TOOL_ON)} onMouseDown={keep} onClick={() => exec('italic')} disabled={readOnly} aria-pressed={active.italic} title="Italic (Ctrl+I)">
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={cn(TOOL, active.underline && TOOL_ON)} onMouseDown={keep} onClick={() => exec('underline')} disabled={readOnly} aria-pressed={active.underline} title="Underline (Ctrl+U)">
            <Underline className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-5 mx-1 bg-[color:var(--cc-divider)]" aria-hidden />
          <button type="button" className={TOOL} onMouseDown={keep} onClick={() => exec('insertUnorderedList')} disabled={readOnly} title="Bulleted list">
            <List className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={TOOL} onMouseDown={keep} onClick={() => exec('insertOrderedList')} disabled={readOnly} title="Numbered list">
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          {toolbarExtra && (
            <>
              <span className="w-px h-5 mx-1 bg-[color:var(--cc-divider)]" aria-hidden />
              {toolbarExtra}
            </>
          )}
          <span className="ml-auto flex items-center gap-0.5">
            <button type="button" className={TOOL} onMouseDown={keep} onClick={onUndo} disabled={readOnly || !canUndo} title="Undo (Ctrl+Z)">
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" className={TOOL} onMouseDown={keep} onClick={onRedo} disabled={readOnly || !canRedo} title="Redo (Ctrl+Y)">
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
        <div
          ref={rootRef}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Letter content"
          onInput={emit}
          onKeyDown={onKeyDown}
          className="flex-1 min-h-[14rem] max-h-[22rem] overflow-y-auto px-4 py-3 text-[13px] leading-relaxed cc-title outline-none [&_div]:min-h-[1.25rem] [&_li]:my-0.5"
        />
      </div>
    );
  }
);
LetterRichEditor.displayName = 'LetterRichEditor';
