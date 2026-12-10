"use client";
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * The ChaiUI hero pill (@chaiui/animated-badge): a gradient bar turns behind a 1px gap, so an
 * orange glint runs round the border. The glint and the spring both stop for reduced motion. One, above the headline.
 */
export function AnimatedBadge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      className={cn(
        "relative inline-flex w-fit items-center justify-center overflow-hidden rounded-full p-px",
        className,
      )}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.5 }}
    >
      <span
        aria-hidden="true"
        className="motion-safe:animate-chai-spin absolute top-1/2 left-1/2 h-5 w-[300px] rounded-full bg-linear-to-r from-transparent via-transparent to-orange-500"
        style={{ transform: "translate(-50%, -50%)" }}
      />
      <motion.span
        className="relative z-10 rounded-full bg-neutral-50 px-4 py-2 text-sm font-medium text-neutral-800 dark:bg-stone-900 dark:text-neutral-100"
        initial={{ scale: reduced ? 1 : 0.8 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.3, delay: 0.2, type: "spring", stiffness: 200 }}
      >
        {children}
      </motion.span>
    </motion.span>
  );
}
