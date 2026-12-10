import type { RefObject } from "react";

/**
 * Puts focus back on the control that opened a Radix dialog.
 *
 * Radix only restores focus automatically for its own `Dialog.Trigger`. These
 * dialogs open from ordinary buttons in the page, so each one passes the
 * trigger ref and this handler. When the trigger has left the page (a report or
 * delete that changes the status around it), the default is left alone and the
 * owning screen decides where focus goes next.
 */
export function restoreDialogFocus(
  event: Event,
  triggerRef?: RefObject<HTMLElement | null>,
): void {
  const trigger = triggerRef?.current;

  if (trigger?.isConnected) {
    event.preventDefault();
    trigger.focus();
  }
}
