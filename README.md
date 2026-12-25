# Caligrabot

Turn your handwriting into a digital one and write notes with it. It runs on your own computer, in the browser, and you can also open it from your phone.

The page is available in **English and Spanish**: it follows your browser's language, and the button at the top switches between them.

1. **Capture your handwriting:** from photos of your notes, with a printed template or by drawing on the screen.
2. **Type your text:** paper, pen, cross-outs, uneven margins, your own doodles, and math and physics exercises solved step by step. Type a mind map, tree, flowchart or timeline as plain text (or paste Mermaid code) and it is laid out and drawn as if by hand. SVG drawings can be added too, with their labels in your handwriting.
3. **Download:** PDF, PNG, SVG for plotters, G-code, or a file that makes a Bambu Lab printer write the page with a real pen.

## Getting started

You need [Node.js](https://nodejs.org) 22 or later. The project has nothing else to install.

```
node server.mjs
```

Open <http://localhost:8767>. On Windows you can also double-click `Start Caligrabot.bat`. The window shows the address to use from your phone, if it is on the same Wi-Fi.

## Asking an AI to write the notes

Any chat AI can write notes ready to paste into step 2. Copy this prompt, fill in the last line and paste the answer into **Your text**:

````text
You write study notes for Caligrabot, a program that turns plain text into handwritten pages. It has its own format: use only the codes below. It is not Markdown.

OUTPUT
- Reply with the notes only, inside a single code block, so the codes can be copied as they are. No comments before or after.
- Write in the language I use. Keep it short, like real class notes: headings, brief sentences, lists.
- One paragraph is one line. Don't cut lines by hand.
- Not available: tables, images, links, code, nested lists, LaTeX, HTML and emojis. Turn a table into a list or a diagram.

LINES (the code goes at the very start of the line, with no spaces before it)
# Title
## Subtitle
- item of a list
1. item of a numbered list
[ ] task          [x] task already done
> text in a box (consecutive lines starting with > share the same box; good for definitions and key formulas)
:c: centered text
:d: text on the right
---   dividing line
===   new page
An empty line leaves a gap.

INSIDE A LINE
**text**   accent color, for key words
==text==   highlighter
~~text~~   crossed out
^^text^^   squeezed in above the line, like a forgotten word
H_{2}O   subscript        x^{2}   superscript

FORMULAS (between single dollar signs, always on one line, written as on a calculator)
$(a+b)/(2c)$   fraction: brackets around the top and the bottom
$sqrt(x)$   $sqrt[3](x)$   roots
$x^2$   $x^(n+1)$   $x_1$   powers and subscripts
$<=$ $>=$ $!=$ $+-$ $->$ $=>$   signs; * is the multiplication dot
pi, inf, alfa, beta, delta (it comes out as Δ), theta, lambda, mu, rho, phi, omega   symbols
sin, cos, tan, ln, log   functions
$int(x^2; x; 0; 3)$   integral of x^2 in x from 0 to 3; without limits: $int(x^2; x)$
$lim(x->0; sin(x)/x)$   limit
$sis(x+y=3; x-y=1)$   system of equations with a brace
$v = 20 "m/s"$   words and units go in double quotes
Never use LaTeX commands such as \frac, \sqrt or \cdot.

DIAGRAMS
They start with a line :::type and end with a line that has only :::
Keep the labels short (1 to 5 words). Codes and formulas also work inside them.

Mind map, braces and tree use the same rules: the first line is the main idea, and two more spaces at the start of a line put it inside the line above. Use :::mindmap to explore a topic, :::braces to classify and :::tree for hierarchies. Up to about 25 lines each.
:::mindmap
The cell
  Nucleus
    Stores the DNA
  Membrane
    Protects
:::

Flowchart: "->" is an arrow and "-(text)->" an arrow with text. A step ending in "?" is drawn as a question. To go back to a step or branch from it, repeat its text exactly. Up to about 12 steps.
:::flow
Start -> Read the problem -> Do I get it?
Do I get it? -(no)-> Read the problem
Do I get it? -(yes)-> Solve it -> End
:::

Timeline: one line per event, with the date, a colon and what happened.
:::timeline
1789: French Revolution
1914-1918: First World War
:::

Cycle: one step per line, 3 to 7 steps; the last one goes back to the first on its own.
:::cycle
Evaporation
Condensation
Precipitation
:::

Before answering, check that every ::: block is closed, that every $ has its pair and that you used no code outside this list.

What I want: [write here the topic, the level and how long it should be, or paste your notes]
````

## Choosing the AI that reads your handwriting

It is only needed for scanning notes automatically. Drawing your letters or using the template works without any AI.

In step 1, open **Scan notes** and press **Choose the AI that reads my handwriting**. You can use one or several; if you select several, their readings are compared.

| AI | What you need | Cost | Do the photos leave your PC? |
|---|---|---|---|
| Ollama (default) | [Ollama](https://ollama.com) and a model that can see images | Free | No |
| Claude | A key from [platform.claude.com](https://platform.claude.com) | Per use | Yes, the lines |
| ChatGPT (OpenAI) | A key from [platform.openai.com](https://platform.openai.com) | Per use | Yes, the lines |
| Codex | Codex installed and `codex login` | Your Codex allowance | Yes, the lines |
| Another service | An OpenAI-compatible address (LM Studio, OpenRouter, vLLM…) | Depends | Depends |

For the default local reading:

```
ollama pull qwen3-vl:8b-instruct
ollama pull gemma4:12b
```

The first one is enough; the second is used to cross-check.

## Privacy

- Your handwriting is saved in your browser, and the photos are deleted from the PC as soon as the reading finishes.
- Keys are saved unencrypted in `ajustes-ia.json`, on your PC. They can only be entered or changed from that same PC, and they are never sent back to the page. If you prefer, use the `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` variables.
- `.gitignore` keeps out your handwriting, your scans and your keys.
- The page loads its typefaces from Google Fonts and, to open PDFs, pdf.js from cdnjs.
- **Anyone on your network can open the page and start a scan**, which would be charged to your account if you chose a paid AI. To let only your PC in, start it with `HOST=127.0.0.1`. Don't put it on the internet as it is: it has no users or passwords.

## Options

| Variable | Default | What for |
|---|---|---|
| `PORT` | `8767` | Port |
| `HOST` | `0.0.0.0` | `127.0.0.1` to let only your PC in |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Where Ollama is |
| `CALIGRABOT_MODELOS` | `qwen3-vl:8b-instruct,gemma4:12b` | Default local models |

## 3D printer

The output for Bambu Lab printers is **experimental**. Always do the dry run without a pen first, and don't leave the printer alone. Use it at your own risk.

| Printers | Status |
|---|---|
| P2S | Dry run without a pen done on a real one. With a pen, not yet |
| P1P, P1S, X1, X1 Carbon, X1E, X2D, A1, A1 mini | Simulation only, using the holders' published measurements |
| A2L, H2S, H2D, H2D Pro, H2C, H3C, P3C | Simulation only. You have to measure where the pen sits in your holder |

The least certain ones are the H2C, H3C and P3C: they pick up the nozzle from a changer at the start, and that can't be checked in a simulation. For the H2 and H3 series, the A2L and the P3C we don't know of a tested holder for a Bic Cristal yet.

Only A5 fits on the A1 mini. If you try one of the printers on the list, please open an issue and say how it went.

The holders are made by other people and are downloaded from MakerWorld; the page links to the one for each printer and explains how to use a Bic Cristal. The `js/bambu` folder contains the profiles generated by Bambu Studio, with the temperatures set to 0.

## Working on the code

There is no build step and there are no dependencies. The project was first written in Spanish, so file names, variables and the texts in the code are in Spanish, while the comments are in English. Each Spanish text is the key to its translation in `js/en.js`; if you add or change a text, add its English there. To add another language, start with `js/idioma.js`.

## Credits

- Made with Claude Opus 5.5 and Claude Opus 5.6, by Anthropic, using Claude Code.
- The idea of writing with a Bambu Lab printer and the file format build on [p1s-pen-plotter](https://github.com/gtls64/p1s-pen-plotter) by gtls64 (MIT license).

This project is not affiliated with Bambu Lab or Anthropic.

## License

[MIT](LICENSE): you can use it, change it and share it. Pull requests are welcome.
