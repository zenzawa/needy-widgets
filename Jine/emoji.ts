export const STICKERS = [
  { id: "ok", text: "OK" },
  { id: "saikouka", text: "OMG, this is the best" },
  { id: "pien", text: ":( (pien)" },
  { id: "waritodoudemoii", text: "IDC" },
  { id: "gomen", text: "Sorry" },
  { id: "bujishibou", text: "IM DED" },
  { id: "love", text: "LOVE FOREVER" },
  { id: "sorena", text: "THIS." },
  { id: "amechan", text: "Ame-chan's face", ame: true },
  { id: "aseru", text: "panicking", ame: true },
  { id: "imajidorishiteru", text: "taking a selfie right now", ame: true },
  { id: "kanzennakyuutai", text: "im orb", ame: true },
  { id: "kawaikunai", text: "not cute!", ame: true },
  { id: "kiitenai", text: "I wasn't told / not listening", ame: true },
  { id: "toketeiru", text: "melting", ame: true },
  { id: "zzz", text: "sleeping", ame: true },
]

// sprite sheet order: 12 columns, left to right, top to bottom
export const EMOJI = (
  "blue_ribbon blue_heart:💙 note:🎵 anger:💢 boom:💥 sweat_drops:💦 poop:💩 muscle:💪 bin:🗑 confetti:🎊 fist:👊 thumbsup:👍 " +
  "hearts:💕 drink:🥤 smile:🙂 heart_eyes:😍 sob:😭 facepalm:🤦 pray:🙏 oops:🤭 vomit:🤮 grin:😁 meat:🍖 cake:🍰 " +
  "ribbon:🎀 party:🎉 cat:🐱 dog:🐶 elephant:🐘 penguin:🐧 hamster:🐹 puppy:🐕 eyes:👀 bag:👜 dress:👗 heartbeat:💓 " +
  "two_hearts:💞 sparkle_heart:💖 pink_heart:🩷 joy:😂 sweat_smile:😅 laugh:😆 happy:😄 kiss:😘 tear:😢 cold_sweat:😰 fearful:😨 scream:😱 " +
  "no_good:🙅 ok_girl:🙆 thinking:🤔 info_girl:💁 nerd:🤓 mask:😷 alien:👾 point_up:☝ peace:✌ sparkles:✨ lock:🔒 bunny:🐰 " +
  "dancer:💃 adore:🥰 point_down:👇 flushed:😳 sweat:😓 pensive:😔 neutral:😐 huff:😤 relieved:😌 silly:😜 blush:😊 clap:👏 " +
  "wink:😉 smiley:😀 tongue:👅 grimace:😬 chart:📈 fire:🔥 rage:😡 heart:❤"
).split(" ").map(e => e.split(":") as [string, string?])

export const EMOJI_RE = new RegExp(`(:[a-z_]+:|${EMOJI.map(e => e[1]).filter(Boolean).join("|")})`, "u")
export const findEmoji = (t: string) =>
  EMOJI.findIndex(([name, char]) => t === char || t === `:${name}:`)

// common emoji without their own sprite borrow the closest one
const ALIASES: Record<string, string> = {
  "🥺": "😢", "🥹": "😢", "😩": "😭", "🤣": "😂", "😠": "😡", "☺": "😊", "🤗": "🥰",
  "😚": "😘", "😏": "😌", "🙄": "😐", "💗": "💖", "💜": "❤", "🖤": "❤", "🤍": "❤",
}
export const OTHER_EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D]/gu
export const normalize = (text: string) =>
  text.replace(/[\uFE0F\u200D\p{Emoji_Modifier}]/gu, "")
    .replace(/\p{Extended_Pictographic}/gu, c => ALIASES[c] ?? c)
