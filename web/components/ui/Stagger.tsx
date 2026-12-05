"use client";

import { createElement, useRef } from "react";
import { useInView } from "framer-motion";

/**
 * Wraps a list so its children (marked .stagger-row with a --i index) slide in
 * one after another the first time the list reaches the screen.
 */
export function Stagger({
  as = "div",
  className = "",
  children,
}: {
  as?: "div" | "table" | "ul";
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  return createElement(as, { ref, className: `stagger ${inView ? "is-in" : ""} ${className}`.trim() }, children);
}
