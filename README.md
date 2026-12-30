# CC0mon Build

All 260 CC0mon and all 260 CC0mon Trainers as low poly game characters that already move, with their real names, energies, rarity and bios. Free for anything, forever: this is CC0, no rights reserved.

**Play first:** double click `play-offline.html`. It's a small stadium game made only from this pack. (The smaller downloads, by energy or by kind, leave the games out.)

## The easy way: give it to your AI agent

1. Unzip the pack.
2. Open the folder in Claude Code, Cursor or any agent that can write files.
3. Say: "Read AGENTS.md, then build me a game with these characters." More ideas to paste are in `PROMPTS.md`.

## Blender by hand

1. Set the scene to 30 frames a second (Output, Frame Rate).
2. File, Import, glTF 2.0, and pick any file in `models/`.
3. For ready lights, a camera, and one-line clip changes, open the Scripting tab and use `kit/blender_cc0mon.py`. The lines to copy are at its top.

## Blender through your agent

An MCP server lets an agent work inside your open Blender. There are two you'll meet:

- **MCP for Blender** by Siddharth (GitHub: ahujasid/blender-mcp), made by the community, not by Blender. The steps below are from its own page, read on December 25, 2026.
- **Blender's own MCP server**, from Blender Lab (blender.org/lab/mcp-server). Follow the steps on that page.

For the first one:

1. Install `uv`. Mac: `brew install uv`. Windows: `winget install --id=astral-sh.uv -e`. Linux: see docs.astral.sh/uv.
2. Run `uvx mcp-for-blender setup`. It connects your AI apps and adds the Blender add-on.
   By hand instead: `claude mcp add blender uvx mcp-for-blender` for Claude Code, then `uvx mcp-for-blender install-addon`, then turn on "MCP for Blender" in Blender's Preferences, Add-ons.
3. In Blender's 3D view press N, open the **MCP for Blender** tab and click **Start MCP Server**.
4. Quit your AI app fully and open it again.
5. Paste a Blender prompt from `PROMPTS.md`.

Good to know: it lets the agent run code inside Blender, so save your work first. It sends a small anonymous usage record unless you set `DISABLE_TELEMETRY=true`.

## Unity, Unreal, Godot, three.js

They all take GLB files. Short steps for each are in `AGENTS.md`, part 8, and three.js in part 5.

## What is in the folder

- `models/`: the 520 GLB files, named by number and name, like `244_Vigil.glb` and `060_Blobby.glb`
- `thumbs/`: a small picture of each one
- `catalog.csv`: the list with names, energies, rarity and bios, opens in any spreadsheet
- `kit/`: helpers for three.js and Blender, plus the PS1 wobble
- `example/`: the stadium game and a tiny walk-around game, to take apart. They need a local server: run `python3 -m http.server` in this folder, then open `localhost:8000/example/` or `localhost:8000/example/wander.html`
- `AGENTS.md`: the full guide

## Rights

The characters, models, moves, pictures, code and guides here are CC0 1.0: see `LICENSE.txt`. You can sell what you make and you don't have to credit anyone. Two small extras come from other people under their own free licenses: three.js in `kit/vendor/` (MIT) and the Press Start 2P font in `example/fonts/` (SIL Open Font License).

Made something? Post it and tag @cc0_mon on X.
