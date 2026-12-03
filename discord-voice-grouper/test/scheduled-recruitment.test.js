import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeGuildSettings } from "../src/settings-store.js";
import {
  formatOteboFailureDm,
  formatOteboRecruitmentMessage,
  formatOteboStartLabel,
} from "../src/otebo-utils.js";
import { validateSetupDraft } from "../src/setup-schema.js";
import { settingCommand } from "../src/commands.js";

test("enabled migration: legacy-only guilds inherit the old value for both switches", () => {
  const enabled = normalizeGuildSettings({ guildId: "g", callWaitEnabled: true });
  assert.equal(enabled.callWaitScheduledEnabled, true);
  assert.equal(enabled.callWaitButtonEnabled, true);

  const disabled = normalizeGuildSettings({ guildId: "g", callWaitEnabled: false });
  assert.equal(disabled.callWaitScheduledEnabled, false);
  assert.equal(disabled.callWaitButtonEnabled, false);
});

test("enabled migration: explicit split values win over the legacy flag", () => {
  const split = normalizeGuildSettings({
    guildId: "g",
    callWaitEnabled: true,
    callWaitScheduledEnabled: false,
    callWaitButtonEnabled: true,
  });
  assert.equal(split.callWaitScheduledEnabled, false);
  assert.equal(split.callWaitButtonEnabled, true);

  const partial = normalizeGuildSettings({
    guildId: "g",
    callWaitEnabled: true,
    callWaitButtonEnabled: false,
  });
  assert.equal(partial.callWaitScheduledEnabled, true);
  assert.equal(partial.callWaitButtonEnabled, false);
});

test("scheduled recruitment message shows the participant count and tomorrow label", () => {
  const message = formatOteboRecruitmentMessage({
    startAt: "2026-08-02T15:30:00.000Z", // JST 2026-08-03 00:30
    duration: "60",
    mentionRoleId: "role-id",
    mentionEnabled: true,
    note: "",
    memberIds: ["owner", "second"],
    now: new Date("2026-08-02T10:00:00.000Z"), // JST 2026-08-02 19:00
  });
  assert.equal(
    message,
    "【雑談募集】 <@&role-id>\n明日 00:30から1時間の雑談の募集です\n明日 00:30時点で2人以上の参加予定者がいたら集合メンションします。\n現在の参加予定者数：2人\n\nボタンを押してからのキャンセルも可能ですのでお気軽に押してみてください！",
  );
  assert.equal(
    formatOteboStartLabel("2026-08-02T03:00:00.000Z", new Date("2026-08-02T00:00:00.000Z")),
    "12:00",
  );
});

test("failure DM uses the finalized wording with guild name and start label", () => {
  const dm = formatOteboFailureDm({
    guildName: "会話練習会",
    startAt: "2026-08-02T15:30:00.000Z",
    now: new Date("2026-08-02T10:00:00.000Z"),
  });
  assert.equal(
    dm,
    "会話練習会からのお知らせです。\n明日 00:30からの雑談募集は、参加予定者が集まらなかったため終了しました。\n今回は残念でしたが、また募集してみてくださいね。\nご参加もお待ちしています。\n\n※このDMはBotからの自動送信です。返信はできません。",
  );
});

test("/setting callwait exposes the split switches and drops removed options", () => {
  const json = settingCommand.toJSON();
  const callwait = json.options.find((option) => option.name === "callwait");
  const names = callwait.options.map((option) => option.name);
  assert.ok(names.includes("call_wait_scheduled_enabled"));
  assert.ok(names.includes("call_wait_button_enabled"));
  assert.equal(names.includes("call_wait_enabled"), false);
  assert.equal(names.includes("otebo_quick_confirm_seconds"), false);
  assert.equal(names.includes("otebo_preview_channel"), false);
});

test("setup wizard requires callwait resources per enabled side", () => {
  // Both disabled: nothing else is required.
  assert.equal(validateSetupDraft("callwait", {
    callWaitScheduledEnabled: false,
    callWaitButtonEnabled: false,
  }, {}).ok, true);
  // Scheduled only: the prompt channel is required, bosyu role is not.
  assert.equal(validateSetupDraft("callwait", {
    callWaitScheduledEnabled: true,
    callWaitButtonEnabled: false,
  }, {}).ok, false);
  assert.equal(validateSetupDraft("callwait", {
    callWaitScheduledEnabled: true,
    callWaitButtonEnabled: false,
    callWaitPromptChannelId: "prompt",
  }, {}).ok, true);
  // Button only: notice channel, call_wait_role and bosyu role are required,
  // the prompt channel is not.
  assert.equal(validateSetupDraft("callwait", {
    callWaitScheduledEnabled: false,
    callWaitButtonEnabled: true,
    callWaitNoticeChannelId: "notice",
    callWaitRoleId: "role",
  }, {}).ok, false);
  assert.equal(validateSetupDraft("callwait", {
    callWaitScheduledEnabled: false,
    callWaitButtonEnabled: true,
    callWaitNoticeChannelId: "notice",
    callWaitRoleId: "role",
    bosyuMentionRoleId: "mention-role",
  }, {}).ok, true);
});

test("recruitment source creates scheduled button recruitments with repost and failure DM wiring", async () => {
  const source = await readFile(new URL("../src/features/recruitment.js", import.meta.url), "utf8");
  assert.match(source, /sourceType: "button",\n        type: OTEBO_TYPE_SCHEDULED,/);
  assert.match(source, /repostedAt: null,/);
  assert.match(source, /repostAt: targetAt\.getTime\(\) - Date\.now\(\) > OTEBO_SCHEDULED_NOTICE_LEAD_MS/);
  assert.match(source, /async function sendOteboFailureDms/);
  assert.match(source, /formatOteboFailureDm\(\{\n      guildName: guild\.name,/);
  // The creation form no longer offers a type or mention selector.
  assert.equal(source.includes("OTEBO_DRAFT_SELECT_CUSTOM_ID}:mention"), false);
  assert.equal(source.includes("OTEBO_DRAFT_SELECT_CUSTOM_ID}:type"), false);
  // Scheduled joins confirm immediately: no confirmation countdown is armed
  // for the scheduled path.
  const joinStart = source.indexOf("async function handleOteboJoinButton");
  const joinEnd = source.indexOf("async function handleOteboImmediateJoin", joinStart);
  const join = source.slice(joinStart, joinEnd);
  assert.match(join, /recruitment\.type !== OTEBO_TYPE_SCHEDULED \|\| recruitment\.sourceType !== "button"/);
  assert.equal(join.includes("pendingConfirmations"), false);
});
