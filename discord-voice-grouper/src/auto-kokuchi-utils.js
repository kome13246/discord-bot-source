// Pure helpers for the /kokuchi -> /splitvc recurring-event automation
// (spec: auto-kokuchi-splitvc-spec-2026-12-01.md).
//
// All calculations are JST based, mirroring kokuchi-reservation-utils.js.
// The existing hour-only helpers there are intentionally left untouched; the
// minute-precision, multi-weekday calculation lives here instead.

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
// Index matches Date#getUTCDay() on a JST-shifted date: 0=Sunday .. 6=Saturday.
export const AUTO_KOKUCHI_WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export const AUTO_KOKUCHI_START_CHECK_TYPE = "kokuchi_auto_start_check";
export const AUTO_KOKUCHI_RESERVATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Parses the `days` option of /setting auto_kokuchi (e.g. "火,土").
 * Accepts comma / Japanese separators, whitespace, full-width characters and
 * an optional trailing 曜日/曜. Returns { days, error } where days are the
 * weekday characters in week order (日..土), deduplicated.
 */
export function parseAutoKokuchiDays(value) {
  if (typeof value !== "string" || !value.trim()) {
    return { days: [], error: "実施曜日を指定してください（例: 火,土）。" };
  }
  const normalized = value
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/曜日/g, "")
    .replace(/曜/g, "");
  const tokens = normalized.split(/[,、・\s]+/).filter(Boolean);
  const days = new Set();
  for (const token of tokens) {
    // A token may pack several weekdays without separators, e.g. "火土".
    for (const ch of token) {
      if (!AUTO_KOKUCHI_WEEKDAYS.includes(ch)) {
        return { days: [], error: `実施曜日に解釈できない文字が含まれています: ${ch}` };
      }
      days.add(ch);
    }
  }
  if (days.size === 0) {
    return { days: [], error: "実施曜日を指定してください（例: 火,土）。" };
  }
  return {
    days: AUTO_KOKUCHI_WEEKDAYS.filter((day) => days.has(day)),
    error: null,
  };
}

/** Normalizes an "HH:mm" string, or returns null when invalid. */
export function normalizeAutoKokuchiTime(value) {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

function jstParts(date) {
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return {
    year: jst.getUTCFullYear(),
    month: jst.getUTCMonth(),
    day: jst.getUTCDate(),
    weekdayIndex: jst.getUTCDay(),
  };
}

function jstDateTimeToUtc(year, month, day, hour, minute) {
  return new Date(Date.UTC(year, month, day, hour, minute, 0, 0) - JST_OFFSET_MS);
}

/**
 * Returns the next announcement datetime (JST) strictly after `now` whose
 * weekday is in `days`, at `announceTime` ("HH:mm"). Null when inputs are
 * invalid.
 */
export function getNextAutoKokuchiAnnouncementAt({ days, announceTime, now = new Date() } = {}) {
  const time = normalizeAutoKokuchiTime(announceTime);
  if (!time || !Array.isArray(days) || days.length === 0) return null;
  const [hour, minute] = time.split(":").map(Number);
  const wanted = new Set(days.map((day) => AUTO_KOKUCHI_WEEKDAYS.indexOf(day)).filter((i) => i >= 0));
  if (wanted.size === 0) return null;
  const base = jstParts(now);
  for (let offset = 0; offset <= 7; offset += 1) {
    const probe = new Date(Date.UTC(base.year, base.month, base.day + offset));
    if (!wanted.has(probe.getUTCDay())) continue;
    const candidate = jstDateTimeToUtc(probe.getUTCFullYear(), probe.getUTCMonth(), probe.getUTCDate(), hour, minute);
    if (candidate.getTime() > now.getTime()) return candidate;
  }
  return null;
}

/** Weekday character (JST) of a date. */
export function getAutoKokuchiWeekdayChar(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return null;
  return AUTO_KOKUCHI_WEEKDAYS[jstParts(date).weekdayIndex];
}

/** Formats a date as "M月D日" in JST, for the {date} placeholder. */
export function formatAutoKokuchiDate(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return "";
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;
}

/** Formats a date as "HH:mm" in JST. */
export function formatAutoKokuchiTime(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return "";
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return `${String(jst.getUTCHours()).padStart(2, "0")}:${String(jst.getUTCMinutes()).padStart(2, "0")}`;
}

/**
 * Expands the message placeholders {date} {weekday} {event_time} {count}.
 * Unknown placeholders are left as-is.
 */
export function formatAutoKokuchiMessage(template, { eventAt = null, count = null } = {}) {
  if (typeof template !== "string") return "";
  const date = eventAt ? new Date(eventAt) : null;
  return template
    .replaceAll("{date}", date ? formatAutoKokuchiDate(date) : "")
    .replaceAll("{weekday}", date ? getAutoKokuchiWeekdayChar(date) ?? "" : "")
    .replaceAll("{event_time}", date ? formatAutoKokuchiTime(date) : "")
    .replaceAll("{count}", count === null || count === undefined ? "" : String(count));
}

/** Start-check branch: 2 or more non-bot members means the event is on. */
export function classifyAutoKokuchiStart(count) {
  return Number(count) >= 2 ? "success" : "failure";
}

/**
 * Builds the failure message body. When exactly one member is waiting, that
 * member's mention is prepended so they notice the event did not start
 * (spec §5.5: no forced disconnect). With zero members nothing is prepended.
 */
export function buildAutoKokuchiFailureMessage(template, { eventAt = null, members = [] } = {}) {
  const list = Array.isArray(members) ? members.filter((m) => m?.id) : [];
  const body = formatAutoKokuchiMessage(template, { eventAt, count: list.length });
  if (list.length === 1) return `<@${list[0].id}> ${body}`;
  return body;
}

/** Fixed admin pre-notice text (spec §5.2), without the role mention prefix. */
export function buildAutoKokuchiAdminNotice({ eventAt = null } = {}) {
  const date = eventAt ? new Date(eventAt) : null;
  const when = date
    ? `${formatAutoKokuchiDate(date)}（${getAutoKokuchiWeekdayChar(date) ?? ""}）${formatAutoKokuchiTime(date)}`
    : "";
  return [
    "定期イベントの告知を行います",
    `開催: ${when}`,
    "キャンセルは下のボタンから行えます",
  ].join("\n");
}

/** Whether an announcement datetime is inside the auto-reservation window. */
export function isWithinAutoKokuchiWindow(announcementAt, now = new Date()) {
  if (!(announcementAt instanceof Date) || !Number.isFinite(announcementAt.getTime())) return false;
  const delta = announcementAt.getTime() - now.getTime();
  return delta > 0 && delta <= AUTO_KOKUCHI_RESERVATION_WINDOW_MS;
}
