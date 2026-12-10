import type { ReactNode } from "react";

type FieldProps = {
  id: string;
  label: string;
  type: "text" | "email" | "password" | "number";
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  errors?: string[];
  hint?: string;
  inputMode?: "numeric";
};

/** A labelled input whose errors are announced and linked with aria-describedby. */
export function Field({
  id,
  label,
  type,
  autoComplete,
  value,
  onChange,
  errors = [],
  hint,
  inputMode,
}: FieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, errors.length > 0 ? errorId : null]
    .filter((value): value is string => value !== null)
    .join(" ");

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-meta text-ink">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={errors.length > 0 ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="w-full rounded-control border border-line bg-bay px-3 py-2 text-body text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert"
      />
      {hint ? (
        <p id={hintId} className="text-label text-ink-muted">
          {hint}
        </p>
      ) : null}
      {errors.length > 0 ? (
        <p id={errorId} className="text-label text-alert">
          {errors.join(" ")}
        </p>
      ) : null}
    </div>
  );
}

/** Summary message for credential or server failures. */
export function FormProblem({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-control border border-alert/60 bg-alert/10 px-3 py-2 text-meta text-alert"
    >
      {children}
    </p>
  );
}

/** Shared controls, styled from the DESIGN.md tokens. */
export function Button({
  children,
  pending,
  variant = "secondary",
  type = "button",
  onClick,
  fullWidth = true,
}: {
  children: ReactNode;
  pending: boolean;
  variant?: "primary" | "secondary";
  type?: "button" | "submit";
  onClick?: () => void;
  fullWidth?: boolean;
}) {
  const styles =
    variant === "primary"
      ? "bg-scan font-semibold text-bay"
      : "border border-line text-ink hover:border-scan";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={pending}
      className={`${fullWidth ? "w-full" : ""} rounded-control px-4 py-2 disabled:cursor-not-allowed disabled:opacity-60 ${styles}`}
    >
      {children}
    </button>
  );
}
