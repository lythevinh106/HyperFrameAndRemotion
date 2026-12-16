import { registerFont, staticFile } from '@kinetographdev/core';

export const VOX_COLORS = {
  paper: '#e8dcc4',
  cream: '#f4ebd9',
  ink: '#1a1815',
  muted: '#4a453c',
  red: '#c0392b',
  mustard: '#d4a017',
} as const;

export const VOX_FONTS = {
  headline: 'Barlow Condensed',
  body: 'Be Vietnam Pro',
  editorial: 'Merriweather',
  mono: 'JetBrains Mono',
} as const;

let fontsRegistered = false;

export function registerVoxFonts(): void {
  if (fontsRegistered) return;
  fontsRegistered = true;

  registerFont({ family: VOX_FONTS.headline, path: staticFile('fonts/BarlowCondensed-Regular.ttf'), weight: 400 });
  registerFont({ family: VOX_FONTS.headline, path: staticFile('fonts/BarlowCondensed-Bold.ttf'), weight: 700 });
  registerFont({ family: VOX_FONTS.headline, path: staticFile('fonts/BarlowCondensed-ExtraBold.ttf'), weight: 800 });
  registerFont({
    family: VOX_FONTS.headline,
    path: staticFile('fonts/BarlowCondensed-ExtraBoldItalic.ttf'),
    weight: 800,
    style: 'italic',
  });

  registerFont({ family: VOX_FONTS.body, path: staticFile('fonts/BeVietnamPro-Regular.ttf'), weight: 400 });
  registerFont({ family: VOX_FONTS.body, path: staticFile('fonts/BeVietnamPro-SemiBold.ttf'), weight: 600 });
  registerFont({ family: VOX_FONTS.body, path: staticFile('fonts/BeVietnamPro-Bold.ttf'), weight: 700 });
  registerFont({ family: VOX_FONTS.body, path: staticFile('fonts/BeVietnamPro-ExtraBold.ttf'), weight: 800 });

  registerFont({ family: VOX_FONTS.editorial, path: staticFile('fonts/Merriweather-Regular.ttf'), weight: 400 });
  registerFont({ family: VOX_FONTS.editorial, path: staticFile('fonts/Merriweather-Bold.ttf'), weight: 700 });

  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-Regular.ttf'), weight: 400 });
  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-Bold.ttf'), weight: 700 });
  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-Black.ttf'), weight: 900 });
  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-Italic.ttf'), weight: 400, style: 'italic' });
  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-SemiBoldItalic.ttf'), weight: 600, style: 'italic' });
  registerFont({ family: 'Playfair Display', path: staticFile('fonts/PlayfairDisplay-BoldItalic.ttf'), weight: 700, style: 'italic' });

  registerFont({ family: VOX_FONTS.mono, path: staticFile('fonts/JetBrainsMono-Regular.ttf'), weight: 400 });
}

export function stepped(frame: number, hold = 3): number {
  return Math.floor(frame / hold) * hold;
}
