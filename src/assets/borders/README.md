# Custom token borders

Drop your own border images in this folder and they show up automatically in the Token panel
(after `npm run dev` restarts or the next build/deploy).

- **Format**: PNG or WebP, square, with a **transparent centre** where the portrait shows through.
  1024×1024 px is ideal because tokens export at 1024 px.
- **Fit**: centre the ring and let its outer edge reach about 99% of the image (≈ 508 px from the
  centre on a 1024 px image), like the built-in borders. Extra empty margin makes the frame look smaller.
- **Name**: the file name becomes the label, e.g. `dragon-gold.png` → "Dragon Gold".
- **Portrait size**: by default the portrait fills 88% of the token radius under the frame.
  If your frame is thicker or thinner, add `_inner-NN` to the file name, where NN is the
  percentage, e.g. `dragon-gold_inner-80.png`.
- **Shape**: the portrait is clipped with the shape selected in the panel (circle, square or
  hexagon), so pick the shape that matches your frame.

`sample-bronze-ring_inner-90.png` is a simple example; delete it whenever you like.
Only add images you made yourself or have a licence to use.
