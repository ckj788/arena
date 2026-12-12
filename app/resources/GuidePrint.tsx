import styles from "./library.module.css";

// Small two-ink prints. Each drawing shares the same paper and stroke treatment.
const prints = {
  "how-to-launch-a-product": {
    ink: "#993f1c", paper: "#f7e5cd", tint: "#e58043",
    scene: <>
      <circle cx="33" cy="40" r="15" fill="var(--tint)" stroke="none" />
      <path d="M12 119 49 82M31 114 51 94M62 111l10-16M18 90l18-13" strokeDasharray="3 4" />
      <g className={styles.plane}>
        <path d="M12 68 109 25 73 107 55 81Z" fill="var(--paper)" />
        <path d="M45 77 109 25 55 81 47 99Z" fill="var(--tint)" />
        <path d="M47 99 55 81 63 92Z" fill="currentColor"/>
        <path d="m56 73 35-32"/>
      </g>
      <path d="M98 92h10m-5-5v10M65 26h8m-4-4v8"/>
    </>,
  },
  "tools-for-solopreneurs": {
    ink: "#3b6154", paper: "#e2eae0", tint: "#91b49e",
    scene: <>
      <path d="M60 10v120M15 44v43m90-43v43" strokeDasharray="2 4" />
      {[40, 20, 0].map(y => <g key={y} className={y === 0 ? styles.upper : y === 40 ? styles.lower : undefined} transform={`translate(0 ${y})`}>
        <path d="M15 45v5l45 22 45-22v-5" fill="currentColor" />
        <path d="M15 45 60 23l45 22-45 22Z" fill={y === 20 ? "var(--tint)" : "var(--paper)"} />
        {y === 0 && <path d="m42 45 18-9 18 9-18 9Z" fill="var(--tint)" />}
      </g>)}
      <path d="M94 20h10m-5-5v10M17 104h8m-4-4v8" />
    </>,
  },
  "how-to-write-a-product-tagline": {
    ink: "#645174", paper: "#eee5f0", tint: "#baa1cc",
    scene: <>
      <circle cx="42" cy="61" r="27" fill="var(--tint)" stroke="none"/>
      <path className={styles.ink} pathLength="1" d="M11 108q20-14 34 0t40 0l15-7" />
      <path d="M30 99 43 57 67 47l16 17-10 23Z" fill="var(--paper)"/>
      <path d="m63 44 7-7 23 23-7 7ZM72 39l20-20 19 19-20 20Z" fill="var(--tint)"/>
      <path d="M30 99 55 74m18-28 11 12" />
      <circle cx="58" cy="71" r="4" fill="currentColor"/>
    </>,
  },
  "product-launch-screenshots": {
    ink: "#305975", paper: "#e0ecf2", tint: "#7eadbe",
    scene: <>
      <path d="M24 22h82v68H24Z" transform="rotate(8 65 56)" fill="var(--tint)"/>
      <g className={styles.photo}>
        <path d="M14 42h86v70H14Z" fill="var(--paper)"/>
        <circle cx="39" cy="62" r="8" fill="var(--tint)" />
        <path d="m22 92 21-15 10 8 24-23 15 16v19H22Z" fill="var(--tint)"/>
        <path d="M22 50h70v47H22ZM22 103h31" />
      </g>
    </>,
  },
  "launch-page-seo-checklist": {
    ink: "#305975", paper: "#e0ecf2", tint: "#7eadbe",
    scene: <>
      <path d="M24 28h65v85H24z" fill="var(--paper)"/>
      <path d="M34 41h26M34 51h39M34 91h21M34 100h38" />
      <path d="m80 85 22 24 7-7-24-22" fill="var(--tint)" />
      <circle cx="67" cy="65" r="27" fill="var(--tint)" />
      <circle cx="67" cy="65" r="21" fill="var(--paper)" />
      <path className={styles.ink} pathLength="1" d="m56 66 7 7 15-17" strokeWidth="3" />
    </>,
  },
  "product-launch-announcement": {
    ink: "#a14629", paper: "#f8e3d9", tint: "#e18c6f",
    scene: <g transform="rotate(-16 60 70)">
      <path d="M26 79h14l8 27H35Z" fill="currentColor" />
      <rect x="14" y="57" width="28" height="25" rx="7" fill="var(--tint)" />
      <path d="M39 57q17-3 39-24v72Q56 85 39 82Z" fill="var(--paper)" />
      <ellipse cx="78" cy="69" rx="9" ry="36" fill="var(--tint)" />
      <path d="M29 57v25M46 32h9m-4-5v10" />
      <path className={styles.sound} d="M94 56l9-7m-9 32 9 7m-8-19h12" />
    </g>,
  },
  "find-beta-testers": {
    ink: "#3b6154", paper: "#e2eae0", tint: "#91b49e",
    scene: <>
      <path d="M48 56h49q9 0 9 9v24q0 9-9 9h-5v13L75 98H48q-9 0-9-9V65q0-9 9-9Z" fill="var(--tint)"/>
      <path d="M24 27h52q9 0 9 9v30q0 9-9 9H44L28 89V75h-4q-9 0-9-9V36q0-9 9-9Z" fill="var(--paper)"/>
      {[36,50,64].map((x,i) => <circle className={styles.dot} style={{ animationDelay: `${i * 80}ms` }} key={x} cx={x} cy="51" r="3" fill="currentColor"/>)}
      <path d="M93 29h12m-6-6v12M16 105h8m-4-4v8"/>
    </>,
  },
  "product-launch-retrospective": {
    ink: "#825519", paper: "#f5ebcf", tint: "#dea954",
    scene: <>
      <circle cx="41" cy="51" r="23" fill="var(--tint)" stroke="none"/>
      <path d="M11 109h99"/>
      <path className={styles.ink} pathLength="1" d="M16 73l30-21 13 7 38-35m-15 1 16-2-2 16"/>
      {[25, 46, 32, 63].map((h,i) => <rect key={i} x={20+i*22} y={109-h} width="14" height={h} fill={i===3 ? "var(--tint)" : "var(--paper)"}/>)}
    </>,
  },
};

export default function GuidePrint({ slug }: { slug: string }) {
  const print = prints[slug as keyof typeof prints];
  if (!print) return null;
  return <span aria-hidden="true" className={styles.print} style={{ "--paper": print.paper, "--tint": print.tint, color: print.ink } as React.CSSProperties}>
    <svg viewBox="0 0 120 134" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{print.scene}</svg>
  </span>;
}
