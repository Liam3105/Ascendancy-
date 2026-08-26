"use client";

import { motion } from "framer-motion";

interface SectionIntroductionProps {
  eyebrow: string;
  title: string;
  children: string;
}

export function SectionIntroduction({
  eyebrow,
  title,
  children,
}: SectionIntroductionProps) {
  return (
    <motion.section
      animate={{ opacity: 1, y: 0 }}
      initial={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {eyebrow}
      </p>
      <h1 className="max-w-xl text-balance text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 max-w-xl text-pretty leading-7 text-muted-foreground">
        {children}
      </p>
    </motion.section>
  );
}
