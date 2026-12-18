# Self-hosted fonts

All families are licensed under the SIL Open Font License 1.1 (licence texts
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

## Atelier redesign fonts (added 2026-12-18, U0)

The app now uses **Fraunces** (headings, logo) and **Manrope** (body). Same
source and method as above (Fontsource variable `wght` subsets), downloaded
2026-12-18. Licences: `OFL-Fraunces.txt`, `OFL-Manrope.txt`. The Inter and
Cormorant Garamond files above are no longer referenced; removing them is part
of the U7 cleanup, which needs approval.

| File | Family | Subset | SHA-256 |
|---|---|---|---|
| `fraunces-latin-wght-normal.woff2` | Fraunces, weights 100–900 | latin | 0c1f61f79bbc1ee1676e9e84cc062066b4ec64ed48d29b9a18526da5aeab245b |
| `fraunces-latin-ext-wght-normal.woff2` | Fraunces, weights 100–900 | latin-ext | 48268965c73614e0dfae35291c980d1eadd4ad106058ba6541da2eeec8212949 |
| `fraunces-latin-wght-italic.woff2` | Fraunces italic, weights 100–900 | latin | 456a3666790fdb1d4eab559d7d1c8b9a17a35a33d00c25c616becc59eee04b98 |
| `manrope-latin-wght-normal.woff2` | Manrope, weights 200–800 | latin | 8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e |
| `manrope-latin-ext-wght-normal.woff2` | Manrope, weights 200–800 | latin-ext | 2f7335119075b2079f1d882530bbc18728461612bf90743203d73a74a48f4d9b |

Model photo `src/assets/model.jpg`: Unsplash photo `1507003211169-0a1dd7228f2d`
(Unsplash licence, free to use), 900 px wide, downloaded 2026-12-18.
