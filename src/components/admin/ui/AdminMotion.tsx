"use client";

import React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

/** Crisp Linear/Stripe-inspired ease-out curve for smooth SaaS transitions */
export const SA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Snappy spring for interactive tab indicators, switches, and micro-presses */
export const SA_SPRING = {
  type: "spring" as const,
  stiffness: 440,
  damping: 34,
  mass: 0.85,
};

/** Fluid spring for slide-over drawers and mobile bottom sheets */
export const SA_SPRING_SHEET = {
  type: "spring" as const,
  stiffness: 380,
  damping: 36,
  mass: 0.9,
};

export function AdminMotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.2, ease: SA_EASE }}
    >
      {children}
    </MotionConfig>
  );
}

/** Smooth page entrance transition when navigating between admin routes */
export function AdminPageTransition({
  children,
  routeKey,
  className = "",
}: {
  children: React.ReactNode;
  routeKey?: string;
  className?: string;
}) {
  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: SA_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Smooth option / tab content cross-fade + subtle vertical slide */
export function AdminTabPanel({
  tabKey,
  children,
  className = "",
}: {
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tabKey}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: SA_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** Staggered entrance container for KPI strips, grids, and lists */
export function StaggerContainer({
  children,
  className = "",
  stagger = 0.035,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 6 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.2, ease: SA_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
