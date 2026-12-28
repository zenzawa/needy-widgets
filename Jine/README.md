# JINE

    nix run .

(In a git repo, run `git add .` first so the flake sees the files.)

Configure in `~/.config/Jine/config.ts`. Without that file, the built-in `config.ts` is used.
Keys you leave out keep their built-in values.

    export default {
      baseUrl: "http://localhost:11434/v1",
      model: "your-model",
    };

`OPENAI_BASE_URL`, `OPENAI_API_KEY` and `JINE_MODEL` override the file.
The model needs tool-calling support.
