import GLib from "gi://GLib";
import Soup from "gi://Soup?version=3.0";
import { STICKERS, EMOJI } from "./emoji";
import defaults, { Config } from "./config";

export type Msg = {
  role: string;
  content: string | null;
  sticker?: string;
  t?: number;
  tool_calls?: any[];
  tool_call_id?: string;
};

declare const ESBUILD: string;

// ~/.config/Jine/config.ts overrides the built-in config.ts, key by key.
// GJS can't run TypeScript, so esbuild compiles it first.
function userConfig(): Config {
  const path = `${GLib.get_user_config_dir()}/Jine/config.ts`;
  if (!GLib.file_test(path, GLib.FileTest.EXISTS)) return {};
  const [, out, err, status] = GLib.spawn_sync(
    null,
    [ESBUILD, path, "--bundle", "--format=cjs", "--log-level=error"],
    null,
    GLib.SpawnFlags.DEFAULT,
    null,
  );
  const decode = (b: Uint8Array | null) => new TextDecoder().decode(b!);
  if (status !== 0) throw new Error(`config.ts: ${decode(err)}`);
  const module: { exports: any } = { exports: {} };
  new Function("module", "exports", decode(out))(module, module.exports);
  if (!module.exports.default) throw new Error("config.ts needs an export default");
  return module.exports.default;
}

function config() {
  const file: Config = { ...defaults, ...userConfig() };
  return {
    baseUrl:
      GLib.getenv("OPENAI_BASE_URL") ??
      file.baseUrl ??
      "https://api.openai.com/v1",
    apiKey: GLib.getenv("OPENAI_API_KEY") ?? file.apiKey ?? "",
    model: GLib.getenv("JINE_MODEL") ?? file.model ?? "gpt-4o-mini",
    prompt: file.systemPrompt,
  };
}

const PROMPT = ``

const RULES = [
  `The only emoji you can use are: ${EMOJI.map((e) => e[1]).join("")}`,
  `If you want to send a sticker, write your full text message first and call the send_sticker tool only at the end of your message. Never write send_sticker(...) as plain text.`,
].join("\n");

const STICKER_TEXT_RE =
  /\bsend_sticker\s*\(\s*(?:sticker\s*=\s*)?["']([a-z_]+)["']\s*\)/g;

const own = STICKERS.filter((s) => s.ame);
const tools = [
  {
    type: "function",
    function: {
      name: "send_sticker",
      description:
        "Send one of your stickers. " +
        own.map((s) => `${s.id} = ${s.text}`).join("; "),
      parameters: {
        type: "object",
        properties: { sticker: { type: "string", enum: own.map((s) => s.id) } },
        required: ["sticker"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_time",
      description: "Get P-chan's local date and time",
      parameters: { type: "object", properties: {} },
    },
  },
];

const session = new Soup.Session({ timeout: 120 });

function post(body: object): Promise<any> {
  const { baseUrl, apiKey } = config();
  const msg = Soup.Message.new(
    "POST",
    `${baseUrl.replace(/\/$/, "")}/chat/completions`,
  );
  if (!msg) throw new Error("invalid base URL");
  if (apiKey) msg.request_headers.append("Authorization", `Bearer ${apiKey}`);
  msg.set_request_body_from_bytes(
    "application/json",
    new GLib.Bytes(new TextEncoder().encode(JSON.stringify(body))),
  );
  return new Promise((resolve, reject) => {
    session.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, null, (_, res) => {
      try {
        const text = new TextDecoder().decode(
          session.send_and_read_finish(res).get_data()!,
        );
        if (msg.status_code >= 300)
          throw new Error(`HTTP ${msg.status_code}: ${text.slice(0, 200)}`);
        resolve(JSON.parse(text));
      } catch (e) {
        reject(e);
      }
    });
  });
}

export async function chat(
  history: Msg[],
  onText: (t: string) => void,
  onSticker: (id: string) => void,
) {
  const { model, prompt } = config();
  for (let round = 0; round < 4; round++) {
    // keep the last 40 messages, starting on a user turn so tool pairs stay intact
    let start = Math.max(0, history.length - 40);
    while (start > 0 && history[start].role !== "user") start--;
    const messages = [
      { role: "system", content: `${prompt ?? PROMPT}\n${RULES}` },
      ...history.slice(start).map(({ sticker, t, ...m }) => m),
    ];
    const reply = (
      await post({
        model,
        messages,
        tools,
        max_tokens: 128,
        temperature: 1.0,
        top_p: 0.95,
        top_k: 64,
        dry_multiplier: 0.3,
        dry_allowed_length: 4,
      })
    ).choices[0].message;

    const fallbackStickers: string[] = [];
    let text = (reply.content ?? "").trim();
    if (!reply.tool_calls?.length) {
      text = text
        .replace(STICKER_TEXT_RE, (_, id) => {
          if (own.some((s) => s.id === id)) fallbackStickers.push(id);
          return "";
        })
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    if (text || reply.tool_calls?.length)
      history.push({
        role: "assistant",
        t: Date.now(),
        content: text || null,
        ...(reply.tool_calls?.length && { tool_calls: reply.tool_calls }),
      });
    if (text) onText(text);
    for (const id of fallbackStickers) {
      onSticker(id);
      // stored as assistant (not tool) so templates don't reject an orphaned tool_call_id
      history.push({
        role: "assistant",
        t: Date.now(),
        content: `[sticker: ${id}]`,
        sticker: id,
      });
    }
    if (!reply.tool_calls?.length) return;

    for (const call of reply.tool_calls) {
      let result = "unknown tool or sticker";
      let sticker: string | undefined;
      if (call.function.name === "get_time")
        result = GLib.DateTime.new_now_local().format("%A %F %H:%M")!;
      if (call.function.name === "send_sticker") {
        let id = "";
        try {
          id = JSON.parse(call.function.arguments).sticker;
        } catch {
          /* bad JSON from model */
        }
        if (own.some((s) => s.id === id)) {
          onSticker(id);
          sticker = id;
          result = "sent";
        }
      }
      history.push({
        role: "tool",
        tool_call_id: call.id,
        content: result,
        sticker,
        t: Date.now(),
      });
    }
  }
}
