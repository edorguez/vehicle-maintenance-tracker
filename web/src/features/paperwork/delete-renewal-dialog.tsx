"use client";

import { Dialog } from "radix-ui";
import type { RefObject } from "react";
import { restoreDialogFocus } from "@/components/ui/restore-focus";

type DeleteRenewalDialogProps = {
  type: string;
  pending: boolean;
  problem: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  triggerRef?: RefObject<HTMLElement | null>;
};

/**
 * Deletion is irreversible, so it asks first. Radix Dialog supplies the focus
 * trap, Escape handling and aria wiring the accessibility pass needs.
 */
export function DeleteRenewalDialog({
  type,
  pending,
  problem,
  onOpenChange,
  onConfirm,
  triggerRef,
}: DeleteRenewalDialogProps) {
  return (
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bay/85" />
        <Dialog.Content
          onCloseAutoFocus={(event) => restoreDialogFocus(event, triggerRef)}
          className="fixed left-1/2 top-1/2 z-50 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-line bg-panel p-5 text-ink"
        >
          <Dialog.Title className="font-display text-title">
            Delete this renewal?
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-meta text-ink-muted">
            The {type.toLowerCase()} expiry date will leave your paperwork and Needs
            attention. This cannot be undone.
          </Dialog.Description>

          {problem !== null ? (
            <p role="alert" className="mt-3 text-meta text-alert">
              {problem}
            </p>
          ) : null}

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
              onClick={onConfirm}
              disabled={pending}
              className="rounded-control bg-alert px-3 py-1.5 text-meta font-semibold text-bay disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete renewal"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
