"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { CountUp } from "@/components/ui/count-up";
import { LogServiceForm } from "@/features/history/log-service-form";
import type { ComponentHealthResponse } from "@/lib/api-client";
import { formatMileage, formatRecordDate, formatUsd } from "@/lib/format";
import { motionPresets } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import { loadComponentHistory } from "../history";
import { displayForStatus } from "../status";
import { DeleteIssueDialog } from "./delete-issue-dialog";
import { deleteProblem, reportProblem } from "./issue-api";
import { ReportProblemDialog } from "./report-problem-dialog";

type ComponentDrawerProps = {
  component: ComponentHealthResponse;
  /** The car's current mileage, so logging service starts at today's reading. */
  currentMileage?: number;
  onClose: () => void;
};

/** Native focusable elements, in DOM order. */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A confirmation belongs in the live region only while it is still true. Once a
 * later service clears the problem, "marked as needing repair" must go quiet
 * instead of contradicting the status above it.
 */
type Announcement = {
  when: "needs-repair" | "no-issue";
  text: string;
};

/**
 * DESIGN.md garage: selecting a component opens a right drawer with its status,
 * last service, due, spend, history, Log service, Report a problem (or the open
 * problem with a delete action) and an Edit interval link. Below 900px the same
 * drawer is a bottom sheet.
 *
 * The drawer is not modal: the car and the panel stay operable, which keeps the
 * selection synchronized in both directions. It takes focus when it opens so a
 * keyboard or screen-reader user lands on the details, and Escape (or Close)
 * hands focus back to the row that opened it (store.clearSelection).
 */
export function ComponentDrawer({ component, currentMileage, onClose }: ComponentDrawerProps) {
  const display = displayForStatus(component.status);
  const untracked = component.group === "untracked";
  const issue = component.openIssue;
  const queryClient = useQueryClient();
  const drawerRef = useRef<HTMLElement>(null);
  const logTriggerRef = useRef<HTMLButtonElement>(null);
  const reportTriggerRef = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);

  const [logging, setLogging] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportPending, setReportPending] = useState(false);
  const [reportProblemMessage, setReportProblemMessage] = useState<string | null>(null);
  const [deletingIssue, setDeletingIssue] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteProblemMessage, setDeleteProblemMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  // Focus the drawer on open: a keyboard or screen-reader user hears the named
  // region and can tab through it instead of silently missing that details
  // appeared. (It renders last in the page so the fixed panel stays out of the
  // grid's flow, which is why it cannot rely on reading order.)
  useEffect(() => {
    drawerRef.current?.focus();
  }, []);

  // DESIGN.md Select: the camera eases to the part (in the scene) and the
  // drawer slides in for 0.3 s. Reduced motion opens it in place.
  useGSAP(
    () => {
      const node = drawerRef.current;

      if (node === null) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduce: "(prefers-reduced-motion: reduce)",
          wide: "(min-width: 900px)",
        },
        (context) => {
          const conditions = context.conditions ?? {};

          if (conditions.reduce) {
            return;
          }

          // A right drawer on desktop, a bottom sheet below 900 px: the same
          // element arrives from the edge it is anchored to.
          gsap.from(node, {
            xPercent: conditions.wide ? 100 : 0,
            yPercent: conditions.wide ? 0 : 100,
            duration: motionPresets.interaction.drawer,
            ease: motionPresets.ease,
          });
        },
      );
    },
    { scope: drawerRef },
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Radix dialogs dismiss on Escape and preventDefault; this drawer must
      // not close behind an open Log service, report or delete dialog.
      if (event.defaultPrevented || event.key !== "Escape") {
        return;
      }

      onClose();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // A report or delete unmounts the button Radix would restore focus to, and a
  // health refetch replaces the open issue. Put focus back on the drawer itself
  // once the new status has arrived instead of leaving it on <body>.
  const refocusOnHealthChange = useRef(false);
  useEffect(() => {
    if (!refocusOnHealthChange.current) {
      return;
    }

    refocusOnHealthChange.current = false;
    drawerRef.current?.focus();
  }, [issue]);

  async function submitReport(note: string) {
    setReportPending(true);
    setReportProblemMessage(null);

    const result = await reportProblem(component.key, note);
    setReportPending(false);

    if (!result.ok) {
      setReportProblemMessage(result.problem.message);
      return;
    }

    refocusOnHealthChange.current = true;
    setReporting(false);
    setAnnouncement({
      when: "needs-repair",
      text: `${component.name} is now marked as needing repair.`,
    });
    // Status is calculated on read: refetch instead of copying the issue locally.
    void queryClient.invalidateQueries({ queryKey: queryKeys.health });
  }

  async function confirmDelete() {
    if (issue === null) {
      return;
    }

    setDeletePending(true);
    setDeleteProblemMessage(null);

    const result = await deleteProblem(issue.id);
    setDeletePending(false);

    if (!result.ok) {
      setDeleteProblemMessage(result.problem.message);
      return;
    }

    refocusOnHealthChange.current = true;
    setDeletingIssue(false);
    setAnnouncement({
      when: "no-issue",
      text: `The problem report for ${component.name} was deleted.`,
    });
    void queryClient.invalidateQueries({ queryKey: queryKeys.health });
  }

  function openReportDialog() {
    setReportProblemMessage(null);
    setReporting(true);
  }

  function openDeleteDialog() {
    setDeleteProblemMessage(null);
    setDeletingIssue(true);
  }

  /**
   * The drawer stays non-modal for the pointer: the car and panel remain
   * clickable so selection stays synchronized. For the keyboard it behaves as
   * one surface: Tab cycles inside it, and Escape (or Close) returns focus to
   * the row that opened it. Dialogs it launches portal outside this node, so
   * their own Radix focus trap is never intercepted here.
   */
  function trapTab(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab") {
      return;
    }

    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (first === undefined || last === undefined) {
      return;
    }

    if (event.target === event.currentTarget) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }

    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <section
      ref={drawerRef}
      tabIndex={-1}
      aria-labelledby="component-drawer-heading"
      onKeyDown={trapTab}
      className="fixed inset-x-0 bottom-0 z-30 flex max-h-[70dvh] flex-col rounded-t-panel border-t border-scan/60 bg-panel text-ink min-[900px]:inset-y-0 min-[900px]:left-auto min-[900px]:right-0 min-[900px]:max-h-none min-[900px]:w-[22rem] min-[900px]:rounded-none min-[900px]:border-l min-[900px]:border-t-0"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line p-4">
        <div className="min-w-0">
          <h2 id="component-drawer-heading" className="truncate font-display text-title">
            {component.name}
          </h2>
          <p className={`mt-1 text-meta ${display.textClass}`}>
            <span aria-hidden="true">{display.symbol}</span> {display.label}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close component details"
          className="shrink-0 rounded-control border border-line px-2 py-1 text-meta text-ink"
        >
          Close
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* Mounted before it changes so the report and delete results are
            announced politely instead of silently. */}
        <p role="status" aria-label="Component status updates" className="sr-only">
          {announcementText(announcement, component)}
        </p>

        {untracked ? (
          <>
            <p className="text-meta text-ink-muted">No service interval</p>
            <p className="mt-1 text-meta text-ink-muted">
              Untracked components can still be tagged on service records.
            </p>
          </>
        ) : (
          <>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-meta">
              <dt className="text-ink-muted">Last serviced</dt>
              <dd className="font-mono tabular-nums">{lastServiced(component)}</dd>

              <dt className="text-ink-muted">Due</dt>
              <dd className="font-mono tabular-nums">{duePoint(component)}</dd>

              <dt className="text-ink-muted">Interval</dt>
              <dd className="font-mono tabular-nums">{intervalText(component)}</dd>

              <dt className="text-ink-muted">Spent on jobs including this</dt>
              <dd className="font-mono tabular-nums">
                <CountUp value={component.totalSpent} format={formatUsd} />
              </dd>
            </dl>
            {/* docs/domain.md and SPEC.md owner decision 3: intervals are generic. */}
            <p className="mt-2 text-label text-ink-muted">
              Generic estimate. Check your owner&apos;s manual.
            </p>
          </>
        )}

        {/* An open problem is the reason the status says Needs repair, so it
            sits with the status rather than at the end of the history. */}
        {issue === null ? null : (
          <section
            aria-labelledby="open-issue-heading"
            className="mt-3 rounded-control border border-alert/60 bg-alert/10 p-3"
          >
            <h3 id="open-issue-heading" className="font-display text-title text-alert">
              Open problem
            </h3>
            <p className="mt-1 text-meta text-ink">{issue.note}</p>
            <p className="mt-1 font-mono text-label text-ink-muted tabular-nums">
              Reported {formatRecordDate(issue.reportedOn)}
            </p>
            <button
              type="button"
              ref={deleteTriggerRef}
              onClick={openDeleteDialog}
              className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
            >
              Delete report
            </button>
          </section>
        )}

        <section aria-labelledby="component-history-heading" className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 id="component-history-heading" className="font-display text-title">
              History
            </h3>
            <Link
              href={`/history?component=${component.key}`}
              className="text-meta text-scan underline-offset-4 hover:underline"
            >
              View all in history
            </Link>
          </div>

          <ComponentHistory componentKey={component.key} />
        </section>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <button
            type="button"
            ref={logTriggerRef}
            onClick={() => setLogging(true)}
            className="rounded-control bg-scan px-3 py-1.5 text-meta font-semibold text-bay"
          >
            Log service
          </button>

          {/* Untracked components have no status to repair (docs/domain.md) and
              one open problem is allowed per tracked component. */}
          {untracked || issue !== null ? null : (
            <button
              type="button"
              ref={reportTriggerRef}
              onClick={openReportDialog}
              className="rounded-control border border-alert/60 px-3 py-1.5 text-meta text-alert"
            >
              Report a problem
            </button>
          )}

          {untracked ? null : (
            <Link
              href={settingsIntervalHref(component.key)}
              className="rounded-control border border-line px-3 py-1.5 text-meta text-ink hover:border-scan"
            >
              Edit interval
            </Link>
          )}
        </div>
      </div>

      <LogServiceForm
        open={logging}
        onOpenChange={setLogging}
        triggerRef={logTriggerRef}
        defaultComponentKeys={[component.key]}
        defaultMileage={currentMileage}
      />

      <ReportProblemDialog
        open={reporting}
        componentName={component.name}
        pending={reportPending}
        problem={reportProblemMessage}
        onOpenChange={setReporting}
        onSubmit={submitReport}
        triggerRef={reportTriggerRef}
      />

      <DeleteIssueDialog
        open={deletingIssue}
        componentName={component.name}
        pending={deletePending}
        problem={deleteProblemMessage}
        onOpenChange={setDeletingIssue}
        onConfirm={confirmDelete}
        triggerRef={deleteTriggerRef}
      />
    </section>
  );
}

/** Every list has loading, empty and error states (SPEC.md). */
function ComponentHistory({ componentKey }: { componentKey: string }) {
  const historyQuery = useQuery({
    queryKey: [...queryKeys.componentHistory, componentKey],
    queryFn: () => loadComponentHistory(componentKey),
  });

  if (historyQuery.isPending) {
    return (
      <p role="status" className="mt-2 text-meta text-ink-muted">
        Loading history…
      </p>
    );
  }

  if (historyQuery.isError) {
    return (
      <div role="alert" className="mt-2 rounded-control border border-alert/60 bg-alert/10 p-3">
        <p className="text-meta text-alert">{historyQuery.error.message}</p>
        <button
          type="button"
          onClick={() => {
            void historyQuery.refetch();
          }}
          className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  const history = historyQuery.data;
  const records = history?.items ?? [];
  const total = history?.total ?? records.length;

  if (records.length === 0) {
    return (
      <p className="mt-2 text-meta text-ink-muted">
        No history yet. Log your first service.
      </p>
    );
  }

  // The list is capped at COMPONENT_HISTORY_LIMIT, so say how many are shown
  // when the component has more records than the drawer fetched.
  const summary =
    total > records.length
      ? `The ${records.length} most recent of ${total} records, newest first.`
      : `${total === 1 ? "1 record" : `${total} records`}, newest first.`;

  return (
    <>
      <p className="mt-2 text-meta text-ink-muted">{summary}</p>
      <ol className="mt-2 space-y-1">
        {records.map((record) => (
          <li key={record.id} className="rounded-control border border-line bg-bay p-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-meta">{record.title}</p>
              <span className="shrink-0 font-mono text-meta tabular-nums">
                {formatUsd(record.cost)}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-label text-ink-muted tabular-nums">
              <span>{formatRecordDate(record.performedOn)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMileage(Number(record.mileage))} mi</span>
              {record.shop ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{record.shop}</span>
                </>
              ) : null}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * US-10: intervals are tuned on Settings. The fragment names the control for
 * this component so the link lands on its row.
 */
function settingsIntervalHref(key: string): string {
  return `/settings#interval-${key}`;
}

/** Only announce a confirmation while the status it describes still holds. */
function announcementText(
  announcement: Announcement | null,
  component: ComponentHealthResponse,
): string {
  if (announcement === null) {
    return "";
  }

  if (announcement.when === "needs-repair") {
    return component.status === "NeedsRepair" ? announcement.text : "";
  }

  return component.openIssue === null ? announcement.text : "";
}

function lastServiced(component: ComponentHealthResponse): string {
  if (component.lastServicedOn === null) {
    return "No service yet";
  }

  const mileage =
    component.lastServicedMileage === null
      ? null
      : `${formatMileage(Number(component.lastServicedMileage))} mi`;

  return mileage === null
    ? formatRecordDate(component.lastServicedOn)
    : `${formatRecordDate(component.lastServicedOn)} · ${mileage}`;
}

function duePoint(component: ComponentHealthResponse): string {
  const due = [
    component.dueOn === null ? null : formatRecordDate(component.dueOn),
    component.dueAtMileage === null
      ? null
      : `${formatMileage(Number(component.dueAtMileage))} mi`,
  ].filter((part): part is string => part !== null);

  return due.length === 0 ? "—" : due.join(" or ");
}

function intervalText(component: ComponentHealthResponse): string {
  const miles =
    component.intervalMiles === null
      ? null
      : `${formatMileage(Number(component.intervalMiles))} mi`;
  const months =
    component.intervalMonths === null ? null : `${Number(component.intervalMonths)} months`;

  return [miles, months].filter((part): part is string => part !== null).join(" / ") || "—";
}
