"use client";

import { Dialog } from "radix-ui";
import { useState, type RefObject } from "react";
import { restoreDialogFocus } from "@/components/ui/restore-focus";

type ReportProblemDialogProps = {
  open: boolean;
  componentName: string;
  pending: boolean;
  problem: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (note: string) => void;
  triggerRef?: RefObject<HTMLElement | null>;
};

/**
 * US-9: flagging a tracked component turns it Needs repair. docs/domain.md
 * requires a note of 1–1000 characters and keeps the reported day on the
 * server, so the form asks for the description only. Radix supplies the focus
 * trap and Escape handling the accessibility pass needs.
 */
export function ReportProblemDialog({
  open,
  componentName,
  pending,
  problem,
  onOpenChange,
  onSubmit,
  triggerRef,
}: ReportProblemDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bay/85" />
        <Dialog.Content
          onCloseAutoFocus={(event) => restoreDialogFocus(event, triggerRef)}
          className="fixed left-1/2 top-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-line bg-panel p-5 text-ink"
        >
          {/* Mounted only while open, so every open starts with an empty note. */}
          <ReportProblemFields
            componentName={componentName}
            pending={pending}
            problem={problem}
            onSubmit={onSubmit}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ReportProblemFields({
  componentName,
  pending,
  problem,
  onSubmit,
}: {
  componentName: string;
  pending: boolean;
  problem: string | null;
  onSubmit: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);

  function submit() {
    const trimmed = note.trim();

    if (trimmed.length === 0) {
      setNoteError("Describe the problem so it can be acted on.");
      return;
    }

    setNoteError(null);
    onSubmit(trimmed);
  }

  return (
    <>
      <Dialog.Title className="font-display text-title">Report a problem</Dialog.Title>
      <Dialog.Description className="mt-1 text-meta text-ink-muted">
        {componentName} shows Needs repair until a service record covers it or you
        delete the report.
      </Dialog.Description>

      <div className="mt-4 space-y-1.5">
        <label htmlFor="problem-note" className="block text-meta text-ink">
          What is wrong?
        </label>
        <textarea
          id="problem-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          aria-invalid={noteError === null ? undefined : true}
          aria-describedby={
            noteError === null ? "problem-note-hint" : "problem-note-hint problem-note-error"
          }
          className="w-full resize-y rounded-control border border-line bg-bay px-3 py-2 text-body text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert"
        />
        <p id="problem-note-hint" className="text-label text-ink-muted">
          1–1000 characters.
        </p>
        {noteError === null ? null : (
          <p id="problem-note-error" role="alert" className="text-label text-alert">
            {noteError}
          </p>
        )}
      </div>

      {problem === null ? null : (
        <p role="alert" className="mt-3 text-meta text-alert">
          {problem}
        </p>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Dialog.Close asChild>
          <button
            type="button"
            disabled={pending}
            className="rounded-control border border-line px-3 py-1.5 text-meta text-ink disabled:opacity-60"
          >
            Cancel
          </button>
        </Dialog.Close>
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="rounded-control bg-alert px-3 py-1.5 text-meta font-semibold text-bay disabled:opacity-60"
        >
          {pending ? "Reporting…" : "Report problem"}
        </button>
      </div>
    </>
  );
}
