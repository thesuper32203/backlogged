"use client";

import dynamic from "next/dynamic";

const SectorOrbit = dynamic(() => import("./SectorOrbit"), { ssr: false });

export default function SectorOrbitSection() {
  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-3 text-center font-mono text-xs tracking-[.18em] text-muted-foreground uppercase">
          Practice across industries
        </div>
        <h2
          className="mb-12 text-center font-bold tracking-tight text-foreground"
          style={{ fontSize: "clamp(1.75rem, 4vw, 3rem)" }}
        >
          12 sectors. One practice loop.
        </h2>
        <div style={{ height: 620 }}>
          <SectorOrbit />
        </div>
      </div>
    </section>
  );
}
