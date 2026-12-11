# Script format

Drop the channel's script format here. The pipeline reads this file on every
generation, so replacing its contents changes the next script immediately —
no deploy, no code change.

Leave it empty and the generator falls back to the built-in rules
(`src/server/ai/prompts/script.ts`): 30–40 seconds, 80–100 spoken words, three
hook variants, 5–7 beats, caption plus hashtags, every claim traced to the repo.

## What the model always receives, whatever you write here

- the repo's name, description, summary, stars, forks and topics
- 30–40 second duration, 80–100 spoken words
- three hook variants, each at most 10 words
- a JSON shape it must fill exactly

## What your format controls

Tone, structure, beat count, on-screen text rules, CTA style, the shape of the
caption, and anything else you want enforced. Write it as instructions to the
model, in plain language, and keep the word budget consistent with 30–40
seconds (about 2.5 words per second).

_Placeholder until the real format lands._
