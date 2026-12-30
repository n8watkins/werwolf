# The letters of the game

Two families, both under the SIL Open Font License 1.1.
Only the Latin part of each is here, as Google Fonts cuts it, so that the game asks no other server for anything.

| File | Family | Weights | By | Licence |
| --- | --- | --- | --- | --- |
| `grenze.woff2` | Grenze | 400 to 600 | The Grenze Project Authors (Omnibus-Type) | `OFL-grenze.txt` |
| `grenze-italic.woff2` | Grenze, italic | 400 | The Grenze Project Authors (Omnibus-Type) | `OFL-grenze.txt` |
| `grenze-gotisch.woff2` | Grenze Gotisch | 400 to 500 | The Grenze Gotisch Project Authors (Omnibus-Type) | `OFL-grenzegotisch.txt` |

The `@font-face` rules stand at the top of the css in `sandbox/index.html`.
Where the letters do not arrive, a serif of the system takes their place, and nothing waits for them.
Always name them with that fallback: `"Grenze", Georgia, serif` and `"Grenze Gotisch", "Grenze", Georgia, serif`.
