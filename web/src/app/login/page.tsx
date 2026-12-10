"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, FormProblem } from "@/components/ui/form";
import { signIn, signInAsDemo } from "@/features/auth/api";
import { CarOutline } from "@/features/auth/car-outline";
import type { FieldErrors } from "@/features/auth/problem";
import {
  motionPresets,
  playSteps,
  useMotionTimeline,
  usePrefersReducedMotion,
  type MotionRun,
  type MotionStep,
} from "@/lib/motion";

/**
 * DESIGN.md "Login enters": the outline draws, the headline reveals, the form
 * fields stagger. Every step animates opacity or a transform on the finished
 * layout, so the form is focusable and typeable from the first frame.
 */
function entranceSteps(scene: HTMLElement | null, reducedMotion: boolean): MotionStep[] {
  if (!scene || reducedMotion) {
    return [];
  }

  const { ease, login } = motionPresets;
  const steps: MotionStep[] = [];

  for (const path of scene.querySelectorAll("[data-draw]")) {
    steps.push({
      target: path,
      keyframes: [{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }],
      duration: login.outline.duration,
      easing: ease,
    });
  }

  scene.querySelectorAll("[data-headline] span").forEach((word, index) => {
    steps.push(
      revealStep(
        word,
        login.headline.delay + index * login.headline.stagger,
        login.headline.duration,
      ),
    );
  });

  scene.querySelectorAll("[data-stagger]").forEach((field, index) => {
    steps.push(
      revealStep(field, login.field.delay + index * login.field.stagger, login.field.duration),
    );
  });

  return steps;
}

function revealStep(target: Element, delay: number, duration: number): MotionStep {
  return {
    target,
    keyframes: [
      { opacity: 0, transform: "translateY(0.5rem)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    duration,
    delay,
    easing: motionPresets.ease,
  };
}

/** DESIGN.md "Sign in": one scan line sweeps, then the view hands over to the garage. */
function ignitionSteps(scanLine: HTMLElement | null): MotionStep[] {
  if (!scanLine) {
    return [];
  }

  return [
    {
      target: scanLine,
      keyframes: [
        { transform: "translateY(0)", opacity: 0 },
        { transform: "translateY(50vh)", opacity: 0.9, offset: 0.35 },
        { transform: "translateY(100vh)", opacity: 0 },
      ],
      duration: motionPresets.login.ignition.duration,
      easing: motionPresets.linear,
    },
  ];
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const scanLineRef = useRef<HTMLDivElement>(null);
  const ignitionRef = useRef<MotionRun | null>(null);
  const mountedRef = useRef(true);
  const reducedMotion = usePrefersReducedMotion();

  useMotionTimeline(() => entranceSteps(sceneRef.current, reducedMotion));

  // A route change (or a fast back button) must not leave the sweep running.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      ignitionRef.current?.cancel();
    };
  }, []);

  function openSignedInPage() {
    router.replace("/");
    router.refresh();
  }

  async function handOverToGarage() {
    if (!reducedMotion) {
      const run = playSteps(ignitionSteps(scanLineRef.current));
      ignitionRef.current = run;
      // playSteps never rejects, even when unmount cancels the sweep.
      await run.finished;
      ignitionRef.current = null;
    }

    if (mountedRef.current) {
      openSignedInPage();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await signIn(email, password);

    if (result.ok) {
      await handOverToGarage();
      return;
    }

    setPending(false);
    setProblem(result.problem.message);
    setFieldErrors(result.problem.fieldErrors);
  }

  async function handleDemo() {
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await signInAsDemo();

    if (result.ok) {
      await handOverToGarage();
      return;
    }

    setPending(false);
    setProblem(result.problem.message);
  }

  return (
    <main className="relative min-h-dvh bg-bay text-ink">
      <div
        ref={sceneRef}
        className="mx-auto grid min-h-dvh w-full max-w-5xl items-center gap-10 p-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16"
      >
        <div className="order-2 space-y-4 lg:order-1">
          <CarOutline className="w-full" />
          <p className="text-meta text-ink-muted">Your car, scanned part by part.</p>
        </div>

        <div className="order-1 w-full space-y-6 lg:order-2">
          <header className="space-y-1">
            <p className="text-label uppercase tracking-wide text-scan">
              Vehicle Maintenance Tracker
            </p>
            <h1 className="text-heading" data-headline>
              <span className="inline-block">Sign</span>{" "}
              <span className="inline-block">in</span>
            </h1>
            <p className="text-meta text-ink-muted">
              Maintenance history and car health at a glance.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {problem ? <FormProblem>{problem}</FormProblem> : null}

            <div data-stagger>
              <Field
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={setEmail}
                errors={fieldErrors.email}
              />
            </div>
            <div data-stagger>
              <Field
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
                errors={fieldErrors.password}
              />
            </div>

            <div data-stagger>
              <Button type="submit" pending={pending}>
                Sign in
              </Button>
            </div>
          </form>

          <div className="space-y-3 border-t border-line pt-4" data-stagger>
            <Button variant="primary" pending={pending} onClick={handleDemo}>
              Explore demo
            </Button>
            <p className="text-center text-meta text-ink-muted">
              New here?{" "}
              <Link href="/register" className="text-scan underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* Signature scan line from DESIGN.md; it only appears during the ignition sweep. */}
      <div
        ref={scanLineRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-scan opacity-0"
      />
    </main>
  );
}
