// Android's "Alarms & reminders" permission. Without it Android 12 and later may
// hold a prayer notification back. Android 14 and later leave it off until the
// user turns it on. expo-notifications uses exact alarms by itself once allowed.

import { requireOptionalNativeModule } from "expo";

const native = requireOptionalNativeModule<{ exactAlarms(): boolean; askExactAlarms(): Promise<void> }>("ZakkirWidgets");

/** True where there is nothing to ask for, as in Expo Go and on iOS. */
export const exactAlarmsAllowed = () => native?.exactAlarms() ?? true;
export const askExactAlarms = async () => { await native?.askExactAlarms(); };
