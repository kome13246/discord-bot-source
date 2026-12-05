import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAutoKokuchiAdminNotice,
  buildAutoKokuchiChannelPatch,
  buildAutoKokuchiFailureMessage,
  classifyAutoKokuchiStart,
  formatAutoKokuchiMessage,
  getNextAutoKokuchiAnnouncementAt,
  isWithinAutoKokuchiWindow,
  normalizeAutoKokuchiTime,
  parseAutoKokuchiDays,
} from "../src/auto-kokuchi-utils.js";
import { getGroupSizes } from "../src/grouping.js";
import { normalizeGuildSettings } from "../src/settings-store.js";
import { settingCommand } from "../src/commands.js";
import { readBotImplementationSource } from "./source-under-test.js";

// 2026-12-01 is a Tuesday. JST = UTC+9.

test("実施曜日のパース: カンマ区切り・曜日表記・重複と並び順を正規化する", () => {
  assert.deepEqual(parseAutoKokuchiDays("火,土").days, ["火", "土"]);
  assert.deepEqual(parseAutoKokuchiDays("土曜日・火曜日").days, ["火", "土"]);
  assert.deepEqual(parseAutoKokuchiDays("火,火, 土").days, ["火", "土"]);
  assert.deepEqual(parseAutoKokuchiDays("月水金").days, ["月", "水", "金"]);
  assert.equal(parseAutoKokuchiDays("").error !== null, true);
  assert.equal(parseAutoKokuchiDays("火,X").error !== null, true);
});

test("告知時刻の正規化: HH:mm のみ受け付ける", () => {
  assert.equal(normalizeAutoKokuchiTime("19:00"), "19:00");
  assert.equal(normalizeAutoKokuchiTime(" 9:05 "), null);
  assert.equal(normalizeAutoKokuchiTime("09:05"), "09:05");
  assert.equal(normalizeAutoKokuchiTime("24:00"), null);
  assert.equal(normalizeAutoKokuchiTime("19:60"), null);
  assert.equal(normalizeAutoKokuchiTime(19), null);
});

test("次回告知日時: 当日の告知前なら当日、過ぎたら次の実施曜日になる (JST)", () => {
  const days = ["火", "土"];
  // Tue 2026-12-01 10:00 JST, announce 19:00 -> same day 19:00 JST.
  assert.equal(
    getNextAutoKokuchiAnnouncementAt({ days, announceTime: "19:00", now: new Date("2026-12-01T01:00:00.000Z") }).toISOString(),
    "2026-12-01T10:00:00.000Z",
  );
  // Tue 20:00 JST -> next is Sat 2026-12-05 19:00 JST.
  assert.equal(
    getNextAutoKokuchiAnnouncementAt({ days, announceTime: "19:00", now: new Date("2026-12-01T11:00:00.000Z") }).toISOString(),
    "2026-12-05T10:00:00.000Z",
  );
  // Exactly at the announcement time counts as already passed.
  assert.equal(
    getNextAutoKokuchiAnnouncementAt({ days: ["火"], announceTime: "19:00", now: new Date("2026-12-01T10:00:00.000Z") }).toISOString(),
    "2026-12-08T10:00:00.000Z",
  );
  // Sunday-only schedule from Tuesday rolls to the coming Sunday.
  assert.equal(
    getNextAutoKokuchiAnnouncementAt({ days: ["日"], announceTime: "19:00", now: new Date("2026-12-01T01:00:00.000Z") }).toISOString(),
    "2026-12-06T10:00:00.000Z",
  );
  // Minutes are preserved.
  assert.equal(
    getNextAutoKokuchiAnnouncementAt({ days, announceTime: "19:30", now: new Date("2026-12-01T01:00:00.000Z") }).toISOString(),
    "2026-12-01T10:30:00.000Z",
  );
  assert.equal(getNextAutoKokuchiAnnouncementAt({ days: [], announceTime: "19:00", now: new Date() }), null);
  assert.equal(getNextAutoKokuchiAnnouncementAt({ days, announceTime: "25:00", now: new Date() }), null);
});

test("自動予約の7日窓: 窓内・窓外・過去を判定する", () => {
  const now = new Date("2026-12-01T00:00:00.000Z");
  assert.equal(isWithinAutoKokuchiWindow(new Date("2026-12-07T00:00:00.000Z"), now), true);
  assert.equal(isWithinAutoKokuchiWindow(new Date("2026-12-09T00:00:00.000Z"), now), false);
  assert.equal(isWithinAutoKokuchiWindow(new Date("2026-11-30T00:00:00.000Z"), now), false);
});

test("置換子 {date} {weekday} {event_time} {count} がJSTで展開される", () => {
  const eventAt = new Date("2026-12-01T12:00:00.000Z"); // Tue 21:00 JST
  assert.equal(
    formatAutoKokuchiMessage("{date}（{weekday}）{event_time} 開始、{count}人集まりました", { eventAt, count: 5 }),
    "12月1日（火）21:00 開始、5人集まりました",
  );
});

test("人数分岐: 2人以上が成功、1人以下が不成立", () => {
  assert.equal(classifyAutoKokuchiStart(0), "failure");
  assert.equal(classifyAutoKokuchiStart(1), "failure");
  assert.equal(classifyAutoKokuchiStart(2), "success");
  assert.equal(classifyAutoKokuchiStart(6), "success");
});

test("不成立メッセージ: 残った1人へだけメンションを自動付加する", () => {
  const eventAt = new Date("2026-12-01T12:00:00.000Z");
  const one = buildAutoKokuchiFailureMessage("不成立です（{count}人）", { eventAt, members: [{ id: "111" }] });
  assert.equal(one, "<@111> 不成立です（1人）");
  const zero = buildAutoKokuchiFailureMessage("不成立です（{count}人）", { eventAt, members: [] });
  assert.equal(zero, "不成立です（0人）");
});

test("不成立メッセージ: 参加者ロール指定時は個人メンションではなくロールメンションを付加する", () => {
  const eventAt = new Date("2026-12-01T12:00:00.000Z");
  const one = buildAutoKokuchiFailureMessage("不成立です（{count}人）", { eventAt, members: [{ id: "111" }], mentionRoleId: "999" });
  assert.equal(one, "<@&999> 不成立です（1人）");
  const zero = buildAutoKokuchiFailureMessage("不成立です（{count}人）", { eventAt, members: [], mentionRoleId: "999" });
  assert.equal(zero, "<@&999> 不成立です（0人）");
});

test("管理者予告の固定文面に開催日時が入る", () => {
  const notice = buildAutoKokuchiAdminNotice({ eventAt: new Date("2026-12-01T12:00:00.000Z") });
  assert.match(notice, /定期イベントの告知を行います/);
  assert.match(notice, /開催: 12月1日（火）21:00/);
  assert.match(notice, /キャンセルは下のボタンから行えます/);
});

test("組み分け: 2人は1グループ、5人は3+2、6人は3+3", () => {
  assert.deepEqual(getGroupSizes(2), [2]);
  assert.deepEqual(getGroupSizes(5), [3, 2]);
  assert.deepEqual(getGroupSizes(6), [3, 3]);
});

test("GuildSettings正規化: autoKokuchi* フィールドが正規化される", () => {
  const normalized = normalizeGuildSettings({
    autoKokuchiEnabled: true,
    autoKokuchiDays: "土,火",
    autoKokuchiAnnounceTime: "19:00",
    autoKokuchiAdminRoleId: "123456789012345678",
    autoKokuchiAdminChannelId: "not-a-channel",
    autoKokuchiSuccessMessage: "ok",
    autoKokuchiFailureMessage: "ng",
  });
  assert.equal(normalized.autoKokuchiEnabled, true);
  assert.deepEqual(normalized.autoKokuchiDays, ["火", "土"]);
  assert.equal(normalized.autoKokuchiAnnounceTime, "19:00");
  assert.equal(normalized.autoKokuchiAdminRoleId, "123456789012345678");
  assert.equal(normalized.autoKokuchiAdminChannelId, null);
  const empty = normalizeGuildSettings({});
  assert.equal(empty.autoKokuchiEnabled, false);
  assert.deepEqual(empty.autoKokuchiDays, []);
  assert.equal(empty.autoKokuchiAnnounceTime, null);
});

test("/setting auto_kokuchi サブコマンドが登録されている", () => {
  const json = settingCommand.toJSON();
  const sub = json.options.find((option) => option.name === "auto_kokuchi");
  assert.ok(sub, "auto_kokuchi subcommand must exist");
  const optionNames = sub.options.map((option) => option.name);
  for (const expected of ["enabled", "days", "announce_time", "admin_role", "admin_channel", "success_message", "failure_message"]) {
    assert.ok(optionNames.includes(expected), `missing option ${expected}`);
  }
});

test("送信先同期パッチ: 予約作成後に変わった告知先・概要先だけを差分として返す", () => {
  const reservation = { targetChannelId: "100", overviewChannelId: "200" };
  // 両方変わった場合は両方を更新する。
  assert.deepEqual(
    buildAutoKokuchiChannelPatch({ announcementChannelId: "101", overviewChannelId: "201", reservation }),
    { targetChannelId: "101", overviewChannelId: "201" },
  );
  // 告知先だけ変わった場合は告知先だけを更新する。
  assert.deepEqual(
    buildAutoKokuchiChannelPatch({ announcementChannelId: "101", overviewChannelId: "200", reservation }),
    { targetChannelId: "101" },
  );
  // 概要先だけ変わった場合は概要先だけを更新する。
  assert.deepEqual(
    buildAutoKokuchiChannelPatch({ announcementChannelId: "100", overviewChannelId: "201", reservation }),
    { overviewChannelId: "201" },
  );
  // 変更がなければパッチなし。
  assert.equal(
    buildAutoKokuchiChannelPatch({ announcementChannelId: "100", overviewChannelId: "200", reservation }),
    null,
  );
  // 新しい送信先が不明（null）なら、予約の旧送信先を推測で上書きしない。
  assert.equal(
    buildAutoKokuchiChannelPatch({ announcementChannelId: null, overviewChannelId: null, reservation }),
    null,
  );
  assert.deepEqual(
    buildAutoKokuchiChannelPatch({ announcementChannelId: null, overviewChannelId: "201", reservation }),
    { overviewChannelId: "201" },
  );
  // 予約がなければパッチなし。
  assert.equal(
    buildAutoKokuchiChannelPatch({ announcementChannelId: "101", overviewChannelId: "201", reservation: null }),
    null,
  );
});

test("送信先同期の配線: syncが送信先変更を未送信の自動予約へ反映し、/setting kokuchiの変更でも呼ばれる", async () => {
  const source = await readBotImplementationSource();
  const syncSource = source.slice(source.indexOf("async function syncAutoKokuchiReservation"), source.indexOf("async function sendAutoKokuchiAdminNotice"));
  assert.match(syncSource, /buildAutoKokuchiChannelPatch/);
  assert.match(syncSource, /getKokuchiAnnouncementChannelId\(nextSettings\)/);
  assert.match(syncSource, /status: "pending"/);
  // /setting kokuchi は開催時刻の変更だけでなく、告知先・概要先の変更でも同期を呼ぶ。
  const kokuchiSettingSource = source.slice(source.indexOf("async function handleKokuchiSetting"), source.indexOf("async function handleAutoKokuchiSetting"));
  assert.match(kokuchiSettingSource, /syncAutoKokuchiReservation\(interaction\.guild, current, settings\)/);
  assert.match(kokuchiSettingSource, /\|\| channel \|\| overviewChannel/);
});

test("自動化の配線: 復旧タスク・開始チェック・強制切断なしがソースに存在する", async () => {
  const source = await readBotImplementationSource();
  assert.match(source, /auto-kokuchi-reservations/);
  assert.match(source, /AUTO_KOKUCHI_START_CHECK_TYPE/);
  assert.match(source, /scheduleAutoKokuchiStartCheck/);
  assert.match(source, /syncAutoKokuchiReservation/);
  // Spec §5.5: members must never be force-disconnected by the automation.
  const kokuchiSource = source.slice(source.indexOf("executeAutoKokuchiStartCheck"), source.indexOf("runAutoKokuchiReservationCheck"));
  assert.equal(kokuchiSource.includes("voice.disconnect"), false);
  assert.equal(kokuchiSource.includes(".disconnect("), false);
});
