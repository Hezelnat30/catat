/** Overlay pembuka app. Muncul & hilang lewat CSS (`.splash` di styles.css). */
export function SplashScreen() {
  return (
    <div
      aria-hidden
      className="splash fixed inset-0 z-50 flex flex-col justify-center gap-2 bg-primary px-8 text-primary-foreground"
    >
      <p className="text-[80px] leading-[80px] font-extrabold tracking-[-0.05em]">
        <span className="splash-word inline-block">catat</span>
        <span className="splash-dot text-[#f2c66d]">.</span>
      </p>
      <p className="splash-sub text-lg font-medium">duit sekali ketuk.</p>
    </div>
  )
}
