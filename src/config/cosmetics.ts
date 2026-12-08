export type SkinId = 'classic' | 'visor' | 'retro' | 'golden' | 'phantom' | 'overclock';

export interface SkinDef {
  id: SkinId;
  name: string;
  cost: number;
  tagline: string;
  textureKey: string;
  trailTint: number;
  accentColor: string;
  bodyHex: string;
  bodyDarkHex: string;
  trimHex: string;
  shoeHex: string;
}

export const COSMETIC_SKINS: readonly SkinDef[] = [
  {
    id: 'classic',
    name: 'Classic Decoder',
    cost: 0,
    tagline: 'Original hero chassis + amber trail.',
    textureKey: 'hero',
    trailTint: 0xffd166,
    accentColor: '#ffd166',
    bodyHex: '#f7a83c',
    bodyDarkHex: '#d9842a',
    trimHex: '#ef476f',
    shoeHex: '#2c2f3a',
  },
  {
    id: 'visor',
    name: 'Neon Visor',
    cost: 30,
    tagline: 'Stealth cyber suit with AR cyan visor.',
    textureKey: 'hero-visor',
    trailTint: 0x38e8ff,
    accentColor: '#38e8ff',
    bodyHex: '#1f3652',
    bodyDarkHex: '#132236',
    trimHex: '#38e8ff',
    shoeHex: '#0d1826',
  },
  {
    id: 'retro',
    name: 'Retro Jumper',
    cost: 45,
    tagline: 'Red cap + cobalt overalls homage.',
    textureKey: 'hero-retro',
    trailTint: 0xffe066,
    accentColor: '#ff6b6b',
    bodyHex: '#3069d9',
    bodyDarkHex: '#21489e',
    trimHex: '#e63946',
    shoeHex: '#5c3a21',
  },
  {
    id: 'golden',
    name: 'Cipher Gold',
    cost: 75,
    tagline: 'Gilded armor + pixel crown crest.',
    textureKey: 'hero-golden',
    trailTint: 0xffd166,
    accentColor: '#ffd166',
    bodyHex: '#f4c430',
    bodyDarkHex: '#b8860b',
    trimHex: '#fff3b0',
    shoeHex: '#543d08',
  },
  {
    id: 'phantom',
    name: 'Source Phantom',
    cost: 100,
    tagline: 'Wireframe cyan/violet spectral shell.',
    textureKey: 'hero-phantom',
    trailTint: 0x9b72ff,
    accentColor: '#b58bff',
    bodyHex: '#142f48',
    bodyDarkHex: '#1e1640',
    trimHex: '#7ef2d0',
    shoeHex: '#251a4a',
  },
  {
    id: 'overclock',
    name: 'Crimson Overclock',
    cost: 140,
    tagline: 'Obsidian chassis + horned overdrive crest.',
    textureKey: 'hero-overclock',
    trailTint: 0xff3b7f,
    accentColor: '#ff4d7d',
    bodyHex: '#23202d',
    bodyDarkHex: '#15121c',
    trimHex: '#ff2a5f',
    shoeHex: '#4a1020',
  },
];

export const DEFAULT_SKIN_ID: SkinId = 'classic';

export function getSkinDef(skinId: string | undefined): SkinDef {
  return COSMETIC_SKINS.find((skin) => skin.id === skinId) ?? COSMETIC_SKINS[0];
}

export function getAnimKey(skinId: string, state: 'idle' | 'run' | 'jump' | 'fall' | 'hurt'): string {
  const skin = getSkinDef(skinId);
  return `player-${skin.id}-${state}`;
}

export function hasAffordableLockedSkin(coinBank: number, ownedSkins: readonly string[]): boolean {
  return COSMETIC_SKINS.some(
    (skin) => skin.cost > 0 && !ownedSkins.includes(skin.id) && coinBank >= skin.cost,
  );
}
