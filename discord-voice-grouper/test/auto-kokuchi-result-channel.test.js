import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeGuildSettings } from "../src/settings-store.js";
import { settingCommand } from "../src/commands.js";

test("/setting auto_kokuchi に result_channel と review_send_channel が登録されている", () => {
  const json = settingCommand.toJSON();
  const sub = json.options.find((option) => option.name === "auto_kokuchi");
  assert.ok(sub, "auto_kokuchi subcommand must exist");
  const options = new Map(sub.options.map((option) => [option.name, option]));
  for (const expected of ["result_channel", "review_send_channel"]) {
    const option = options.get(expected);
    assert.ok(option, `missing option ${expected}`);
    // Channel options restricted to text / announcement channels.
    assert.deepEqual(option.channel_types, [0, 5]);
    assert.equal(option.required, false);
  }
});

test("GuildSettings正規化: autoKokuchiResultChannelId が検証される", () => {
  const valid = normalizeGuildSettings({ autoKokuchiResultChannelId: "123456789012345678" });
  assert.equal(valid.autoKokuchiResultChannelId, "123456789012345678");
  const invalid = normalizeGuildSettings({ autoKokuchiResultChannelId: "not-a-channel" });
  assert.equal(invalid.autoKokuchiResultChannelId, null);
  const empty = normalizeGuildSettings({});
  assert.equal(empty.autoKokuchiResultChannelId, null);
});

test("設定ハンドラ: auto側から result_channel と review_send_channel（共有フィールド）を保存する", async () => {
  const source = await readFile(new URL("../src/features/guild-operations.js", import.meta.url), "utf8");
  const handler = source.slice(source.indexOf("async function handleAutoKokuchiSetting"), source.indexOf("async function handleRtcSetting"));
  assert.match(handler, /getChannel\("result_channel", false\)/);
  assert.match(handler, /getChannel\("review_send_channel", false\)/);
  assert.match(handler, /autoKokuchiResultChannelId: resultChannel \? resultChannel\.id/);
  // The review destination shares the existing field used by /setting forms.
  assert.match(handler, /reviewSendChannelId: reviewSendChannel \? reviewSendChannel\.id/);
  // The review channel is validated for bot view/send access before saving.
  assert.match(handler, /reviewSendChannel\.permissionsFor\(me\)/);
});

test("runSplitVoice: operationChannel 指定時にアダプタの channel が差し替わり、未指定時は sourceChannel のまま", async () => {
  const source = await readFile(new URL("../src/features/voice-split.js", import.meta.url), "utf8");
  const start = source.indexOf("async function runSplitVoice");
  assert.ok(start >= 0, "runSplitVoice must exist");
  const body = source.slice(start, source.indexOf("async function getPbChildChannelName", start));
  assert.match(body, /operationChannel = null/);
  assert.match(body, /const effectiveOperationChannel = operationChannel \?\? sourceChannel \?\? null;/);
  assert.match(body, /channelId: effectiveOperationChannel\?\.id \?\? null,/);
  assert.match(body, /channel: effectiveOperationChannel,/);
  // The manual /splitvc path must not pass through runSplitVoice overrides:
  // handleSplitVoice still derives its operation channel from the interaction.
  assert.match(source, /const operationChannel = getSendableChannel\(interaction\);/);
});

test("開始チェック: result_channel が有効な場合は成功/不成立メッセージの送信先にもなり、operationChannel にも渡される", async () => {
  const source = await readFile(new URL("../src/features/kokuchi.js", import.meta.url), "utf8");
  const start = source.indexOf("executeAutoKokuchiStartCheck");
  assert.ok(start >= 0, "executeAutoKokuchiStartCheck must exist");
  const body = source.slice(start, source.indexOf("runAutoKokuchiReservationCheck", start));
  assert.match(body, /settings\?\.autoKokuchiResultChannelId/);
  // The result channel is resolved before the outcome messages and becomes
  // their destination; without it the previous textChannel is used.
  assert.match(body, /const messageChannel = resultChannel \?\? textChannel;/);
  assert.match(body, /await messageChannel\.send\(\{\s+content: successContent,/);
  assert.match(body, /await messageChannel\.send\(participantRoleId/);
  // The split handler wiring is unchanged: the same resolved channel is the
  // operation channel, with the previous fallback when it is unusable.
  assert.match(body, /const operationChannel = resultChannel;/);
  assert.match(body, /operationChannel,/);
  assert.match(body, /const notifyChannel = operationChannel \?\? textChannel;/);
});

test("開始チェック: 送信前に参加者ロールを付与し、メンションはロールメンションに統一される", async () => {
  const source = await readFile(new URL("../src/features/kokuchi.js", import.meta.url), "utf8");
  const start = source.indexOf("executeAutoKokuchiStartCheck");
  assert.ok(start >= 0, "executeAutoKokuchiStartCheck must exist");
  const body = source.slice(start, source.indexOf("runAutoKokuchiReservationCheck", start));
  // The splitvc participant role (same resolution as settings validation) is
  // granted to the gathered members before the messages are sent.
  assert.match(body, /const participantRoleId = settings\?\.tempRoleId \?\? settings\?\.participantRoleId \?\? null;/);
  assert.match(body, /startCheckGrantedMemberIds = await grantAutoKokuchiParticipantRole\(\{ guild, settings, members, roleId: participantRoleId, eventId \}\);/);
  // Failure: role mention replaces the personal mentions.
  assert.match(body, /mentionRoleId: participantRoleId/);
  assert.match(body, /allowedMentions: \{ roles: \[participantRoleId\] \}/);
  // Success: the role mention is prepended to the message body.
  assert.match(body, /const successContent = participantRoleId \? `<@&\$\{participantRoleId\}> \$\{successBody\}` : successBody;/);
  // The grant helper skips members who already hold the role and never
  // disconnects anyone.
  const helperStart = source.indexOf("grantAutoKokuchiParticipantRole");
  const helper = source.slice(helperStart, source.indexOf("executeAutoKokuchiStartCheck", helperStart));
  assert.match(helper, /member\.roles\?\.cache\?\.has\(roleId\)\) continue;/);
  assert.match(helper, /await member\.roles\.add\(roleId,/);
  assert.equal(helper.includes(".disconnect("), false);
});

test("開始チェック付与: VoiceParticipantRoleGrantに記録し、記録失敗時はロールバックして付与メンバーIDを返す", async () => {
  const source = await readFile(new URL("../src/features/kokuchi.js", import.meta.url), "utf8");
  const helperStart = source.indexOf("async function grantAutoKokuchiParticipantRole");
  assert.ok(helperStart >= 0, "grantAutoKokuchiParticipantRole must exist");
  const helper = source.slice(helperStart, source.indexOf("async function scheduleStartCheckRoleRemoval", helperStart));
  // Each new grant is recorded under the start-check source so a later
  // removal can match it (removeVoiceParticipantRole only revokes recorded
  // grants).
  assert.match(helper, /await VoiceParticipantRoleGrant\.updateOne\(/);
  assert.match(helper, /sourceType: "auto_kokuchi_start_check",\s+sourceId: eventId,/);
  assert.match(helper, /grantedByBot: true,/);
  assert.match(helper, /status: "active",/);
  assert.match(helper, /\{ upsert: true \}/);
  // Recording failure rolls the Discord grant back instead of leaving an
  // untracked role behind.
  assert.match(helper, /await member\.roles\.remove\(roleId, "Rollback untracked auto kokuchi start check role"\)/);
  // The caller learns who was newly granted (already-holding members are
  // skipped and never enter the removal targets).
  assert.match(helper, /grantedMemberIds\.push\(member\.id\);/);
  assert.match(helper, /return grantedMemberIds;/);
});

test("開始チェック成功時: grant記録をセッションへ付け替え、解除対象に合流させる", async () => {
  const source = await readFile(new URL("../src/features/kokuchi.js", import.meta.url), "utf8");
  const adoptStart = source.indexOf("async function adoptStartCheckRoleGrants");
  assert.ok(adoptStart >= 0, "adoptStartCheckRoleGrants must exist");
  const adopt = source.slice(adoptStart, source.indexOf("executeAutoKokuchiStartCheck", adoptStart));
  // Grant records are re-pointed at the split session...
  assert.match(adopt, /await VoiceParticipantRoleGrant\.updateMany\(/);
  assert.match(adopt, /sourceType: "auto_kokuchi_start_check",/);
  assert.match(adopt, /\{ \$set: \{ sourceType: "splitvc", sourceId: sessionId \} \}/);
  // ...and the members join the session's recorded removal targets, so the
  // existing post-countdown bulk removal revokes them.
  assert.match(adopt, /await SplitProcessSession\.updateOne\(/);
  assert.match(adopt, /\$addToSet: \{ participantRoleGrantedMemberIds: \{ \$each: memberIds \} \}/);
  // No session (or a different participant role) means no adoption; the
  // caller falls back to a delayed removal.
  assert.match(adopt, /if \(!sessionId \|\| memberIds\.length === 0\) return false;/);
  const start = source.indexOf("executeAutoKokuchiStartCheck");
  const body = source.slice(start, source.indexOf("runAutoKokuchiReservationCheck", start));
  assert.match(body, /const adopted = await adoptStartCheckRoleGrants\(\{ guild, roleId: participantRoleId, memberIds: startCheckGrantedMemberIds, eventId, splitResult \}\)/);
  assert.match(body, /if \(!adopted\) \{/);
});

test("開始チェック不成立・自動振り分け失敗時: 遅延解除を予約する（guardに巻き込まれないpayload）", async () => {
  const source = await readFile(new URL("../src/features/kokuchi.js", import.meta.url), "utf8");
  const schedStart = source.indexOf("async function scheduleStartCheckRoleRemoval");
  assert.ok(schedStart >= 0, "scheduleStartCheckRoleRemoval must exist");
  const sched = source.slice(schedStart, source.indexOf("async function adoptStartCheckRoleGrants", schedStart));
  assert.match(sched, /actionKey: `start-check-role-remove:\$\{eventId\}`,/);
  assert.match(sched, /type: "split_role_remove",/);
  // Wait matches the split session's role-removal wait (default 150 min).
  assert.match(sched, /settings\?\.roleRemoveWaitMinutes/);
  assert.match(sched, /DEFAULT_ROLE_REMOVE_WAIT_MINUTES \?\? 150/);
  assert.match(sched, /delayMs: waitMinutes \* 60 \* 1000,/);
  assert.match(sched, /timers: callWaitRoleRemovalTimers,/);
  // Payload identifies the grants by source only; a kokuchiEventId would
  // let the lifecycle guard cancel the removal itself.
  assert.match(sched, /payload: \{ sourceType: "auto_kokuchi_start_check", sourceId: eventId \},/);
  assert.equal(sched.includes("kokuchiEventId"), false);
  // Both the failure branch and the auto-split-failure branch schedule it.
  const start = source.indexOf("executeAutoKokuchiStartCheck");
  const body = source.slice(start, source.indexOf("runAutoKokuchiReservationCheck", start));
  const scheduleCalls = body.match(/await scheduleStartCheckRoleRemoval\(\{ guild, settings, roleId: participantRoleId, memberIds: startCheckGrantedMemberIds, eventId \}\)/g) ?? [];
  assert.equal(scheduleCalls.length, 3);
});

test("bot.js配線: kokuchi featureにgrant記録・遅延解除の依存が渡される", async () => {
  const source = await readFile(new URL("../src/bot.js", import.meta.url), "utf8");
  const start = source.indexOf("const kokuchiFeature = createKokuchiFeature({");
  assert.ok(start >= 0, "kokuchiFeature wiring must exist");
  const wiring = source.slice(start, source.indexOf("});", start));
  for (const dep of ["VoiceParticipantRoleGrant", "DEFAULT_ROLE_REMOVE_WAIT_MINUTES", "callWaitRoleRemovalTimers", "schedulePersistentRoleRemoval"]) {
    assert.match(wiring, new RegExp(`^  ${dep},`, "m"), `missing dependency ${dep}`);
  }
});

test("終了通知はセッションの operationChannelId を参照する（差し替えが終了通知まで届く）", async () => {
  const source = await readFile(new URL("../src/features/voice-split.js", import.meta.url), "utf8");
  assert.match(source, /guild\.channels\.fetch\(channelId \?\? session\.operationChannelId\)/);
  assert.match(source, /operationChannelId: operationChannel\.id,/);
});

test("auto kokuchi settings keys are accepted by the versioned configuration writer", async () => {
  const { pickConfigurationPatch } = await import("../src/settings-configuration.js");
  const patch = pickConfigurationPatch({
    autoKokuchiEnabled: true,
    autoKokuchiDays: "火,土",
    autoKokuchiAnnounceTime: "19:00",
    autoKokuchiAdminRoleId: "111",
    autoKokuchiAdminChannelId: "222",
    autoKokuchiSuccessMessage: "開始",
    autoKokuchiFailureMessage: "不成立",
    autoKokuchiResultChannelId: "333",
  });
  assert.equal(patch.autoKokuchiEnabled, true);
  assert.equal(patch.autoKokuchiResultChannelId, "333");
});
