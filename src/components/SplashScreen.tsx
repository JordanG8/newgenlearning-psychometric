import styles from "./SplashScreen.module.css";

/**
 * First-load splash. Server-rendered so it paints before any JS, and it
 * fades itself out with CSS alone. An inline script in <head> marks the
 * session as seen so reloads and new tabs in the same session skip it.
 */
export const SPLASH_SEEN_SCRIPT = `try{if(sessionStorage.getItem("ngl-splash")){document.documentElement.setAttribute("data-splash","seen")}else{sessionStorage.setItem("ngl-splash","1")}}catch(e){}`;

export function SplashScreen() {
  return (
    <div className={styles.splash} aria-hidden="true" data-ngl-splash="">
      <div className={styles.inner}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/loader-dark.svg"
          width={132}
          height={113}
          alt=""
          className={styles.mark}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/wordmark-dark.svg"
          width={240}
          height={32}
          alt=""
          className={styles.wordmark}
        />
        <p dir="ltr" className={styles.tagline}>
          Lose track of time. Not what you learned.
        </p>
      </div>
    </div>
  );
}
