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
 * Builds the failure message body. When a participant role ID is given, that
 * role's mention is prepended instead of any personal mention: the outcome
 * is posted to the result channel, which the gathered members can only view
 * with the participant role, so the role mention is what reaches them.
 * Without a role ID, when exactly one member is waiting, that member's
 * mention is prepended so they notice the event did not start
 * (spec §5.5: no forced disconnect). With zero members nothing is prepended.
 */
export function buildAutoKokuchiFailureMessage(template, { eventAt = null, members = [], mentionRoleId = null } = {}) {
  const list = Array.isArray(members) ? members.filter((m) => m?.id) : [];
  const body = formatAutoKokuchiMessage(template, { eventAt, count: list.length });
  if (mentionRoleId) return `<@&${mentionRoleId}> ${body}`;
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

const DISCORD_ID_PATTERN = /^\d{5,25}$/;

/**
 * Normalizes the weekday -> role ID map used by the weekday-role mentions
 * (spec: weekday-newcomer-roles-spec-2026-12-03.md §A). Accepts a plain
 * object keyed by weekday characters; every weekday ends up present with
 * either a valid Discord ID or null (unregistered = no mention, which is a
 * regular state, not an error).
 */
export function normalizeAutoKokuchiWeekdayRoleIds(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const normalized = {};
  for (const day of AUTO_KOKUCHI_WEEKDAYS) {
    const candidate = source[day];
    normalized[day] = typeof candidate === "string" && DISCORD_ID_PATTERN.test(candidate) ? candidate : null;
  }
  return normalized;
}

/** Role ID registered for a weekday character, or null when unregistered. */
export function resolveAutoKokuchiWeekdayRoleId(weekdayRoleIds, weekday) {
  if (!AUTO_KOKUCHI_WEEKDAYS.includes(weekday)) return null;
  const normalized = normalizeAutoKokuchiWeekdayRoleIds(weekdayRoleIds);
  return normalized[weekday];
}

/** Normalizes a single optional Discord ID setting (or null). */
export function normalizeAutoKokuchiRoleId(value) {
  return typeof value === "string" && DISCORD_ID_PATTERN.test(value) ? value : null;
}

/**
 * Builds the ordered, deduplicated role IDs mentioned by a kokuchi message:
 * the weekday role first, then the newcomer role when the caller asks for
 * it (auto publications only; manual /kokuchi never mentions or consumes
 * the newcomer role), then every role registered in kokuchiMentionRoleIds
 * （告知メンションロール, e.g. the @通話 role), which is mentioned by both
 * the announcement and the gathering reminder regardless of the weekday.
 * Unregistered pieces are simply omitted, so an empty result means the
 * message goes out with no role mention at all.
 */
export function buildKokuchiMentionRoleIds({ settings = null, weekday = null, includeNewcomer = false } = {}) {
  const roleIds = [];
  const weekdayRoleId = resolveAutoKokuchiWeekdayRoleId(settings?.autoKokuchiWeekdayRoleIds, weekday);
  if (weekdayRoleId) roleIds.push(weekdayRoleId);
  if (includeNewcomer) {
    const newcomerRoleId = normalizeAutoKokuchiRoleId(settings?.autoKokuchiNewcomerRoleId);
    if (newcomerRoleId && !roleIds.includes(newcomerRoleId)) roleIds.push(newcomerRoleId);
  }
  const mentionRoleIds = Array.isArray(settings?.kokuchiMentionRoleIds) ? settings.kokuchiMentionRoleIds : [];
  for (const candidate of mentionRoleIds) {
    const roleId = normalizeAutoKokuchiRoleId(candidate);
    if (roleId && !roleIds.includes(roleId)) roleIds.push(roleId);
  }
  return roleIds;
}

/** "火曜日" style label for any weekday character; null for anything else. */
export function formatAutoKokuchiWeekdayLabel(weekday) {
  return AUTO_KOKUCHI_WEEKDAYS.includes(weekday) ? `${weekday}曜日` : null;
}

/**
 * Normalizes a configured auto kokuchi day list into week order. Accepts
 * the stored form (an array of weekday characters, as normalized by the
 * settings store) or a raw string; returns [] for anything unusable.
 */
function normalizeAutoKokuchiDayList(value) {
  const raw = Array.isArray(value)
    ? value
    : (typeof value === "string" ? parseAutoKokuchiDays(value).days : []);
  const configured = new Set(raw.filter((day) => AUTO_KOKUCHI_WEEKDAYS.includes(day)));
  return AUTO_KOKUCHI_WEEKDAYS.filter((day) => configured.has(day));
}

/**
 * "○曜日" label of the next scheduled event after `currentWeekday`,
 * derived from the configured auto kokuchi days: the first configured
 * weekday that follows the current one in week order, wrapping around
 * the week (a single configured day therefore resolves to itself, i.e.
 * the same weekday next week, and daily schedules resolve to tomorrow).
 * When no days are configured, or the current weekday is unknown, the
 * legacy 火・土 toggle is kept so existing servers see no change.
 */
export function resolveNextAutoKokuchiWeekdayLabel({ days = null, currentWeekday = null } = {}) {
  const configured = normalizeAutoKokuchiDayList(days);
  if (!configured.length || !AUTO_KOKUCHI_WEEKDAYS.includes(currentWeekday)) {
    return currentWeekday === "火" ? "土曜日" : "火曜日";
  }
  const currentIndex = AUTO_KOKUCHI_WEEKDAYS.indexOf(currentWeekday);
  for (let step = 1; step <= AUTO_KOKUCHI_WEEKDAYS.length; step += 1) {
    const candidate = AUTO_KOKUCHI_WEEKDAYS[(currentIndex + step) % AUTO_KOKUCHI_WEEKDAYS.length];
    if (configured.includes(candidate)) return formatAutoKokuchiWeekdayLabel(candidate);
  }
  return formatAutoKokuchiWeekdayLabel(currentWeekday);
}

/**
 * Extracts the snapshot of newcomer-role holder IDs at announcement time.
 * Members are discord.js-like objects; bots and malformed entries are
 * dropped and IDs are deduplicated.
 */
export function buildNewcomerRoleSnapshot(members) {
  const ids = new Set();
  for (const member of Array.isArray(members) ? members : []) {
    if (!member?.id || member.user?.bot) continue;
    ids.add(String(member.id));
  }
  return [...ids];
}

/**
 * Whether a reservation's newcomer snapshot should be consumed (roles
 * removed) now: only auto reservations with a recorded snapshot that has
 * not been consumed yet. Cancelled events never reach the gathering
 * reminder's "sent" transition, so they never consume the snapshot.
 */
export function shouldConsumeNewcomerSnapshot(reservation) {
  if (!reservation || reservation.source !== "auto") return false;
  if (!Array.isArray(reservation.newcomerSnapshotMemberIds) || reservation.newcomerSnapshotMemberIds.length === 0) return false;
  return !reservation.newcomerRoleRemovedAt;
}

/** Whether an announcement datetime is inside the auto-reservation window. */
export function isWithinAutoKokuchiWindow(announcementAt, now = new Date()) {
  if (!(announcementAt instanceof Date) || !Number.isFinite(announcementAt.getTime())) return false;
  const delta = announcementAt.getTime() - now.getTime();
  return delta > 0 && delta <= AUTO_KOKUCHI_RESERVATION_WINDOW_MS;
}

/**
 * Channel fields an unpublished auto reservation must adopt when the
 * /setting kokuchi destinations change after the reservation was created
 * (spec §5.6). A reservation freezes targetChannelId / overviewChannelId at
 * creation time, so a later destination change has to be written back
 * explicitly; otherwise the announcement keeps going to the old channel.
 * Returns a patch with only the fields that differ, or null when nothing
 * needs to change. A destination that is unknown (null) never overwrites
 * the reservation: the old destination is kept rather than guessed.
 */
export function buildAutoKokuchiChannelPatch({ announcementChannelId = null, overviewChannelId = null, reservation = null } = {}) {
  if (!reservation) return null;
  const patch = {};
  if (announcementChannelId && announcementChannelId !== (reservation.targetChannelId ?? null)) {
    patch.targetChannelId = announcementChannelId;
  }
  if (overviewChannelId && overviewChannelId !== (reservation.overviewChannelId ?? null)) {
    patch.overviewChannelId = overviewChannelId;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
