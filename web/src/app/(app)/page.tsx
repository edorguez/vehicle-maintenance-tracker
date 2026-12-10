"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The signed-in entry point: the guard has already confirmed a car exists. */
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/garage");
  }, [router]);

  return (
    <p role="status" className="text-meta text-ink-muted">
      Opening your garage…
    </p>
  );
}
