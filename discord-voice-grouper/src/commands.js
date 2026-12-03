import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";

export const setupProfileCommand = new SlashCommandBuilder()
  .setName("setup-profile").setDescription("プロフィール登録ボタンを設置します")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export const splitVoiceCommand = new SlashCommandBuilder()
  .setName("splitvc")
  .setDescription("ボイスチャンネル内のメンバーを3人ずつに分けます")
  .addChannelOption((option) =>
    option
      .setName("channel")
      .setDescription("対象のボイスチャンネル。省略時は自分が入っているチャンネル")
      .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
      .setRequired(false),
  )
  .addBooleanOption((option) =>
    option
      .setName("include_bots")
      .setDescription("Botも対象に含めるか")
      .setRequired(false),
  )
  .addBooleanOption((option) =>
    option
      .setName("private")
      .setDescription("結果を自分だけに表示するか")
      .setRequired(false),
  );

export const settingCommand = new SlashCommandBuilder()
  .setName("setting")
  .setDescription("Botの設定を機能ごとに保存します")
  .addSubcommand((subcommand) =>
    subcommand
      .setName("splitvc")
      .setDescription("/splitvc とVC作成方式の設定を保存します")
      .addStringOption((option) => option
        .setName("mode")
        .setDescription("VC作成方式（直接作成またはPB互換）")
        .addChoices(
          { name: "Botが直接作成", value: "direct" },
          { name: "PB互換モード", value: "partybeast" },
        )
        .setRequired(false))
      .addRoleOption((option) =>
        option
          .setName("participant_role")
          .setDescription("参加者に付与するロール")
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("parent_channel")
          .setDescription("PBの親ボイスチャンネル")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("child_category")
          .setDescription("PBが子VCを作るカテゴリ")
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("waiting_vc_category")
          .setDescription("途中参加用の待機VCを作成するカテゴリ")
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(false),
      )
      .addStringOption((option) =>
        option
          .setName("waiting_vc_name")
          .setDescription("自動作成する待機VCの名前")
          .setMaxLength(100)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("split_feedback_channel")
          .setDescription("終了後の意見・苦情案内に表示するチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addStringOption((option) =>
        option
          .setName("finish_message")
          .setDescription("終了通知で送信する内容")
          .setMaxLength(1000)
          .setRequired(false),
      )
      .addIntegerOption((option) =>
        option
          .setName("transfer_wait_seconds")
          .setDescription("転送開始までの待機秒数。省略時は30秒")
          .setMinValue(0)
          .setRequired(false),
      )
      .addIntegerOption((option) =>
        option
          .setName("notice_wait_minutes")
          .setDescription("終了通知までの待機分数。省略時は25分")
          .setMinValue(0)
          .setRequired(false),
      )
      .addIntegerOption((option) =>
        option
          .setName("role_remove_wait_minutes")
          .setDescription("終了通知後のロール解除待機分数。省略時は150分")
          .setMinValue(0)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("zatudan")
      .setDescription("VC集合フォーム設定を保存します")
      .addRoleOption((option) =>
        option
          .setName("voice_participant_role")
          .setDescription("VC参加者に付与するロール")
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName("voice_reminder_enabled")
          .setDescription("VCリマインダーを有効または無効にする")
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_parent_channel")
          .setDescription("VCリマインダー対象のPB親VC")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_parent_channel_2")
          .setDescription("VCリマインダー対象のPB親VC 2")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_parent_channel_3")
          .setDescription("VCリマインダー対象のPB親VC 3")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_parent_channel_4")
          .setDescription("VCリマインダー対象のPB親VC 4")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_parent_channel_5")
          .setDescription("VCリマインダー対象のPB親VC 5")
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("voice_reminder_child_category")
          .setDescription("VCリマインダー対象のPB子VCカテゴリ")
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("rtc")
      .setDescription("リアルタイムチャット機能のカテゴリ・親VC・受付CH・利用中ロールを設定します")
      .addChannelOption((option) => option
        .setName("category")
        .setDescription("リアルタイムチャット用のVCカテゴリ")
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("parent_channel")
        .setDescription("チャットルーム作成用の親VC")
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("reception_channel")
        .setDescription("VC移動受付パネルを設置するテキストCH")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false))
      .addRoleOption((option) => option
        .setName("active_role")
        .setDescription("リアルタイムチャット利用中に付与するロール")
        .setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("kokuchi")
      .setDescription("会話練習会告知の送信先設定を保存します")
      .addChannelOption((option) =>
        option
          .setName("announcement_channel")
          .setDescription("/kokuchi告知・/splitvc後のスタート案内送信先")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addChannelOption((option) => option.setName("overview_channel").setDescription("告知で案内する概要チャンネル").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
      .addStringOption((option) => option.setName("event_time").setDescription("開催予定時刻（JST、HH:mm）").setRequired(false))
      .addChannelOption((option) => option.setName("gathering_voice_channel").setDescription("開催時に使用する集合VC").addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice).setRequired(false))
      .addRoleOption((option) => option.setName("mention_role").setDescription("告知時に追加するメンションロール").setRequired(false))
      .addRoleOption((option) => option.setName("remove_mention_role").setDescription("告知メンションから外すロール").setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("auto_kokuchi")
      .setDescription("定期イベントの /kokuchi から /splitvc までの自動化設定を保存します")
      .addBooleanOption((option) => option.setName("enabled").setDescription("自動化を有効にするか").setRequired(false))
      .addStringOption((option) => option.setName("days").setDescription("実施曜日（例: 火,土）").setMaxLength(30).setRequired(false))
      .addStringOption((option) => option.setName("announce_time").setDescription("告知時刻（JST、HH:mm）").setRequired(false))
      .addRoleOption((option) => option.setName("admin_role").setDescription("管理者ロール（予告のメンション先・キャンセル許可）").setRequired(false))
      .addChannelOption((option) => option.setName("admin_channel").setDescription("管理者予告の送信先。省略時は運用ログチャンネル").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
      .addChannelOption((option) => option.setName("result_channel").setDescription("自動実行時の振り分け結果・タイマー・終了通知の送信先（手動 /splitvc には影響しません）").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
      .addChannelOption((option) => option.setName("review_send_channel").setDescription("会話練習会の感想を運営へ送るチャンネル（/setting forms と同じ保存先）").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
      .addStringOption((option) => option.setName("success_message").setDescription("招集成功時に送るメッセージ（{date} {weekday} {event_time} {count} が使えます）").setMaxLength(2000).setRequired(false))
      .addStringOption((option) => option.setName("failure_message").setDescription("1人以下で不成立の時に送るメッセージ").setMaxLength(2000).setRequired(false))
      .addRoleOption((option) => option.setName("monday_role").setDescription("月曜日の告知・集合開始メッセージでメンションするロール（未指定の曜日はメンションなし）").setRequired(false))
      .addRoleOption((option) => option.setName("tuesday_role").setDescription("火曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("wednesday_role").setDescription("水曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("thursday_role").setDescription("木曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("friday_role").setDescription("金曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("saturday_role").setDescription("土曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("sunday_role").setDescription("日曜日の告知・集合開始メッセージでメンションするロール").setRequired(false))
      .addRoleOption((option) => option.setName("newcomer_role").setDescription("新規参加者に自動付与し、初回の自動告知でのみメンションするロール").setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("vc_dm")
      .setDescription("VC未参加・長期不参加者向けDM機能を設定します")
      .addBooleanOption((option) => option
        .setName("enabled")
        .setDescription("機能全体を有効または無効にします")
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("panel_channel")
        .setDescription("管理者専用の対象確認パネルを置くチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("target_category")
        .setDescription("3分参加判定の対象VCカテゴリ")
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(false))
      .addStringOption((option) => option
        .setName("target_channels")
        .setDescription("対象VCのIDをカンマ区切りで指定（カテゴリ指定時は任意）")
        .setMaxLength(1000)
        .setRequired(false))
      .addStringOption((option) => option
        .setName("excluded_channels")
        .setDescription("対象外VCのIDをカンマ区切りで指定")
        .setMaxLength(1000)
        .setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("logs")
      .setDescription("運用ログ設定を保存します")
      .addChannelOption((option) =>
        option
          .setName("log_channel")
          .setDescription("運用ログをまとめるテキストチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("forms")
      .setDescription("フォーム設定を保存します")
      .addChannelOption((option) =>
        option
          .setName("form_channel")
          .setDescription("フォームボタンを設置するテキストチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("form_send_channel")
          .setDescription("フォーム入力内容の転送先テキストチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("review_send_channel")
          .setDescription("会話練習会の感想を運営へ送るチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addRoleOption((option) =>
        option
          .setName("moderator_role")
          .setDescription("相談・苦情フォームでメンションするモデレーターロール")
          .setRequired(false),
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("callwait")
      .addRoleOption((option) =>
        option
          .setName("bosyu_mention_role")
          .setDescription("ボタン募集の@通話へのメンションに使うロール")
          .setRequired(false),
      )
      .setDescription("通話待機システム設定を保存します")
      .addBooleanOption((option) =>
        option
          .setName("call_wait_enabled")
          .setDescription("通話待機システムを有効または無効にする")
          .setRequired(false),
      )
      .addIntegerOption((option) =>
        option
          .setName("call_wait_interval_minutes")
          .setDescription("定時募集の間隔（JST 0:00基準）")
          .addChoices(
            { name: "30分", value: 30 },
            { name: "45分", value: 45 },
            { name: "60分", value: 60 },
          )
          .setRequired(false),
      )
      .addRoleOption((option) =>
        option
          .setName("call_wait_role")
          .setDescription("通話希望者に一時付与するロール")
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("call_wait_prompt_channel")
          .setDescription("定時募集メッセージを送るテキストチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("call_wait_notice_channel")
          .setDescription("常設パネル・匿名募集・成立通知・VC開始通知を送るテキストチャンネル")
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addChannelOption((option) =>
        option
          .setName("call_wait_voice_category")
          .setDescription("参加者確認に使うVCカテゴリ")
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(false),
      )
      .addIntegerOption((option) =>
        option
        .setName("otebo_quick_confirm_seconds")
          .setDescription("ボタン募集で参加希望のキャンセルを受け付ける秒数。省略時は30秒")
          .setMinValue(0)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName("show").setDescription("現在のBot設定を表示します"),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("status_board")
      .setDescription("Bot運用ステータスボードを設置・解除します")
      .addChannelOption((option) => option
        .setName("channel")
        .setDescription("ステータスボードを設置するテキストチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false))
      .addBooleanOption((option) => option
        .setName("remove")
        .setDescription("既存のステータスボードを解除します")
        .setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("vc_control")
      .setDescription("VCコントロールパネルを設定します")
      .addChannelOption((option) => option.setName("category").setDescription("対象カテゴリ").addChannelTypes(ChannelType.GuildCategory).setRequired(false))
      .addRoleOption((option) => option.setName("notify_role").setDescription("VCコントロール通知ロール").setRequired(false))
      .addBooleanOption((option) => option.setName("exit_schedule_keep_message").setDescription("退出予定の通知メッセージを残す").setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("fukyo")
      .setDescription("布教チャンネルの週替わりテーマを設定します")
      .addChannelOption((option) => option.setName("channel").setDescription("テーマの投稿先チャンネル").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
      .addBooleanOption((option) => option.setName("enabled").setDescription("毎週月曜日6:00（JST）の自動投稿を有効にします").setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("diary")
      .setDescription("みんなで交換日記を設定します")
      .addBooleanOption((option) => option
        .setName("enabled")
        .setDescription("交換日記機能を有効または無効にします")
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("diary_channel")
        .setDescription("指名・日記投稿・雑談に使用するチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false))
      .addChannelOption((option) => option
        .setName("reception_channel")
        .setDescription("参加・離脱ボタンを設置するチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false))
      .addRoleOption((option) => option
        .setName("participant_role")
        .setDescription("交換日記参加者に付与するロール")
        .setRequired(false))
      .addIntegerOption((option) => option
        .setName("max_daily")
        .setDescription("1日の最大指名人数（1〜10）")
        .setMinValue(1)
        .setMaxValue(10)
        .setRequired(false))
      .addIntegerOption((option) => option
        .setName("min_interval_days")
        .setDescription("最低再指名間隔（日、1〜30）")
        .setMinValue(1)
        .setMaxValue(30)
        .setRequired(false)),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("profile")
      .setDescription("自己紹介チャンネルを設定します")
      .addChannelOption((option) =>
        option
          .setName("introduction_channel")
          .setDescription("自己紹介を公開するテキストチャンネル")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(false),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("sengen")
      .setDescription("宣言ボタン・公開先・概要チャンネルを設定します")
      .addChannelOption((option) => option
        .setName("panel_channel")
        .setDescription("宣言ボタンの設置先チャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true))
      .addChannelOption((option) => option
        .setName("post_channel")
        .setDescription("宣言を公開するチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true))
      .addChannelOption((option) => option
        .setName("overview_channel")
        .setDescription("宣言機能の概要を案内するチャンネル")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true)),
  );

export const configCommand = new SlashCommandBuilder()
  .setName("config")
  .setDescription("管理者設定の履歴・現在値・差分を安全に表示します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addSubcommand((subcommand) => subcommand
    .setName("history")
    .setDescription("設定変更履歴を表示します")
    .addIntegerOption((option) => option
      .setName("limit")
      .setDescription("表示件数（1〜20）")
      .setMinValue(1)
      .setMaxValue(20)
      .setRequired(false)))
  .addSubcommand((subcommand) => subcommand
    .setName("show")
    .setDescription("現在または指定リビジョンの設定を表示します")
    .addIntegerOption((option) => option
      .setName("revision")
      .setDescription("リビジョン（省略時は現在）")
      .setMinValue(0)
      .setRequired(false)))
  .addSubcommand((subcommand) => subcommand
    .setName("diff")
    .setDescription("2つの設定リビジョンの差分を表示します")
    .addIntegerOption((option) => option
      .setName("from")
      .setDescription("比較元リビジョン")
      .setMinValue(0)
      .setRequired(true))
    .addIntegerOption((option) => option
      .setName("to")
      .setDescription("比較先リビジョン")
      .setMinValue(0)
      .setRequired(true)))
  .addSubcommand((subcommand) => subcommand
    .setName("rollback")
    .setDescription("指定した設定リビジョンを新しいリビジョンとして適用します")
    .addIntegerOption((option) => option
      .setName("revision")
      .setDescription("戻す対象リビジョン")
      .setMinValue(0)
      .setRequired(true))
    .addStringOption((option) => option
      .setName("reason")
      .setDescription("ロールバック理由（任意）")
      .setMaxLength(500)
      .setRequired(false)))
  .addSubcommand((subcommand) => subcommand
    .setName("apply_status")
    .setDescription("設定適用ジョブの状態を確認します")
    .addIntegerOption((option) => option
      .setName("revision")
      .setDescription("確認するリビジョン（省略時は最新）")
      .setMinValue(1)
      .setRequired(false)))
  .addSubcommand((subcommand) => subcommand
    .setName("apply_retry")
    .setDescription("失敗・再試行待ちの適用ジョブを再試行します")
    .addIntegerOption((option) => option
      .setName("revision")
      .setDescription("再試行するリビジョン")
      .setMinValue(1)
      .setRequired(true)))
  .addSubcommand((subcommand) => subcommand
    .setName("reconcile_status")
    .setDescription("30分間隔の読み取り専用照合結果を表示します"))
  .addSubcommand((subcommand) => subcommand
    .setName("repair_status")
    .setDescription("確認済み候補の自動修復ジョブ状態を表示します"))
  .addSubcommand((subcommand) => subcommand
    .setName("repair_retry")
    .setDescription("停止した修復ジョブを有限回だけ再検証します")
    .addStringOption((option) => option
      .setName("action")
      .setDescription("再検証する修復アクション")
      .setRequired(true)
      .addChoices(
        { name: "status board", value: "status_board.ensure" },
        { name: "profile panel", value: "profile_panel.ensure" },
        { name: "otebo panel", value: "otebo_panel.ensure" },
        { name: "voice control panels", value: "voice_control_panels.ensure" },
      )));


export const showReviewCommand = new SlashCommandBuilder()
  .setName("show")
  .setDescription("会話練習会の感想集計を表示します")
  .addSubcommand((subcommand) => subcommand
    .setName("review")
    .setDescription("感想を集計します")
    .addStringOption((option) => option.setName("question").setDescription("集計する質問").setRequired(true).addChoices(
      { name: "1：どれくらい喋れた？", value: "1" },
      { name: "2：時間はどう感じた？", value: "2" },
      { name: "3：会話の練習になった？", value: "3" },
      { name: "all：すべて", value: "all" },
    ))
    .addIntegerOption((option) => option.setName("recent").setDescription("直近の開催回数").setMinValue(1).setRequired(false)));

export const botStatusCommand = new SlashCommandBuilder()
  .setName("botstatus")
  .setDescription("Bot運用ステータスを確認・更新・管理します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((subcommand) => subcommand.setName("show").setDescription("現在状態をEphemeral表示します"))
  .addSubcommand((subcommand) => subcommand.setName("refresh").setDescription("状態を再取得してボードを更新します"))
  .addSubcommand((subcommand) => subcommand.setName("manage").setDescription("管理操作メニューを表示します"));

export const checkBotCommand = new SlashCommandBuilder()
  .setName("checkbot")
  .setDescription("Botの設定・対象・実効権限を読み取り確認します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addStringOption((option) => option
    .setName("feature")
    .setDescription("確認する機能（省略時は全機能）")
    .addChoices(
      { name: "全機能", value: "all" },
      { name: "splitvc", value: "splitvc" },
      { name: "kokuchi", value: "kokuchi" },
      { name: "callwait", value: "callwait" },
      { name: "vc_dm", value: "vc_dm" },
      { name: "forms", value: "forms" },
      { name: "profile", value: "profile" },
      { name: "sengen", value: "sengen" },
      { name: "voice_control", value: "voice_control" },
      { name: "rtc", value: "rtc" },
      { name: "status_board", value: "status_board" },
      { name: "fukyo", value: "fukyo" },
      { name: "diary", value: "diary" },
    )
    .setRequired(false));

export const setupCommand = new SlashCommandBuilder()
  .setName("setup")
  .setDescription("機能別の初期設定を下書きして確認後に確定します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

export const addWadaiCommand = new SlashCommandBuilder()
  .setName("addwadai")
  .setDescription("おすすめ話題を追加します")
  .addStringOption((option) =>
    option
      .setName("content")
      .setDescription("追加する話題の内容")
      .setRequired(true)
      .setMaxLength(300),
  );

export const showWadaiCommand = new SlashCommandBuilder()
  .setName("showwadai")
  .setDescription("登録されているおすすめ話題を表示します");

export const delWadaiCommand = new SlashCommandBuilder()
  .setName("delwadai")
  .setDescription("添え字で指定したおすすめ話題を削除します")
  .addStringOption((option) =>
    option
      .setName("target")
      .setDescription("削除対象。例: 2")
      .setRequired(true)
      .setMaxLength(20),
  );

export const kokuchiCommand = new SlashCommandBuilder()
  .setName("kokuchi")
  .setDescription("会話練習会の告知を投稿します")
  .addStringOption((option) =>
    option
      .setName("weekday")
      .setDescription("告知に入れる曜日")
      .addChoices(
        { name: "火曜日", value: "火" },
        { name: "土曜日", value: "土" },
      )
      .setRequired(true),
  )
  .addIntegerOption((option) =>
    option
      .setName("set")
      .setDescription("告知を自動送信する時刻")
      .setMinValue(0)
      .setMaxValue(24)
      .setRequired(false),
  )
  .addChannelOption((option) =>
    option
      .setName("overview_channel")
      .setDescription("概要案内として表示するチャンネル")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(false),
  )
  .addChannelOption((option) =>
    option
      .setName("channel")
          .setDescription("告知を送るチャンネル。省略時は /setting kokuchi の設定を使用")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(false),
  );

export const addFukyoCommand = new SlashCommandBuilder()
  .setName("addfukyo")
  .setDescription("布教テーマを追加します")
  .addStringOption((option) => option.setName("theme").setDescription("追加するテーマ").setRequired(true).setMaxLength(50));

export const showFukyoCommand = new SlashCommandBuilder()
  .setName("showfukyo")
  .setDescription("登録されている布教テーマを表示します");

export const delFukyoCommand = new SlashCommandBuilder()
  .setName("delfukyo")
  .setDescription("番号で布教テーマを削除します")
  .addIntegerOption((option) => option.setName("number").setDescription("/showfukyo の番号").setRequired(true).setMinValue(1));

export const sendFukyoCommand = new SlashCommandBuilder()
  .setName("sendfukyo")
  .setDescription("布教テーマを投稿します")
  .addIntegerOption((option) => option.setName("theme_number").setDescription("/showfukyo の番号（省略時は未使用からランダム）").setRequired(false).setMinValue(1));

export const sendCallWaitCommand = new SlashCommandBuilder()
  .setName("sendcallwait")
  .setDescription("通話待機システムの募集メッセージを今すぐ送信します");

export const sendDiaryCommand = new SlashCommandBuilder()
  .setName("senddiary")
  .setDescription("今日の交換日記の指名を実行し、実行済みなら指名内容を再送します（テスト用）")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

export const removeCommand = new SlashCommandBuilder()
  .setName("remove")
  .setDescription("Botが付与した参加者ロールを一括で解除します")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addSubcommand((subcommand) => subcommand
    .setName("role")
    .setDescription("splitvcとVC集合の参加者ロールを一括解除します"));

export const setupFormsCommand = new SlashCommandBuilder()
  .setName("setupforms")
  .setDescription("話題提供・提案要望・相談苦情フォームのボタンを設置します");

export const commands = [
  setupProfileCommand.toJSON(),
  splitVoiceCommand.toJSON(),
  settingCommand.toJSON(),
  configCommand.toJSON(),
  botStatusCommand.toJSON(),
  checkBotCommand.toJSON(),
  setupCommand.toJSON(),
  showReviewCommand.toJSON(),
  addWadaiCommand.toJSON(),
  showWadaiCommand.toJSON(),
  delWadaiCommand.toJSON(),
  addFukyoCommand.toJSON(),
  showFukyoCommand.toJSON(),
  delFukyoCommand.toJSON(),
  sendFukyoCommand.toJSON(),
  kokuchiCommand.toJSON(),
  removeCommand.toJSON(),
  sendCallWaitCommand.toJSON(),
  sendDiaryCommand.toJSON(),
  setupFormsCommand.toJSON(),
];
