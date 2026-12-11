# AI-UGC actor — "Mira" (working name)

A reusable, wholly fictional AI actor for RepoReel's UGC-format videos. Designed with the
`generating-ai-actors` skill so the same face can be carried into every image and video.

## Casting

- **Who:** East Asian woman, mid-twenties, slim build. Adult, invented, non-identifiable.
- **Face:** heart-shaped, soft tapered jaw, subtle chin dimple.
- **Cheekbones:** soft and low, faint natural flush.
- **Eyes:** almond, slightly upturned, deep mahogany brown.
- **Eyebrows:** dark, softly rounded, natural.
- **Nose:** small, slightly upturned.
- **Mouth:** full and even, soft Cupid's bow, lips slightly parted at rest.
- **Skin:** naturally dewy light-olive with fine visible texture; faint freckles across the nose.
- **Hair:** jet black, loose slightly messy low bun, face-framing strands.
- **Glasses:** thin round tortoiseshell wire frames.
- **Makeup:** everyday concealer, mascara, sheer rose lip tint.
- **Distinguishing:** small silver hoop earrings; freckles.
- **Wardrobe:** oatmeal oversized knit cardigan over a high round-neck charcoal T-shirt, a tiny
  embroidered code-bracket pin, a dark smartwatch. Closed neckline.

## Set

Home-office desk with two matte monitors — one showing a TypeScript editor, one a terminal running
a local dev server — a compact mechanical keyboard, a small monstera in a terracotta pot, a ceramic
mug, a stack of AI and JavaScript books, a whiteboard with a hand-drawn neural-network sketch.
Cream, charcoal, muted green and warm wood. Soft neutral daylight from a window on her left.

## Shot

Phone front-camera self-portrait; head and shoulders fill the frame at arm's length; slightly tilted,
not quite centred; looking into the lens; hands empty; small-sensor grain, real skin, no retouching;
24mm-equivalent phone lens, no beauty filter.

## Generation prompt

> A wholly fictional, non-identifiable person — not a real or public figure, and not resembling any
> actual individual. A woman in her mid-twenties of East Asian descent, slim build, heart-shaped face
> with a soft tapered jaw and a subtle chin dimple, soft low cheekbones with a faint natural flush,
> almond-shaped slightly upturned deep mahogany-brown eyes, softly rounded dark eyebrows, a small
> slightly upturned nose, a full evenly shaped mouth with a soft Cupid's bow and lips slightly parted
> at rest, naturally dewy light-olive skin with visible fine texture and faint freckles across the
> nose, jet-black hair in a loose slightly messy low bun with a few face-framing strands, thin round
> tortoiseshell wire-frame glasses, everyday concealer and mascara with a sheer rose lip tint, a small
> silver hoop earring in each ear. She wears an oatmeal oversized knit cardigan over a high round-neck
> charcoal T-shirt with a tiny embroidered code-bracket pin on the cardigan, a dark smartwatch on her
> left wrist, seated at a home-office desk. Behind her: two matte monitors — one showing a TypeScript
> editor, the other a terminal with a running local dev server — a compact mechanical keyboard, a
> small monstera in a terracotta pot, a ceramic mug, a stack of AI and JavaScript books, a whiteboard
> with a hand-drawn neural-network sketch; cream, charcoal, muted green and warm wood tones; soft
> neutral daylight from a window on her left, ordinary daylight colour with no warm tint. A
> self-portrait on a phone's front camera: head and shoulders fill the frame at arm's length, framing
> slightly tilted and not quite centred, looking directly into the lens with her face turned toward
> it, hands empty, small-sensor grain, real skin texture, no retouching, the subject sharp and the
> background falling away naturally, 24mm-equivalent phone lens, no beauty filter.

## Usage

- Generate once at `3:4`, `1k` with any text-to-image tool, then reuse that reference image for every
  UGC shot so the face stays consistent.
- For video, pass the generated still as the start frame / reference image to any image-to-video tool.
- Keep the neckline high and the outfit closed in every variation.

## Status

Brief ready. Nothing has been generated yet — no image provider is configured in this environment.
Run the prompt above with any text-to-image tool and keep the resulting reference image for the
UGC series.
