# news-image-20261204

[![make.fun · news-image-20261204](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/Wiki100/news-image-20261204/rank.svg)](https://make.fun/bounty/news-image-20261204/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/Wiki100/news-image-20261204/reward.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)

**The World in One Day — Friday 4 December 2026.** One image summing up
4 December 2026's world news as a newspaper front page: deadly Russian
strikes on Kyiv, the blast at Russia's Sarov nuclear arms centre, the US
shedding 6,000 jobs in November, Bitcoin's slide on quantum-computing fears,
India and Russia's $100bn trade goal — 41 verified stories in all, each with
its dated source.

![The World in One Day — 4 December 2026](entry.png)

## The image

`entry.png` is 1024×1024 PNG (211,962 bytes). Every headline, deck and number
on the page was rendered as crisp text with PIL — nothing in the image is
garbled AI text. The front page carries a lead story (Kyiv), two second
stories (Sarov, US jobs), a numbered index of 41 stories in three columns
(World / Markets & Tech / Sport & Science), and a "day in numbers" strip.
Every story on the page is verified against a dated source in
[SOURCES.md](SOURCES.md).

## How it runs

`main.ts` (Node 22, standard library only) copies `entry.png` to the output
directory (creating it when needed), verifies the copy byte for byte, and
prints any gate limit the picture is past (file size, pixel dimensions, PNG
integrity) on stderr:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

It runs twice with identical bytes: the program only copies a fixed file.

## Bounty

- Competition: [news-image-20261204](https://make.fun/bounty/news-image-20261204)
- Prize: $100 total, 50 places (1st $20, 2nd $12, 3rd $6, 4th–10th $2, 11th–50th $1.20) — USDC on Solana
- Entries close: 6 December 2026, 08:00 CST (2026-12-06T00:00:00Z)
- Result due: within ~1 day of the deadline
