import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
buildKokuchiMentionRoleIds,
buildNewcomerRoleSnapshot,
formatAutoKokuchiWeekdayLabel,
getAutoKokuchiWeekdayChar,
normalizeAutoKokuchiWeekdayRoleIds,
resolveAutoKokuchiWeekdayRoleId,
resolveNextAutoKokuchiWeekdayLabel,
shouldConsumeNewcomerSnapshot,
} from "../src/auto-kokuchi-utils.js";
import { normalizeGuildSettings} from "../src/settings-store.js";
import { createNewcomerRoleService} from "../src/newcomer-role-service.js";
import { settingCommand} from "../src/commands.js";
import { readBotImplementationSource} from "./source-under-test.js";

// Weekday-newcomer-roles spec (2026-12-03). Discord IDs used below are
// syntactically valid dummy IDs.
const MONDAY_ROLE = "111111111111111111";
const TUESDAY_ROLE = "222222222222222222";
const NEWCOMER_ROLE = "333333333333333333";
const CALL_ROLE = "444444444444444444";
const EXTRA_MENTION_ROLE = "555555555555555555";

test("曜日別ロールの正規化: 有効なIDだけ残し、未登録の曜日は null になる", () => {
const normalized = normalizeAutoKokuchiWeekdayRoleIds({ 月: MONDAY_ROLE, 火: TUESDAY_ROLE, 水: "abc", 木: 123});
assert.equal(normalized.月, MONDAY_ROLE);
assert.equal(normalized.火, TUESDAY_ROLE);
assert.equal(normalized.水, null);
assert.equal(normalized.木, null);
assert.equal(normalized.金, null);
assert.equal(normalized.土, null);
assert.equal(normalized.日, null);
assert.deepEqual(normalizeAutoKokuchiWeekdayRoleIds(null), {
日: null, 月: null, 火: null, 水: null, 木: null, 金: null, 土: null,
});
assert.deepEqual(normalizeAutoKokuchiWeekdayRoleIds([TUESDAY_ROLE]), {
日: null, 月: null, 火: null, 水: null, 木: null, 金: null, 土: null,
});
});

test("曜日ロールの解決: 登録済みの曜日はID、未登録の曜日は null（フォールバックなし）", () => {
const settings = { autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE}};
assert.equal(resolveAutoKokuchiWeekdayRoleId(settings.autoKokuchiWeekdayRoleIds, "火"), TUESDAY_ROLE);
assert.equal(resolveAutoKokuchiWeekdayRoleId(settings.autoKokuchiWeekdayRoleIds, "土"), null);
assert.equal(resolveAutoKokuchiWeekdayRoleId(settings.autoKokuchiWeekdayRoleIds, "X"), null);
assert.equal(resolveAutoKokuchiWeekdayRoleId(null, "火"), null);
});

test("曜日解決はJST基準: 日付境界の前後で曜日が切り替わる", () => {
// 2026-12-01 23:59 JST is still Tuesday; 2026-12-02 00:30 JST is Wednesday.
assert.equal(getAutoKokuchiWeekdayChar(new Date("2026-12-01T14:59:00.000Z")), "火");
assert.equal(getAutoKokuchiWeekdayChar(new Date("2026-12-01T15:30:00.000Z")), "水");
const settings = { autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE}};
const beforeMidnight = buildKokuchiMentionRoleIds({
settings,
weekday: getAutoKokuchiWeekdayChar(new Date("2026-12-01T14:59:00.000Z")),
});
const afterMidnight = buildKokuchiMentionRoleIds({
settings,
weekday: getAutoKokuchiWeekdayChar(new Date("2026-12-01T15:30:00.000Z")),
});
assert.deepEqual(beforeMidnight, [TUESDAY_ROLE]);
assert.deepEqual(afterMidnight, []);
});

test("メンションロールの組み立て: 曜日ロールのみ／新規ロール追加／重複排除／未登録は空", () => {
const settings = {
autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE},
autoKokuchiNewcomerRoleId: NEWCOMER_ROLE,
};
assert.deepEqual(buildKokuchiMentionRoleIds({ settings, weekday: "火"}), [TUESDAY_ROLE]);
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings, weekday: "火", includeNewcomer: true}),
[TUESDAY_ROLE, NEWCOMER_ROLE],
);
// Manual /kokuchi never includes the newcomer role.
assert.deepEqual(buildKokuchiMentionRoleIds({ settings, weekday: "火", includeNewcomer: false}), [TUESDAY_ROLE]);
// Unregistered weekday: no fallback to any other role.
assert.deepEqual(buildKokuchiMentionRoleIds({ settings, weekday: "土"}), []);
assert.deepEqual(buildKokuchiMentionRoleIds({ settings: {}, weekday: "火", includeNewcomer: true}), []);
// Same role registered for both purposes is mentioned once.
const sameRoleSettings = {
autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE},
autoKokuchiNewcomerRoleId: TUESDAY_ROLE,
};
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings: sameRoleSettings, weekday: "火", includeNewcomer: true}),
[TUESDAY_ROLE],
);
});

test("メンションロールの組み立て: 告知メンションロール（kokuchiMentionRoleIds）が曜日・新規の後ろに付く", () => {
const settings = {
autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE},
autoKokuchiNewcomerRoleId: NEWCOMER_ROLE,
kokuchiMentionRoleIds: [CALL_ROLE, EXTRA_MENTION_ROLE],
};
// Weekday only + mention roles.
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings, weekday: "火"}),
[TUESDAY_ROLE, CALL_ROLE, EXTRA_MENTION_ROLE],
);
// Newcomer combined with mention roles: order is weekday, newcomer, mention roles.
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings, weekday: "火", includeNewcomer: true}),
[TUESDAY_ROLE, NEWCOMER_ROLE, CALL_ROLE, EXTRA_MENTION_ROLE],
);
// Mention roles are included even when the weekday has no registered role.
assert.deepEqual(buildKokuchiMentionRoleIds({ settings, weekday: "土"}), [CALL_ROLE, EXTRA_MENTION_ROLE]);
// Dedupe: a role that is both the weekday role and a mention role appears once.
const dedupeSettings = {
autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE},
autoKokuchiNewcomerRoleId: TUESDAY_ROLE,
kokuchiMentionRoleIds: [TUESDAY_ROLE, CALL_ROLE, CALL_ROLE],
};
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings: dedupeSettings, weekday: "火", includeNewcomer: true}),
[TUESDAY_ROLE, CALL_ROLE],
);
// Unset / empty mention roles behave exactly as before.
const noMentionSettings = {
autoKokuchiWeekdayRoleIds: { 火: TUESDAY_ROLE},
autoKokuchiNewcomerRoleId: NEWCOMER_ROLE,
};
assert.deepEqual(buildKokuchiMentionRoleIds({ settings: noMentionSettings, weekday: "火"}), [TUESDAY_ROLE]);
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings: {...noMentionSettings, kokuchiMentionRoleIds: []}, weekday: "火", includeNewcomer: true}),
[TUESDAY_ROLE, NEWCOMER_ROLE],
);
// Invalid entries in kokuchiMentionRoleIds are skipped.
assert.deepEqual(
buildKokuchiMentionRoleIds({ settings: { kokuchiMentionRoleIds: ["abc", "", null, CALL_ROLE]}, weekday: "火"}),
[CALL_ROLE],
);
});

test("曜日ラベル: 全曜日ぶん生成でき、不正な値は null", () => {
for (const day of ["日", "月", "火", "水", "木", "金", "土"]) {
assert.equal(formatAutoKokuchiWeekdayLabel(day), `${day}曜日`);
}
assert.equal(formatAutoKokuchiWeekdayLabel("火曜"), null);
assert.equal(formatAutoKokuchiWeekdayLabel(null), null);
});

test("設定の正規化: 曜日別ロールと新規用ロールが検証される", () => {
const normalized = normalizeGuildSettings({
autoKokuchiWeekdayRoleIds: { 月: MONDAY_ROLE, 火: "not-an-id"},
autoKokuchiNewcomerRoleId: NEWCOMER_ROLE,
});
assert.equal(normalized.autoKokuchiWeekdayRoleIds.月, MONDAY_ROLE);
assert.equal(normalized.autoKokuchiWeekdayRoleIds.火, null);
assert.equal(normalized.autoKokuchiWeekdayRoleIds.土, null);
assert.equal(normalized.autoKokuchiNewcomerRoleId, NEWCOMER_ROLE);

const empty = normalizeGuildSettings({});
assert.deepEqual(empty.autoKokuchiWeekdayRoleIds, {
日: null, 月: null, 火: null, 水: null, 木: null, 金: null, 土: null,
});
assert.equal(empty.autoKokuchiNewcomerRoleId, null);
});

test("/setting auto_kokuchi に曜日別ロールと新規用ロールのオプションがある", () => {
const command = settingCommand.toJSON();
const autoKokuchi = command.options.find((option) => option.name === "auto_kokuchi");
const roleOptions = [
"monday_role", "tuesday_role", "wednesday_role", "thursday_role",
"friday_role", "saturday_role", "sunday_role", "newcomer_role",
];
for (const name of roleOptions) {
const option = autoKokuchi.options.find((candidate) => candidate.name === name);
assert.equal(option?.type, 8, `${name} must be a role option`);
assert.equal(option?.required?? false, false, `${name} must be optional`);
}
});

test("新規ロールのスナップショット: Botと不正なエントリを除き、重複を除く", () => {
const snapshot = buildNewcomerRoleSnapshot([
{ id: "100000000000000001", user: { bot: false}},
{ id: "100000000000000001", user: { bot: false}},
{ id: "100000000000000002", user: { bot: true}},
{ id: "100000000000000003"},
{ user: { bot: false}},
null,
]);
assert.deepEqual(snapshot, ["100000000000000001", "100000000000000003"]);
assert.deepEqual(buildNewcomerRoleSnapshot(null), []);
});

test("新規ロールの消費判定: 自動予約＋スナップショットあり＋未消費のときだけ", () => {
const base = { source: "auto", newcomerSnapshotMemberIds: ["100000000000000001"], newcomerRoleRemovedAt: null};
assert.equal(shouldConsumeNewcomerSnapshot(base), true);
assert.equal(shouldConsumeNewcomerSnapshot({...base, source: "manual"}), false);
assert.equal(shouldConsumeNewcomerSnapshot({...base, newcomerSnapshotMemberIds: []}), false);
assert.equal(shouldConsumeNewcomerSnapshot({...base, newcomerSnapshotMemberIds: undefined}), false);
assert.equal(shouldConsumeNewcomerSnapshot({...base, newcomerRoleRemovedAt: new Date()}), false);
assert.equal(shouldConsumeNewcomerSnapshot(null), false);
});

function fakeMember({ id = "100000000000000001", bot = false, heldRoleIds = []} = {}) {
const added = [];
return {
id,
guild: { id: "900000000000000001"},
user: { bot},
roles: {
cache: new Map(heldRoleIds.map((roleId) => [roleId, { id: roleId}])),
add: async (roleId, reason) => { added.push([roleId, reason]);},
},
added,
};
}

test("新規ロールの自動付与: 設定済みのときだけ参加時に付与する", async () => {
const withRole = createNewcomerRoleService({
getGuildSettings: async () => ({ autoKokuchiNewcomerRoleId: NEWCOMER_ROLE}),
});
const member = fakeMember();
await withRole.handleMemberAdd(member);
assert.equal(member.added.length, 1);
assert.equal(member.added[0][0], NEWCOMER_ROLE);

const withoutRole = createNewcomerRoleService({
getGuildSettings: async () => ({ autoKokuchiNewcomerRoleId: null}),
});
const member2 = fakeMember();
await withoutRole.handleMemberAdd(member2);
assert.equal(member2.added.length, 0);

const botMember = fakeMember({ bot: true});
await withRole.handleMemberAdd(botMember);
assert.equal(botMember.added.length, 0);

const alreadyHeld = fakeMember({ heldRoleIds: [NEWCOMER_ROLE]});
await withRole.handleMemberAdd(alreadyHeld);
assert.equal(alreadyHeld.added.length, 0);
});

test("配線: 参加イベントで新規ロール付与が呼ばれ、告知と集合開始でスナップショットと解除が行われる", async () => {
const source = await readBotImplementationSource();
const router = await readFile(new URL("../src/app/discord-event-router.js", import.meta.url), "utf8");

assert.match(router, /services\.newcomerRole\?\.handleMemberAdd/);
assert.match(source, /createNewcomerRoleService/);
assert.match(source, /newcomerRole: newcomerRoleService/);

const publication = source.slice(source.indexOf("async function publishKokuchi"), source.indexOf("async function scheduleKokuchiReservation"));
assert.match(publication, /newcomerSnapshotMemberIds/);
assert.match(publication, /buildNewcomerRoleSnapshot/);
assert.match(publication, /source === "auto"|isAutoPublication/);

const reminder = source.slice(source.indexOf("async function sendKokuchiGatheringReminder"), source.indexOf("async function applyGatheringVcUnlock"));
assert.match(reminder, /shouldConsumeNewcomerSnapshot/);
assert.match(reminder, /consumeNewcomerSnapshot/);
// Consumption happens only after the reminder's "sent" transition.
assert.ok(reminder.indexOf("toState: \"sent\"") < reminder.indexOf("shouldConsumeNewcomerSnapshot"));

// The 30-minute pre-notice keeps no role mention.
assert.match(source, /content: "30分前です！ぜひご参加ください！",\s*allowedMentions: \{ parse: \[\] \}/);
});

test("/setting show に定期イベント自動化の欄（曜日別ロール・新規用ロール含む）が出る", async () => {
const source = await readBotImplementationSource();
const formatSettings = source.slice(source.indexOf("function formatSettings"), source.indexOf("async function persistSplitParticipantMemberIds"));
assert.match(formatSettings, /定期イベント自動化/);
assert.match(formatSettings, /曜日別ロール/);
assert.match(formatSettings, /新規用ロール/);
assert.match(formatSettings, /autoKokuchiWeekdayRoleIds/);
assert.match(formatSettings, /autoKokuchiNewcomerRoleId/);
});

test("次回曜日の解決: 火・土設定では火→土、土→火になる", () => {
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["火", "土"], currentWeekday: "火" }), "土曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["火", "土"], currentWeekday: "土" }), "火曜日");
// Stored settings are kept in week order (日..土); resolution must not depend on input order.
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["土", "火"], currentWeekday: "火" }), "土曜日");
});

test("次回曜日の解決: 毎日設定では翌日の曜日になる", () => {
const daily = ["日", "月", "火", "水", "木", "金", "土"];
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: daily, currentWeekday: "水" }), "木曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: daily, currentWeekday: "土" }), "日曜日");
});

test("次回曜日の解決: 開催曜日が1つだけなら同じ曜日（翌週）になる", () => {
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["火"], currentWeekday: "火" }), "火曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["日"], currentWeekday: "日" }), "日曜日");
});

test("次回曜日の解決: 開催曜日が未設定なら従来の火・土トグルを維持する", () => {
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: [], currentWeekday: "火" }), "土曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: [], currentWeekday: "土" }), "火曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: null, currentWeekday: "火" }), "土曜日");
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: null, currentWeekday: null }), "火曜日");
// Days configured but the current weekday is unknown: still the legacy toggle.
assert.equal(resolveNextAutoKokuchiWeekdayLabel({ days: ["水", "金"], currentWeekday: null }), "火曜日");
});

test("配線: 終了お礼の次回曜日は開催曜日設定から解決される", async () => {
const source = await readBotImplementationSource();
assert.match(source, /resolveNextAutoKokuchiWeekdayLabel\(\{\s*days: settings\?\.autoKokuchiDays,\s*currentWeekday: settings\?\.lastKokuchiWeekday/);
assert.doesNotMatch(source, /lastKokuchiWeekday === "火" \? "土曜日" : "火曜日"/);
});
