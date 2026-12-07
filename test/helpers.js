// Shared test setup: the app checkout (MATPLAY_APP, else the default sibling folder), loaded once.
import { appPathOf, loadConfig } from "../src/config.js";
import { loadApp } from "../src/app.js";

let appP;
export const getApp = () => (appP ||= loadApp(appPathOf({})));

export async function moments() {
  const app = await getApp();
  const { PUBLISH_ORDER, JOURNAL, slotAt, slotOf } = app.catalog;
  const LAST = PUBLISH_ORDER[PUBLISH_ORDER.length - 1];
  const ALL_OUT = slotAt(slotOf(LAST));
  return { app, LAST, ALL_OUT, BEFORE_LAST: ALL_OUT - 1, UNLISTED: JOURNAL.map((p) => p.no).find((no) => !PUBLISH_ORDER.includes(no)) };
}

export const config = (over = {}) => ({ ...loadConfig(), ...over });
