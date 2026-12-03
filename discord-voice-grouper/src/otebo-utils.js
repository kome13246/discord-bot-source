export const OTEBO_DURATION_NONE = "none";
export const OTEBO_DURATION_30 = "30";
export const OTEBO_DURATION_60 = "60";

export const BUTTON_RECRUITMENT_CONFLICT_MESSAGE =
  "別のボタン募集が掲載されているときは送信できません。現在の募集が終了してから、もう一度お試しください。";

export const OTEBO_MERGED_NOTICE =
  "別の募集またはVCでの雑談が成立したため、このボタン募集は終了しました。\n参加希望の確定処理は行われていません。";

export const OTEBO_VOICE_STARTED_NOTICE =
  "VCが始まったため、このボタン募集は自動で取り消されました。\nぜひ開催中のVCへ参加してみてください。";

export function normalizeOteboDuration(value) {
  return [OTEBO_DURATION_30, OTEBO_DURATION_60].includes(String(value))
    ? String(value)
    : OTEBO_DURATION_NONE;
}

export function getOteboDurationText(value) {
  const duration = normalizeOteboDuration(value);
  if (duration === OTEBO_DURATION_30) return "30分間";
  if (duration === OTEBO_DURATION_60) return "1時間";
  return "";
}

export function normalizeOteboNote(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
}

export function sanitizeOteboMentions(value) {
  return normalizeOteboNote(value).replace(/@/g, "@\u200b");
}

export function formatOteboJstTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "不明";
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${String(jst.getUTCHours()).padStart(2, "0")}:${String(jst.getUTCMinutes()).padStart(2, "0")}`;
}

function jstDayNumber(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return Math.floor((date.getTime() + 9 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
}

/**
 * Start-time label for the scheduled recruitment.  A start time that falls
 * on the next JST calendar day is prefixed with 明日 so a slot past
 * midnight is not mistaken for a time that has already passed today.
 */
export function formatOteboStartLabel(value, now = new Date()) {
  const time = formatOteboJstTime(value);
  if (time === "不明") return time;
  const targetDay = jstDayNumber(value);
  const nowDay = jstDayNumber(now);
  return targetDay !== null && nowDay !== null && targetDay - nowDay === 1
    ? `明日 ${time}`
    : time;
}

export function formatOteboRecruitmentMessage({
  startAt,
  closingAt,
  duration = OTEBO_DURATION_NONE,
  mentionRoleId = null,
  mentionEnabled = true,
  note = "",
  memberCount = null,
  memberIds = null,
  now = new Date(),
} = {}) {
  const targetAt = startAt ?? closingAt;
  const startLabel = formatOteboStartLabel(targetAt, now);
  const durationText = getOteboDurationText(duration);
  const normalizedNote = sanitizeOteboMentions(note);
  const count = Array.isArray(memberIds) ? memberIds.length : memberCount;
  return [
    `【雑談募集】${mentionEnabled && mentionRoleId ? ` <@&${mentionRoleId}>` : ""}`,
    `${startLabel}から${durationText}の雑談の募集です`,
    `${startLabel}時点で2人以上の参加予定者がいたら集合メンションします。`,
    count === null || count === undefined ? null : `現在の参加予定者数：${count}人`,
    normalizedNote ? `ひとこと：${normalizedNote}` : null,
    "",
    "ボタンを押してからのキャンセルも可能ですのでお気軽に押してみてください！",
  ].filter((line) => line !== null).join("\n");
}

export function formatOteboSuccessNotice({
  roleId,
  duration = OTEBO_DURATION_NONE,
  note = "",
  startAt = null,
  now = new Date(),
} = {}) {
  const lines = [`<@&${roleId}> 雑談募集が成立しました！VCへの参加お願いします！`];
  if (startAt) lines.push(`開始時刻：${formatOteboStartLabel(startAt, now)}`);
  const durationText = getOteboDurationText(duration);
  const normalizedNote = sanitizeOteboMentions(note);
  if (durationText) lines.push(`通話時間：${durationText}`);
  if (normalizedNote) lines.push(`ひとこと：${normalizedNote}`);
  return lines.join("\n");
}

export function formatOteboFailureDm({
  guildName,
  startAt,
  now = new Date(),
} = {}) {
  return [
    `${guildName}からのお知らせです。`,
    `${formatOteboStartLabel(startAt, now)}からの雑談募集は、参加予定者が集まらなかったため終了しました。`,
    "今回は残念でしたが、また募集してみてくださいね。",
    "ご参加もお待ちしています。",
    "",
    "※このDMはBotからの自動送信です。返信はできません。",
  ].join("\n");
}

export function formatOteboVoiceStartedNotice() {
  return OTEBO_VOICE_STARTED_NOTICE;
}
