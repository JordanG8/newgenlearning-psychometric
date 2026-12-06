import styles from "./BrandLoader.module.css";

/**
 * Animated NewGenLearning loader (brand kit "The Rebound").
 * The SVG swaps to the still mark on its own under prefers-reduced-motion.
 */
export function BrandLoader({
  label = "טוען…",
  fullscreen = false,
  size = 96,
}: {
  label?: string;
  fullscreen?: boolean;
  size?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${styles.wrap} ${fullscreen ? styles.fullscreen : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/loader-dark.svg"
        width={size}
        height={Math.round((size * 208) / 244)}
        alt=""
        className={styles.art}
      />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
