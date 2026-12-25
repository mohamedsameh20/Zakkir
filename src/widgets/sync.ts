// Device side of the home screen widgets: hands them a fresh snapshot.

import { requireOptionalNativeModule } from "expo";
import { type AzkarData, TASBIH, widgetSnapshot } from "./snapshot.ts";

type Widget = "next" | "day" | "clock" | "azkar" | "tasbih";
// Missing in Expo Go and on iOS, where all of this does nothing.
const native = requireOptionalNativeModule<{
  update(snapshot: string): Promise<void>;
  preview(snapshot: string): Promise<Record<Widget, string>>;
  takeTasbih(): Record<string, number>;
  canPin(): boolean;
  pin(widget: Widget): Promise<void>;
}>("ZakkirWidgets");

type Stored = { settings: Record<string, unknown>; schedule: Record<string, unknown> };
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Update the widgets shortly. Every counted dhikr saves the settings, so quick
 * taps are gathered into one update. Pass `now` when the app is leaving the
 * screen, because timers stop there.
 */
export function syncWidgets(read: () => Promise<Stored>, azkar: AzkarData, now = false) {
  if (!native) return;
  clearTimeout(timer);
  const run = async () => {
    try {
      const { settings, schedule } = await read();
      const snapshot = widgetSnapshot(settings, schedule, azkar);
      if (snapshot) await native.update(JSON.stringify(snapshot));
    } catch (_) {}
  };
  if (now) void run();
  else timer = setTimeout(run, 400);
}

/** Pictures of the widgets, drawn by the same code that draws the real ones. */
export async function previewWidgets({ settings, schedule }: Stored, azkar: AzkarData): Promise<Record<Widget, string> | null> {
  const snapshot = native && widgetSnapshot(settings, schedule, azkar);
  if (!native || !snapshot) return null;
  try {
    return await native.preview(JSON.stringify(snapshot));
  } catch (_) {
    return null;
  }
}

/** What was counted on the Tasbih widget since the last call, keyed "<category>|<index>" like azkarCounts. Null when nothing was. */
export function takeTasbih(): Record<string, number> | null {
  const taps = Object.entries(native?.takeTasbih() ?? {});
  return taps.length ? Object.fromEntries(taps.map(([i, n]) => [`${TASBIH}|${i}`, n])) : null;
}

/** Whether the launcher lets the app offer a widget. */
export const canPinWidgets = () => Boolean(native?.canPin());
export const pinWidget = async (widget: Widget) => { await native?.pin(widget); };
