const { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
  ]
});

// ===================== الإعدادات =====================
const PREFIX = '!';
const MEMBER_ROLE_ID = '1520042410963632258';
const OWNER_ROLE_ID  = '1520042299252408422';
require('dotenv').config();
const TOKEN = process.env.TOKEN;
// قائمة كلمات محظورة (أضف كما تشاء)
const BANNED_WORDS = ['كلمة1', 'كلمة2'];

// رابط صور مشبوهة/مخالفة (مثال بسيط)
const IMAGE_URL_REGEX = /https?:\/\/\S+\.(jpg|jpeg|png|gif|webp|bmp|tiff)/gi;

// ===================== أحداث =====================
client.once('ready', () => {
  console.log(`✅ بوت باكرومس مودريتور شغّال | ${client.user.tag}`);
  client.user.setActivity('🔍 يراقب السيرفر', { type: 3 });
});

// ===================== مراقبة الرسائل =====================
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const content = message.content.toLowerCase();
  const member  = message.member;

  // ─── فلتر الصور المخالفة ───
  const imageLinks = message.content.match(IMAGE_URL_REGEX);
  if (imageLinks) {
    try {
      await message.delete();
      await member.timeout(24 * 60 * 60 * 1000, 'نشر رابط صورة مخالفة');
      const warn = await message.channel.send({
        embeds: [makeEmbed('🚫 تنبيه تلقائي',
          `${member} تم تطبيق **تايم‑أوت 24 ساعة** بسبب نشر رابط صورة مخالفة.`,
          0xff0000)]
      });
      setTimeout(() => warn.delete().catch(() => {}), 8000);
    } catch (e) { console.error(e); }
    return;
  }

  // ─── فلتر الكلمات المحظورة ───
  if (BANNED_WORDS.some(w => content.includes(w))) {
    try {
      await message.delete();
      await message.channel.send({
        embeds: [makeEmbed('⚠️ كلام غير لائق',
          `${member} تم حذف رسالتك لاحتوائها على كلام مخالف.`,
          0xff9900)]
      });
    } catch (e) { console.error(e); }
    return;
  }

  // ─── الأوامر ───
  if (!message.content.startsWith(PREFIX)) return;
  const args    = message.content.slice(PREFIX.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  // صلاحية الأوامر: أونر أو من لديه صلاحية إدارة الأعضاء
  const isOwner  = member.roles.cache.has(OWNER_ROLE_ID);
  const isMod    = member.permissions.has(PermissionsBitField.Flags.ModerateMembers) || isOwner;

  // ========== !send ==========
  if (command === 'send') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    const text   = args.slice(1).join(' ');
    if (!target || !text) {
      return message.reply('الاستخدام: `!send @مستخدم رسالتك`');
    }
    try {
      await target.send({
        embeds: [makeEmbed('📩 رسالة من الإدارة', text, 0x5865f2)]
      });
      await message.channel.send({
        embeds: [makeEmbed('✅ تم الإرسال',
          `تم استدعاء ${target} وإرسال الرسالة:\n"${text}"`,
          0x57f287)]
      });
    } catch {
      message.reply('❌ تعذّر إرسال الرسالة (ربما أغلق DM).');
    }
  }

  // ========== !ban ==========
  else if (command === 'ban') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    const reason = args.slice(1).join(' ') || 'لا يوجد سبب';
    if (!target) return message.reply('الاستخدام: `!ban @مستخدم السبب`');
    try {
      await target.ban({ reason });
      message.channel.send({ embeds: [makeEmbed('🔨 تم الحظر', `${target.user.tag} — السبب: ${reason}`, 0xff0000)] });
    } catch { message.reply('❌ فشل الحظر.'); }
  }

  // ========== !kick ==========
  else if (command === 'kick') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    const reason = args.slice(1).join(' ') || 'لا يوجد سبب';
    if (!target) return message.reply('الاستخدام: `!kick @مستخدم السبب`');
    try {
      await target.kick(reason);
      message.channel.send({ embeds: [makeEmbed('👢 تم الطرد', `${target.user.tag} — السبب: ${reason}`, 0xff9900)] });
    } catch { message.reply('❌ فشل الطرد.'); }
  }

  // ========== !timeout ==========
  else if (command === 'timeout') {
    if (!isMod) return noPermission(message);
    const target  = message.mentions.members.first();
    const minutes = parseInt(args[1]) || 60;
    const reason  = args.slice(2).join(' ') || 'لا يوجد سبب';
    if (!target) return message.reply('الاستخدام: `!timeout @مستخدم الدقائق السبب`');
    try {
      await target.timeout(minutes * 60 * 1000, reason);
      message.channel.send({ embeds: [makeEmbed('⏱️ تايم‑أوت', `${target.user.tag} — ${minutes} دقيقة\nالسبب: ${reason}`, 0xfee75c)] });
    } catch { message.reply('❌ فشل التايم‑أوت.'); }
  }

  // ========== !untimeout ==========
  else if (command === 'untimeout') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    if (!target) return message.reply('الاستخدام: `!untimeout @مستخدم`');
    try {
      await target.timeout(null);
      message.channel.send({ embeds: [makeEmbed('✅ رُفع التايم‑أوت', `${target.user.tag} عاد للسيرفر.`, 0x57f287)] });
    } catch { message.reply('❌ فشلت العملية.'); }
  }

  // ========== !mute / !unmute (role-based) ==========
  else if (command === 'mute') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    if (!target) return message.reply('الاستخدام: `!mute @مستخدم`');
    try {
      await target.timeout(28 * 24 * 60 * 60 * 1000, 'كتم بواسطة المود');
      message.channel.send({ embeds: [makeEmbed('🔇 تم الكتم', `${target.user.tag} تم كتمه.`, 0x99aab5)] });
    } catch { message.reply('❌ فشل الكتم.'); }
  }

  else if (command === 'unmute') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    if (!target) return message.reply('الاستخدام: `!unmute @مستخدم`');
    try {
      await target.timeout(null);
      message.channel.send({ embeds: [makeEmbed('🔊 رُفع الكتم', `${target.user.tag} يمكنه التحدث الآن.`, 0x57f287)] });
    } catch { message.reply('❌ فشل رفع الكتم.'); }
  }

  // ========== !warn ==========
  else if (command === 'warn') {
    if (!isMod) return noPermission(message);
    const target = message.mentions.members.first();
    const reason = args.slice(1).join(' ') || 'لا يوجد سبب';
    if (!target) return message.reply('الاستخدام: `!warn @مستخدم السبب`');
    try {
      await target.send({ embeds: [makeEmbed('⚠️ تحذير رسمي', `تلقّيت تحذيراً في السيرفر.\nالسبب: ${reason}`, 0xff9900)] });
    } catch {}
    message.channel.send({ embeds: [makeEmbed('⚠️ تحذير', `${target.user.tag} — السبب: ${reason}`, 0xff9900)] });
  }

  // ========== !clear ==========
  else if (command === 'clear') {
    if (!isMod) return noPermission(message);
    const amount = Math.min(parseInt(args[0]) || 10, 100);
    try {
      const deleted = await message.channel.bulkDelete(amount + 1, true);
      const msg = await message.channel.send({ embeds: [makeEmbed('🗑️ تم المسح', `تم حذف ${deleted.size - 1} رسالة.`, 0x5865f2)] });
      setTimeout(() => msg.delete().catch(() => {}), 4000);
    } catch { message.reply('❌ فشل الحذف.'); }
  }

  // ========== !addrole ==========
  else if (command === 'addrole') {
    if (!isOwner) return noPermission(message);
    const target = message.mentions.members.first();
    const roleId = args[1];
    if (!target || !roleId) return message.reply('الاستخدام: `!addrole @مستخدم roleID`');
    const role = message.guild.roles.cache.get(roleId);
    if (!role) return message.reply('❌ الرتبة غير موجودة.');
    try {
      await target.roles.add(role);
      message.channel.send({ embeds: [makeEmbed('✅ رتبة مُضافة', `${target.user.tag} حصل على رتبة ${role.name}`, 0x57f287)] });
    } catch { message.reply('❌ فشل إضافة الرتبة.'); }
  }

  // ========== !removerole ==========
  else if (command === 'removerole') {
    if (!isOwner) return noPermission(message);
    const target = message.mentions.members.first();
    const roleId = args[1];
    if (!target || !roleId) return message.reply('الاستخدام: `!removerole @مستخدم roleID`');
    const role = message.guild.roles.cache.get(roleId);
    if (!role) return message.reply('❌ الرتبة غير موجودة.');
    try {
      await target.roles.remove(role);
      message.channel.send({ embeds: [makeEmbed('✅ رتبة مُزالة', `${target.user.tag} فقد رتبة ${role.name}`, 0xff9900)] });
    } catch { message.reply('❌ فشل إزالة الرتبة.'); }
  }

  // ========== !userinfo ==========
  else if (command === 'userinfo') {
    const target = message.mentions.members.first() || member;
    const embed = new EmbedBuilder()
      .setTitle(`📋 معلومات ${target.user.tag}`)
      .setThumbnail(target.user.displayAvatarURL())
      .addFields(
        { name: '🆔 الآيدي', value: target.id, inline: true },
        { name: '📅 انضم للديسكورد', value: `<t:${Math.floor(target.user.createdTimestamp / 1000)}:D>`, inline: true },
        { name: '📥 انضم للسيرفر', value: `<t:${Math.floor(target.joinedTimestamp / 1000)}:D>`, inline: true },
        { name: '🎭 الرتب', value: target.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.toString()).join(', ') || 'لا توجد رتب' }
      )
      .setColor(0x5865f2)
      .setTimestamp();
    message.channel.send({ embeds: [embed] });
  }

  // ========== !serverinfo ==========
  else if (command === 'serverinfo') {
    const g = message.guild;
    const embed = new EmbedBuilder()
      .setTitle(`🏠 معلومات السيرفر: ${g.name}`)
      .setThumbnail(g.iconURL())
      .addFields(
        { name: '👑 الأونر', value: `<@${g.ownerId}>`, inline: true },
        { name: '👥 الأعضاء', value: `${g.memberCount}`, inline: true },
        { name: '📅 تأسس', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
        { name: '💬 الروم', value: `${g.channels.cache.size}`, inline: true },
        { name: '🎭 الرتب', value: `${g.roles.cache.size}`, inline: true },
      )
      .setColor(0x5865f2)
      .setTimestamp();
    message.channel.send({ embeds: [embed] });
  }

  // ========== !lock / !unlock ==========
  else if (command === 'lock') {
    if (!isMod) return noPermission(message);
    try {
      await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
      message.channel.send({ embeds: [makeEmbed('🔒 قُفل الروم', 'تم قفل هذا الروم.', 0xff0000)] });
    } catch { message.reply('❌ فشل القفل.'); }
  }

  else if (command === 'unlock') {
    if (!isMod) return noPermission(message);
    try {
      await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: null });
      message.channel.send({ embeds: [makeEmbed('🔓 رُفع القفل', 'الروم مفتوح الآن.', 0x57f287)] });
    } catch { message.reply('❌ فشل فتح الروم.'); }
  }

  // ========== !announce ==========
  else if (command === 'announce') {
    if (!isOwner) return noPermission(message);
    const text = args.join(' ');
    if (!text) return message.reply('الاستخدام: `!announce نص الإعلان`');
    message.channel.send({
      content: '@everyone',
      embeds: [makeEmbed('📢 إعلان رسمي', text, 0x5865f2)]
    });
    message.delete().catch(() => {});
  }

  // ========== !help ==========
  else if (command === 'help') {
    const embed = new EmbedBuilder()
      .setTitle('📖 قائمة أوامر باكرومس مودريتور')
      .setColor(0x5865f2)
      .setDescription('جميع الأوامر تبدأ بـ `!`')
      .addFields(
        { name: '👮 أوامر الإدارة', value:
          '`!ban @user سبب` — حظر\n' +
          '`!kick @user سبب` — طرد\n' +
          '`!timeout @user دقائق سبب` — تايم‑أوت\n' +
          '`!untimeout @user` — رفع التايم‑أوت\n' +
          '`!mute @user` — كتم\n' +
          '`!unmute @user` — رفع الكتم\n' +
          '`!warn @user سبب` — تحذير\n' +
          '`!clear عدد` — حذف رسائل\n' +
          '`!lock` — قفل الروم\n' +
          '`!unlock` — فتح الروم'
        },
        { name: '👑 أوامر الأونر فقط', value:
          '`!addrole @user roleID` — إضافة رتبة\n' +
          '`!removerole @user roleID` — إزالة رتبة\n' +
          '`!announce نص` — إعلان رسمي'
        },
        { name: '📩 التواصل', value: '`!send @user رسالة` — إرسال رسالة خاصة' },
        { name: '📋 المعلومات', value: '`!userinfo [@user]` — معلومات عضو\n`!serverinfo` — معلومات السيرفر' },
      )
      .setFooter({ text: 'باكرومس مودريتور 🔍' })
      .setTimestamp();
    message.channel.send({ embeds: [embed] });
  }
});

// ===================== أحداث الأعضاء =====================
client.on('guildMemberAdd', async (member) => {
  // إعطاء رتبة العضو تلقائياً
  try {
    const role = member.guild.roles.cache.get(MEMBER_ROLE_ID);
    if (role) await member.roles.add(role);
  } catch (e) { console.error('فشل إعطاء الرتبة:', e); }
});

// ===================== مساعدات =====================
function makeEmbed(title, desc, color = 0x5865f2) {
  return new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color).setTimestamp();
}

function noPermission(message) {
  message.reply({ embeds: [makeEmbed('❌ لا صلاحية', 'ليس لديك صلاحية لاستخدام هذا الأمر.', 0xff0000)] });
}

// ===================== تشغيل البوت =====================
client.login(TOKEN);
