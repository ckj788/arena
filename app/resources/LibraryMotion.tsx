"use client";

import { useRef, type ReactNode } from "react";
import useHomeMotion from "@/app/components/useHomeMotion";
import styles from "./library.module.css";

export default function LibraryMotion({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  useHomeMotion(true, main, "resources");
  return <main ref={main} className={`catalogue-page ${styles.library}`}>{children}</main>;
}
