"use client";
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Fades a section up the first time it scrolls into view. With reduced motion it appears at once.
 * The same element renders on the server and the client, so hydration never disagrees.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={reduced ? { duration: 0 } : { duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
