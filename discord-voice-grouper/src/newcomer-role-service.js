// Grants the newcomer role to members when they join the guild
// (weekday-newcomer-roles spec §B). The role ID lives in the
// /setting auto_kokuchi configuration (autoKokuchiNewcomerRoleId); when it
// is not registered the feature is disabled and joins are ignored. The
// one-shot mention and removal live in the kokuchi feature; this service
// only owns the grant so the lifecycle has a single place to change.

export function createNewcomerRoleService({ getGuildSettings, logRecoverableError = () => {} } = {}) {
  async function handleMemberAdd(member) {
    if (!member?.guild || member.user?.bot) return;
    const settings = await getGuildSettings(member.guild.id).catch(() => null);
    const roleId = settings?.autoKokuchiNewcomerRoleId;
    if (!roleId) return;
    if (member.roles?.cache?.has(roleId)) return;
    await member.roles.add(roleId, "新規参加者への新規用ロール自動付与");
  }

  return { handleMemberAdd };
}
