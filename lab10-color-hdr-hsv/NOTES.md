# Lab 10 - Notes and observations

## TODO 1 - Light addition
Two identical `PointLight`s (intensity 12, decay 2) sit at x = -1.2 and x = +1.2, 2.5 above the white floor. The probe reads the pixel on the floor exactly between them.

Light is additive in linear space: the radiance at the probe is the sum of both contributions,

    L = sum_i  albedo/pi * I_i * cos(theta_i) / d_i^2

With one light the probe reads about 0.47 (linear, right view: rgb 120); with both it reads about 0.93 (rgb 237), so the combined lighting is clearly stronger (toggle *PointLight A/B on* and watch the probe). Because 0.93 is still below 1.0, nothing is clipped: the flat white floor and the white grey steps keep their gradient and detail.

### ColorManagement.enabled
- **enabled (default):** `Color.setHex(0xd03030)` is read as an sRGB colour and converted to linear before lighting. Output is converted back to sRGB, so the red sphere looks like the colour we typed.
- **disabled:** the hex values are used directly as linear values. After the sRGB output encoding every colour becomes lighter and less saturated (the red looks pinkish, the dark background turns grey, the grey steps all look very light).

### SRGBColorSpace vs LinearSRGBColorSpace (split screen, preset *sRGB | Linear*)
- **Left, SRGBColorSpace:** the linear lighting result is encoded with the sRGB curve, which is what the monitor expects. Gradients look natural and the falloff around the lights is smooth.
- **Right, LinearSRGBColorSpace:** the linear values are sent to the screen without encoding. The monitor applies its own gamma, so the image is too dark and contrasty: mid-tones get crushed, the light falloff looks harsh, and the overlap is less visible. Lighting must be done in linear space but the output must be sRGB.

## TODO 2 - Tone mapping for HDR
Boost *intensity A* to around 250. The floor under light A now has linear values far above 1.0.

| Method | What happens in the bright area |
|--------|----------------------------------|
| **None** | Everything above 1.0 is clipped to pure white. The floor, the white box and the grey steps all become the same flat white, and the falloff disappears into a big burned-out spot. |
| **Reinhard** (`x / (1 + x)`) | Never reaches 1.0, so bright areas keep a gradient and the steps stay distinguishable. The whole image looks flatter and a bit greyish and desaturated, and the mid-tones are darker. |
| **ACESFilmic** | Film-like S-curve: deep blacks, more contrast and saturation than Reinhard, and a soft roll-off into white. Very bright areas still compress smoothly, but the highlights reach white sooner than Reinhard. Looks the most "photographic". |

`toneMappingExposure` scales the input before the curve: lower values (0.3 to 0.5) bring back detail in the burned-out area, higher values brighten the dark parts. With **None** the exposure has no effect, because no tone mapping curve is applied.

## TODO 3 - HSV colour picker
`hsvToRgb(h, s, v)` is implemented by hand:

    C = V * S                     (chroma)
    H' = H / 60                   (which of the 6 sectors)
    X = C * (1 - |H' mod 2 - 1|)
    (r1, g1, b1) = (C,X,0) (X,C,0) (0,C,X) (0,X,C) (X,0,C) (C,0,X)  for sectors 0..5
    m = V - C
    (r, g, b) = (r1 + m, g1 + m, b1 + m)

The result is treated as an sRGB colour (`color.setRGB(r, g, b, THREE.SRGBColorSpace)`), so it matches what a normal colour picker shows. Example: HSV(200, 0.8, 0.9) gives #2ea8e6.

Observations:
- **H** moves around the colour wheel: 0 red, 60 yellow, 120 green, 180 cyan, 240 blue, 300 magenta.
- **S = 0** gives grey for every hue; increasing S makes the colour more vivid.
- **V = 0** is always black, whatever H and S are; V = 1 with S = 0 is white.
