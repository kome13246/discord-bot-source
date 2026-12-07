import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createSplitReviewFeature } from "../src/features/split-review.js";

const reviewSource = () => readFile(new URL("../src/features/split-review.js", import.meta.url), "utf8");
const voiceSplitSource = () => readFile(new URL("../src/features/voice-split.js", import.meta.url), "utf8");
const botSource = () => readFile(new URL("../src/bot.js", import.meta.url), "utf8");

function createFeature() {
  return createSplitReviewFeature({
    client: {},
    getGuildSettings: async () => ({}),
    sendOperationalLog: async () => {},
  });
}

test("v2フォームは正確に2つの質問と送信ボタン2つで構成される", () => {
  const rows = createFeature().splitReviewRows("session-1", {});
  assert.equal(rows.length, 3);
  const [talkRow, practiceRow, submitRow] = rows.map((row) => row.toJSON());

  const talkSelect = talkRow.components[0];
  assert.equal(talkSelect.custom_id, "split_review_select:session-1:talk");
  assert.equal(talkSelect.placeholder, "喋ってみてどうだった？");
  assert.deepEqual(talkSelect.options.map((option) => option.label), ["うまくしゃべれた", "まあまあしゃべれた", "あとすこし..."]);

  const practiceSelect = practiceRow.components[0];
  assert.equal(practiceSelect.custom_id, "split_review_select:session-1:practice");
  assert.equal(practiceSelect.placeholder, "会話の練習になった？");
  assert.deepEqual(practiceSelect.options.map((option) => option.label), ["なった気がする", "ある程度はなったと思う", "あんまりだった..."]);

  const buttons = submitRow.components;
  assert.deepEqual(buttons.map((button) => button.label), ["コメント付きで送信", "コメントなしで送信"]);
  assert.deepEqual(buttons.map((button) => button.custom_id), [
    "split_review_submit:session-1:comment",
    "split_review_submit:session-1:plain",
  ]);
});

test("v2フォームは時間の質問を含まず、下書きの選択をデフォルト表示する", () => {
  const rows = createFeature().splitReviewRows("session-2", { talkAmount: "good", practiceEffect: "not_much" });
  const json = rows.map((row) => row.toJSON());
  const allText = JSON.stringify(json);
  assert.doesNotMatch(allText, /時間はどう感じた？/);
  assert.doesNotMatch(allText, /duration/);
  const talkOptions = json[0].components[0].options;
  assert.equal(talkOptions.find((option) => option.value === "good").default, true);
  const practiceOptions = json[1].components[0].options;
  assert.equal(practiceOptions.find((option) => option.value === "not_much").default, true);
});

test("感想の転送文にはグループメンバーが含まれない", async () => {
  const source = await reviewSource();
  const start = source.indexOf("async function deliverSplitReview");
  const end = source.indexOf("async function restoreFailedSplitReviewDeliveries", start);
  assert.ok(start >= 0 && end > start);
  const delivery = source.slice(start, end);
  assert.doesNotMatch(delivery, /さんのグループメンバー/);
  assert.doesNotMatch(delivery, /claimed\.groupMemberIds/);
  assert.match(delivery, /さんの感想（/);
  assert.match(delivery, /TALK_AMOUNT_LABELS_V2\[claimed\.talkAmount\]/);
  assert.match(delivery, /PRACTICE_EFFECT_LABELS_V2\[claimed\.practiceEffect\]/);
});

test("振り分け結果は管理者チャンネルへ送られ、失敗しても振り分けを止めない", async () => {
  const source = await voiceSplitSource();
  const start = source.indexOf("async function sendGroupingResultToAdminChannel");
  const end = source.indexOf("async function sendSplitFinishNotice", start);
  assert.ok(start >= 0 && end > start);
  const helper = source.slice(start, end);
  assert.match(helper, /settings\?\.autoKokuchiAdminChannelId \?\? settings\?\.logChannelId \?\? null/);
  assert.match(helper, /allowedMentions: \{ parse: \[\] \}/);
  assert.match(helper, /try \{/);
  assert.match(helper, /logRecoverableError/);
  // グループ決定後（履歴ログの直後）に全文を送る
  const callAt = source.indexOf("await sendGroupingResultToAdminChannel({");
  assert.ok(callAt > source.indexOf("await sendSplitGroupingLog({"));
  const callBlock = source.slice(callAt, callAt + 300);
  assert.match(callBlock, /content: formatResult\(sourceChannel, targetMembers\.length, groups\)/);
});

test("終了通知には最初から感想フォーム（プルダウン＋送信ボタン）が付く", async () => {
  const source = await voiceSplitSource();
  assert.match(source, /components: canReview \? splitReviewRows\(session\.sessionId\) : \[\]/);
  assert.doesNotMatch(source, /SPLIT_REVIEW_OPEN/);
  assert.match(source, /下のメニューから今回の感想をお聞かせください/);
  const bot = await botSource();
  assert.match(bot, /splitReviewRows: splitReviewFeature\.splitReviewRows/);
});

test("公開メッセージ上の選択は公開メッセージを編集せず本人にだけ返す", async () => {
  const source = await reviewSource();
  const start = source.indexOf("async function handleSplitReviewSelect");
  const end = source.indexOf("async function handleSplitReviewModal", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.match(handler, /finishNoticeMessageId/);
  assert.match(handler, /onPublicFormMessage/);
  assert.match(handler, /interaction\.reply\(\{\s*content: REVIEW_FORM_INTRO/);
});

test("未回答での送信は2項目必須として本人向けに弾かれる", async () => {
  const source = await reviewSource();
  assert.match(source, /function isReviewDraftComplete\(draft\) \{\s*return Boolean\(draft\?\.talkAmount && draft\?\.practiceEffect\);/);
  assert.doesNotMatch(source, /3つの項目をすべて選択してください/);
  const buttonHandler = source.slice(source.indexOf("async function handleSplitReviewButton"), source.indexOf("async function handleSplitReviewSelect"));
  assert.match(buttonHandler, /isReviewDraftComplete\(draft\)/);
  assert.match(buttonHandler, /2つの項目をすべて選択してください/);
  const modalHandler = source.slice(source.indexOf("async function handleSplitReviewModal"), source.indexOf("async function deliverSplitReview"));
  assert.match(modalHandler, /isReviewDraftComplete\(draft\)/);
});

test("v2の回答は questionnaireVersion 2 で保存される", async () => {
  const source = await reviewSource();
  assert.match(source, /const CURRENT_QUESTIONNAIRE_VERSION = 2;/);
  const submit = source.slice(source.indexOf("async function submitSplitReview"), source.indexOf("function jstReviewDate"));
  assert.match(submit, /questionnaireVersion: CURRENT_QUESTIONNAIRE_VERSION/);
  assert.doesNotMatch(submit, /durationFeeling: draft\.durationFeeling/);
});

test("集計はバージョン2の2問のみを対象にし、バージョン1で壊れない", async () => {
  const source = await reviewSource();
  const aggregation = source.slice(source.indexOf("async function handleShowReview"), source.indexOf("function splitReviewRows"));
  assert.match(aggregation, /questionnaireVersion: CURRENT_QUESTIONNAIRE_VERSION/);
  assert.match(aggregation, /title: "喋ってみてどうだった？"/);
  assert.match(aggregation, /title: "会話の練習になった？"/);
  assert.doesNotMatch(aggregation, /durationFeeling/);
  assert.match(aggregation, /const renderedQuestions = \["1", "2"\]/);
});
