import { Page, APIRequestContext, expect } from '@playwright/test';
import { BASE_URLS } from './test-data';

export interface ViewportConfig {
  name: string;
  width: number;
  height: number;
  isMobile?: boolean;
}

export const TARGET_VIEWPORTS: ViewportConfig[] = [
  { name: 'Mobile (375px)', width: 375, height: 667, isMobile: true },
  { name: 'Tablet (768px)', width: 768, height: 1024, isMobile: true },
  { name: 'Desktop (1280px)', width: 1280, height: 800, isMobile: false },
];

export interface OverflowViolation {
  selector: string;
  tagName: string;
  id?: string;
  className?: string;
  rect: {
    left: number;
    right: number;
    width: number;
  };
  overflowPx: number;
}

export interface OverflowMetrics {
  scrollWidth: number;
  clientWidth: number;
  innerWidth: number;
  offenders: OverflowViolation[];
}

/**
 * Sets the browser viewport and awaits layout stabilization.
 */
export async function setResponsiveViewport(
  page: Page,
  viewport: ViewportConfig,
  stabilizeMs: number = 150
): Promise<void> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  if (stabilizeMs > 0) {
    await page.waitForTimeout(stabilizeMs);
  }
}

/**
 * Programmatically asserts zero horizontal overflow (document.documentElement.scrollWidth <= window.innerWidth).
 * If overflow occurs, inspects the DOM and reports all offending elements with their bounding rects and overflow pixels.
 */
export async function assertZeroHorizontalOverflow(
  page: Page,
  contextInfo: string,
  tolerancePx: number = 1
): Promise<OverflowMetrics> {
  // Give CSS transitions and flex/grid reflows time to settle
  await page.waitForTimeout(100);

  const metrics: OverflowMetrics = await page.evaluate((tol) => {
    const doc = document.documentElement;
    const scrollWidth = doc.scrollWidth;
    const clientWidth = doc.clientWidth;
    const innerWidth = window.innerWidth;

    const offenders: Array<{
      selector: string;
      tagName: string;
      id?: string;
      className?: string;
      rect: { left: number; right: number; width: number };
      overflowPx: number;
    }> = [];

    const elements = document.querySelectorAll('*');
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const rect = el.getBoundingClientRect();

      // Skip non-visible, non-rendered elements
      if (rect.width === 0 && rect.height === 0) continue;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;

      // Check if element spills past the right viewport boundary
      if (rect.right > innerWidth + tol) {
        let sel = el.tagName.toLowerCase();
        if (el.id) {
          sel += `#${el.id}`;
        } else if (el.className && typeof el.className === 'string') {
          const classes = el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
          if (classes) sel += `.${classes}`;
        }

        offenders.push({
          selector: sel,
          tagName: el.tagName.toLowerCase(),
          id: el.id || undefined,
          className: typeof el.className === 'string' ? el.className.slice(0, 100) : undefined,
          rect: {
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          },
          overflowPx: Math.round(rect.right - innerWidth),
        });
      }
    }

    // Sort by worst overflow descending
    offenders.sort((a, b) => b.overflowPx - a.overflowPx);

    return {
      scrollWidth,
      clientWidth,
      innerWidth,
      offenders: offenders.slice(0, 10),
    };
  }, tolerancePx);

  const failureDetails = metrics.offenders.length > 0
    ? `\nTop offending DOM elements (${metrics.offenders.length}):\n${JSON.stringify(metrics.offenders, null, 2)}`
    : '\n(No specific child elements exceeded window.innerWidth directly; check root margins/paddings or overflow rules)';

  const failureMsg = `[Zero-Overflow Assertion Failed] ${contextInfo}
- document.documentElement.scrollWidth: ${metrics.scrollWidth}px
- window.innerWidth: ${metrics.innerWidth}px
- Overflow amount: ${metrics.scrollWidth - metrics.innerWidth}px${failureDetails}`;

  expect(
    metrics.scrollWidth,
    failureMsg
  ).toBeLessThanOrEqual(metrics.innerWidth + tolerancePx);

  return metrics;
}

/**
 * Dynamically retrieves a published listing ID from Core API or returns a fallback ID.
 */
export async function getSamplePublishedListingId(request?: APIRequestContext): Promise<string> {
  const fallbackId = 'ef517fc9-faa8-4f70-8e73-931bcda80d1a';
  try {
    if (request) {
      const res = await request.get(`${BASE_URLS.CORE_API}/api/listings?status=PUBLISHED&limit=1`, {
        timeout: 5000,
      });
      if (res.ok()) {
        const json = await res.json();
        if (json?.data?.length > 0 && json.data[0].id) {
          return json.data[0].id;
        }
      }
    } else {
      const res = await fetch(`${BASE_URLS.CORE_API}/api/listings?status=PUBLISHED&limit=1`);
      if (res.ok) {
        const json = (await res.json()) as any;
        if (json?.data?.length > 0 && json.data[0].id) {
          return json.data[0].id;
        }
      }
    }
  } catch {
    // Return fallback on any network error
  }
  return fallbackId;
}
