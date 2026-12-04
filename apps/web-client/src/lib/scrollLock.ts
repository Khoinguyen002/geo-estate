/**
 * Global Stack-aware Body Scroll Lock for Mobile & Desktop (iOS Safari & WebKit compatible)
 * Handles overlapping modals, prevents background scroll chaining, and preserves scroll position.
 */

let lockCount = 0;
let savedScrollY = 0;
let isPinnedMobile = false;

export function lockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (lockCount === 0) {
    savedScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;

    const isTouchMobile =
      ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth < 768;

    if (isTouchMobile) {
      // Pin body in place only on mobile touch browsers to prevent rubber-band background scrolling
      isPinnedMobile = true;
      document.body.dataset.scrollY = String(savedScrollY);
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
    } else {
      isPinnedMobile = false;
    }

    // On all platforms, locking body overflow prevents background scrolling without layout jump
    document.body.style.overflow = 'hidden';
  }

  lockCount++;
}

export function unlockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  lockCount = Math.max(0, lockCount - 1);

  if (lockCount === 0) {
    if (isPinnedMobile) {
      const top = document.body.style.top;
      const restoredScrollY = top ? parseInt(top, 10) * -1 : Number(document.body.dataset.scrollY || savedScrollY);

      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      delete document.body.dataset.scrollY;

      if (top) {
        window.scrollTo(0, isNaN(restoredScrollY) ? 0 : restoredScrollY);
      }
      isPinnedMobile = false;
    }

    document.body.style.overflow = '';
  }
}
