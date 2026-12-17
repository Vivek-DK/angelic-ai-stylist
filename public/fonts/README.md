# Self-hosted fonts

Both families are licensed under the SIL Open Font License 1.1 (licence texts
in this folder). Files are the variable-weight `woff2` subsets published by
Fontsource (built from Google Fonts sources), downloaded 2026-11-26.

| File | Family | Subset | SHA-256 |
|---|---|---|---|
| `inter-latin-wght-normal.woff2` | Inter (v20), weights 100–900 | latin | 3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62 |
| `inter-latin-ext-wght-normal.woff2` | Inter (v20), weights 100–900 | latin-ext | 34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956 |
| `cormorant-garamond-latin-wght-normal.woff2` | Cormorant Garamond (v21), weights 300–700 | latin | d80df8ff5aecd299a61549f9e29ab1ed0b9b05f4ea71d50fe978e07d5240b235 |
| `cormorant-garamond-latin-ext-wght-normal.woff2` | Cormorant Garamond (v21), weights 300–700 | latin-ext | cfa9a397d86f66c5c51775a2500a712d5f632a04f0c5eca6930dfaf612d4566d |
| `cormorant-garamond-latin-wght-italic.woff2` | Cormorant Garamond italic (v21), weights 300–700 | latin | 6f2f5c3b1abc3d0bb035a927f66a90ca873f94fc31c4966c8d024142c2036e55 |

Sources: `https://cdn.jsdelivr.net/fontsource/fonts/<family>:vf@latest/<subset>-wght-<style>.woff2`;
licences from `https://github.com/google/fonts/tree/main/ofl/{inter,cormorantgaramond}`.
`@font-face` rules: `src/styles/tokens.css`.
