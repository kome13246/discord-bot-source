import assert from "node:assert/strict";
import test from "node:test";
import { createVoiceSplitFeature} from "../src/features/voice-split.js";

// /setting show (formatSettings) の欄の表示テスト。
// ファクトリ構築に必要な最小の依存だけを渡す（voice-monitor-settings.test.js と同じ流儀）。
const feature = createVoiceSplitFeature({
DEFAULT_NOTICE_WAIT_MINUTES: 25,
DEFAULT_ROLE_REMOVE_WAIT_MINUTES: 150,
DEFAULT_TRANSFER_WAIT_SECONDS: 30,
DEFAULT_WAITING_VC_NAME: "途中参加部屋",
getCallWaitIntervalMinutes: () => 30,
getCallWaitNoticeChannelId: () => null,
getCallWaitPromptChannelId: () => null,
getKokuchiAnnouncementChannelId: () => null,
getOteboQuickConfirmSeconds: () => 30,
normalizeKokuchiEventTime: (value) => value,
});

function autoKokuchiSectionLines(settings) {
const output = feature.formatSettings(settings);
const start = output.indexOf("");
assert.notEqual(start, -1, "欄があること");
return output.slice(start).split("\n");
}

test("/setting show の定期イベント自動化欄に設定値がすべて表示される", () => {
const lines = autoKokuchiSectionLines({
autoKokuchiEnabled: true,
autoKokuchiDays: ["火", "土"],
autoKokuchiAnnounceTime: "19:00",
autoKokuchiAdminRoleId: "111111111111111111",
autoKokuchiAdminChannelId: "222222222222222222",
autoKokuchiResultChannelId: "333333333333333333",
reviewSendChannelId: "444444444444444444",
logChannelId: "555555555555555555",
autoKokuchiSuccessMessage: "本日21時から開催します",
autoKokuchiFailureMessage: "人数不足のため中止します",
});
assert.ok(lines.includes("有効: 有効"));
assert.ok(lines.includes("実施曜日: 火,土"));
assert.ok(lines.includes("告知時刻: 19:00"));
assert.ok(lines.includes("管理者ロール: <@&111111111111111111>"));
assert.ok(lines.includes("管理者予告の送信先: <#222222222222222222>"));
assert.ok(lines.includes("自動実行の結果送信先: <#333333333333333333>"));
assert.ok(lines.includes("感想送信先: <#444444444444444444>"));
assert.ok(lines.includes("招集成功メッセージ: 本日21時から開催します"));
assert.ok(lines.includes("不成立メッセージ: 人数不足のため中止します"));
});

test("/setting show の定期イベント自動化欄は未設定をフォールバック表示する（運用ログ設定あり）", () => {
const lines = autoKokuchiSectionLines({ logChannelId: "555555555555555555"});
assert.ok(lines.includes("有効: 無効"));
assert.ok(lines.includes("実施曜日: 未設定"));
assert.ok(lines.includes("告知時刻: 未設定"));
assert.ok(lines.includes("管理者ロール: 未設定"));
// 管理者予告は admin_channel 未設定でも運用ログチャンネルへ送られる仕様。
assert.ok(lines.includes("管理者予告の送信先: 未設定（運用ログチャンネルへ送信）"));
assert.ok(lines.includes("自動実行の結果送信先: 未設定（集合VCに紐づくチャンネル）"));
assert.ok(lines.includes("感想送信先: 未設定"));
assert.ok(lines.includes("招集成功メッセージ: 未設定"));
assert.ok(lines.includes("不成立メッセージ: 未設定"));
});

test("/setting show の管理者予告の送信先は運用ログも未設定なら単に「未設定」になる", () => {
const lines = autoKokuchiSectionLines({});
assert.ok(lines.includes("管理者予告の送信先: 未設定"));
});

test("/setting show のメッセージ欄は先頭50文字に要約され、改行は空白に畳まれる", () => {
const lines = autoKokuchiSectionLines({
autoKokuchiSuccessMessage: "あ".repeat(60),
autoKokuchiFailureMessage: "前半\n後半",
});
assert.ok(lines.includes(`招集成功メッセージ: ${"あ".repeat(50)}…`));
assert.ok(lines.includes("不成立メッセージ: 前半 後半"));
});

test("/setting show のメッセージ欄は50文字ちょうどなら省略記号が付かない", () => {
const lines = autoKokuchiSectionLines({
autoKokuchiSuccessMessage: "あ".repeat(50),
});
assert.ok(lines.includes(`招集成功メッセージ: ${"あ".repeat(50)}`));
});
