import test from "node:test";
import assert from "node:assert/strict";
import { deliverScript, parseWebMessage } from "../src/bridge.ts";

test("parses every message the page sends", () => {
  assert.deepEqual(parseWebMessage('{"type":"load-settings"}'), { type: "load-settings" });
  assert.deepEqual(parseWebMessage('{"type":"save-settings","patch":{"zoom":1.1}}'), { type: "save-settings", patch: { zoom: 1.1 } });
  assert.deepEqual(parseWebMessage('{"type":"schedule-notifications","times":{"Fajr":"05:00"}}'), {
    type: "schedule-notifications", times: { Fajr: "05:00" }, settings: {},
  });
  assert.deepEqual(parseWebMessage('{"type":"theme-color","bg":"#fff","isDark":false}'), { type: "theme-color", bg: "#fff", isDark: false });
  assert.deepEqual(parseWebMessage('{"type":"haptic","kind":"success"}'), { type: "haptic", kind: "success" });
  assert.deepEqual(parseWebMessage('{"type":"view-change","view":"settings"}'), { type: "view-change", view: "settings" });
  assert.deepEqual(parseWebMessage('{"type":"set-look","look":"grove"}'), { type: "set-look", look: "grove" });
  assert.deepEqual(parseWebMessage('{"type":"widget-previews"}'), { type: "widget-previews" });
  assert.deepEqual(parseWebMessage('{"type":"ask-exact-alarms"}'), { type: "ask-exact-alarms" });
  assert.deepEqual(parseWebMessage('{"type":"pin-widget","widget":"day"}'), { type: "pin-widget", widget: "day" });
});

test("rejects malformed or unknown messages", () => {
  assert.equal(parseWebMessage("not json"), null);
  assert.equal(parseWebMessage("[]"), null);
  assert.equal(parseWebMessage('{"type":"nope"}'), null);
  assert.equal(parseWebMessage('{"type":"save-settings","patch":"x"}'), null);
  assert.equal(parseWebMessage('{"type":"view-change"}'), null);
  assert.equal(parseWebMessage('{"type":"set-look"}'), null);
  assert.deepEqual(parseWebMessage('{"type":"pin-widget","widget":"clock"}'), { type: "pin-widget", widget: "clock" });
  assert.deepEqual(parseWebMessage('{"type":"pin-widget","widget":"tasbih"}'), { type: "pin-widget", widget: "tasbih" });
  assert.equal(parseWebMessage('{"type":"pin-widget","widget":"year"}'), null);
});

test("unknown haptic kinds fall back to a light tick", () => {
  assert.deepEqual(parseWebMessage('{"type":"haptic","kind":"boom"}'), { type: "haptic", kind: "light" });
});

test("delivered scripts call ZakkirNative.receive with the message", () => {
  const calls: unknown[] = [];
  const window = { ZakkirNative: { receive: (m: unknown) => calls.push(m) } };
  new Function("window", deliverScript({ type: "settings", value: { a: "</script>" }, locale: "ar", exactAlarms: true }))(window);
  assert.deepEqual(calls, [{ type: "settings", value: { a: "</script>" }, locale: "ar", exactAlarms: true }]);
});
