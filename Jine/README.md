# JINE

    nix run .

(In a git repo, run `git add .` first so the flake sees the files.)

Configure in `~/.config/jine/config.json`:

    { "baseUrl": "http://localhost:11434/v1", "apiKey": "", "model": "your-model", "systemPrompt": "optional" }

`OPENAI_BASE_URL`, `OPENAI_API_KEY` and `JINE_MODEL` override the file.
The model needs tool-calling support.
