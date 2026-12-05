"use client";
import { motion } from "motion/react";
import React from "react";
import { cn } from "@/lib/utils";

export const LoaderThree = ({ className }: { className?: string }) => {
  return (
    <motion.div
      className={cn("relative flex h-20 w-20 items-center justify-center", className)}
      initial={{ opacity: 0.45, scale: 0.94 }}
      animate={{
        opacity: [0.45, 1, 0.45],
        scale: [0.94, 1.04, 0.94],
        filter: [
          "drop-shadow(0 0 0px rgba(255,255,255,0))",
          "drop-shadow(0 0 18px rgba(255,255,255,0.45))",
          "drop-shadow(0 0 0px rgba(255,255,255,0))",
        ],
      }}
      transition={{
        duration: 1.6,
        ease: "easeInOut",
        repeat: Infinity,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand-loader-logo.png"
        alt="6XTN Loading"
        className="h-full w-full object-contain select-none pointer-events-none"
        draggable={false}
      />
    </motion.div>
  );
};
