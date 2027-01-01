# needy-widgets

Needy Streamer Overload inspired desktop widgets, built with [AGS](https://aylur.github.io/ags/).

Demo: https://www.reddit.com/r/unixporn/comments/1ubpkto/kde_needy_streamer_overload_inspired_rice/

## Widgets

| Launcher name | Folder | Command | Flake package |
|---|---|---|---|
| webcam | `Ame` | `ame` | `ame` |
| Depaz | `Depaz` | `depaz` | `depaz` |
| SNS | `SNS` | `sns` | `sns` |
| Task Manager | `Task Manager` | `pc-status` | `task-manager` |
| JINE | `Jine` | `jine` | `jine` |

- **webcam:** shows Ame/KAngel animations that switch every 15 seconds. Click to transform between the two.
- **Depaz:** click to take a pill. The click after the last pill refills the sheet.
- **SNS:** shows a new image every 2 minutes. Click for the next one.
- **Task Manager:** shows uptime, CPU, RAM and temperature with 60-second graphs. The window is resizable and uses your GTK font.
- **JINE:** a chat app where an LLM plays Ame. Send text or P-chan's stickers; she replies with text and her own stickers. It needs an OpenAI-compatible API with tool calling.

## Configure JINE

JINE reads `~/.config/Jine/config.ts`. Without that file, it uses [`Jine/config.ts`](Jine/config.ts).

```ts
export default {
  baseUrl: "http://localhost:9931/v1",
  apiKey: "llama",
  model: "Ame",
  // systemPrompt: "your own prompt for Ame",
};
```

Keys you leave out keep their built-in values, and edits apply from your next message. The `OPENAI_BASE_URL`, `OPENAI_API_KEY` and `JINE_MODEL` environment variables override both files.

Chat history is saved in `~/.local/state/jine/history.json`. The **clear** button erases it.

### Ame Lora for gemma 

https://drive.google.com/drive/folders/19B8Of0OnjKdekatdNp8VvPhmT8rBF3wu?usp=sharing

## Install on NixOS

Add the input to your system flake:

```nix
inputs.needy-widgets.url = "github:zenzawa/needy-widgets";
```

Pass `inputs` to your modules:

```nix
specialArgs = { inherit inputs; };
```

Then in `configuration.nix`, with `inputs` in the module arguments:

```nix
environment.systemPackages = [
  inputs.needy-widgets.packages.${pkgs.system}.default
];
```

Replace `default` with a flake package from the table to install just one widget.

Rebuild:

```sh
sudo nixos-rebuild switch --flake /etc/nixos#HOSTNAME
```

To update later, run this in your system flake's folder, then rebuild:

```sh
nix flake update needy-widgets
```

## Try without installing

```sh
nix run github:zenzawa/needy-widgets#ame
```

Swap `ame` for `depaz`, `sns`, `task-manager` or `jine`.

## Development

```sh
git clone https://github.com/zenzawa/needy-widgets.git
cd needy-widgets
nix build            # all widgets, in ./result/bin
nix build .#sns      # one widget
```

To run webcam, Depaz or SNS straight from source:

```sh
cd Ame
nix develop
ags run app.ts
```

Sounds need `paplay` on your `PATH` when running from source.

## Other distros

[Install AGS](https://aylur.github.io/ags/guide/install.html), then run `ags run app.ts` inside `Ame`, `Depaz` or `SNS`.
