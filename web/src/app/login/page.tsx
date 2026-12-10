"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { SplitText } from "gsap/SplitText";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, FormProblem } from "@/components/ui/form";
import { signIn, signInAsDemo } from "@/features/auth/api";
import { CarOutline } from "@/features/auth/car-outline";
import type { FieldErrors } from "@/features/auth/problem";
import { motionPresets, prefersReducedMotion } from "@/lib/motion";

/**
 * DESIGN.md "Sign in": one scan line sweeps, then the view hands over to the
 * garage. The tween resolves on completion or interruption so a route change
 * can never leave the handover suspended.
 */
function playIgnition(scanLine: HTMLElement): Promise<void> {
  const { ignition } = motionPresets.login;

  return new Promise((resolve) => {
    gsap
      .timeline({ onComplete: resolve, onInterrupt: resolve })
      .fromTo(
        scanLine,
        { y: 0, autoAlpha: 0 },
        { y: "35vh", autoAlpha: 0.9, duration: ignition.duration * 0.35, ease: "none" },
      )
      .to(scanLine, {
        y: "100vh",
        autoAlpha: 0,
        duration: ignition.duration * 0.65,
        ease: "none",
      });
  });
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
  const mountedRef = useRef(true);

  const { contextSafe } = useGSAP(
    () => {
      const scene = sceneRef.current;
      if (!scene) {
        return;
      }

      gsap.registerPlugin(DrawSVGPlugin, SplitText);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // The prerendered markup is hidden by globals.css until this line runs;
        // GSAP applies the first keyframe in the same layout effect, so the
        // finished scene is never painted and then rewound.
        scene.dataset.motion = "running";

        const headlineElement = scene.querySelector<HTMLElement>("[data-headline]");
        const headline = headlineElement
          ? SplitText.create(headlineElement, { type: "words", aria: "auto" })
          : null;

        const timeline = gsap.timeline({
          defaults: { ease: motionPresets.ease },
          onComplete: () => {
            scene.dataset.motion = "done";
            headline?.revert();
          },
        });

        timeline.fromTo(
          scene.querySelectorAll("[data-draw]"),
          { drawSVG: "0%" },
          {
            drawSVG: "100%",
            duration: motionPresets.login.outline.duration,
            ease: motionPresets.drawEase,
          },
          0,
        );

        if (headline) {
          timeline.from(
            headline.words,
            {
              opacity: 0,
              y: 12,
              duration: motionPresets.login.headline.duration,
              stagger: motionPresets.login.headline.stagger,
            },
            motionPresets.login.headline.delay,
          );
        }

        timeline.from(
          scene.querySelectorAll("[data-reveal]"),
          {
            opacity: 0,
            y: 8,
            duration: motionPresets.login.field.duration,
            stagger: motionPresets.login.field.stagger,
          },
          motionPresets.login.field.delay,
        );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        scene.dataset.motion = "done";
      });
    },
    { scope: sceneRef },
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  function openSignedInPage() {
    router.replace("/");
    router.refresh();
  }

  async function handOverToGarage() {
    // contextSafe is called at click time so the swept tween joins the scene's
    // context and is killed on unmount instead of outliving the page.
    const sweep = contextSafe(async () => {
      const scanLine = scanLineRef.current;

      // The sweep is motion, so reduced motion goes straight to the garage.
      if (!prefersReducedMotion() && scanLine) {
        await playIgnition(scanLine);
      }
    });

    await sweep();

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
        data-motion="initial"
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
              Sign in
            </h1>
            <p className="text-meta text-ink-muted">
              Maintenance history and car health at a glance.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {problem ? <FormProblem>{problem}</FormProblem> : null}

            <div data-reveal>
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
            <div data-reveal>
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

            <div data-reveal>
              <Button type="submit" pending={pending}>
                Sign in
              </Button>
            </div>
          </form>

          <div className="space-y-3 border-t border-line pt-4" data-reveal>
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
        data-scan-line
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-scan opacity-0"
      />

      {/* The entrance holds its first frame in CSS; without JavaScript, show it. */}
      <noscript>
        <style>{`[data-motion] [data-draw],[data-motion] [data-headline],[data-motion] [data-reveal]{opacity:1}`}</style>
      </noscript>
    </main>
  );
}
