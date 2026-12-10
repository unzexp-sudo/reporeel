"use client";

import { motion, useReducedMotion } from "motion/react";
import { VideoCard } from "@/components/video/video-card";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * VideoGrid (spec §4.3/4.4): 2/3/4/5 columns with a staggered list entrance
 * (30ms steps, first 12 only). The first card stays fully visible for LCP.
 */
export function VideoGrid({ items }: { items: RepoCard[] }) {
  const reduce = useReducedMotion();

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((card, index) => {
        const animate = !reduce && index > 0 && index < 12;
        return (
          <motion.div
            key={card.id}
            initial={animate ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: index < 12 ? index * 0.03 : 0,
              duration: 0.2,
              ease: "easeOut",
            }}
          >
            <VideoCard card={card} priority={index === 0} />
          </motion.div>
        );
      })}
    </div>
  );
}
