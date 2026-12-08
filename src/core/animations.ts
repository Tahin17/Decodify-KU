import Phaser from 'phaser';
import { COSMETIC_SKINS, getAnimKey } from '@/config/cosmetics';
import { TEX } from '@/core/textures';
import type { PlayerSpec } from '@/content/player';

/**
 * Registers animations for all 6 cosmetic hero skins and all cyber enemy types.
 */
export function registerAnimations(scene: Phaser.Scene, spec: PlayerSpec): void {
  // Base alias animations (legacy key safety)
  const baseFrames = (indices: number[]) => indices.map((frame) => ({ key: spec.texture, frame }));
  create(scene, 'player-idle', baseFrames(spec.anims.idle), 3, -1);
  create(scene, 'player-run', baseFrames(spec.anims.run), spec.runFrameRate, -1);
  create(scene, 'player-jump', baseFrames(spec.anims.jump), 1, 0);
  create(scene, 'player-fall', baseFrames(spec.anims.fall), 1, 0);
  create(scene, 'player-hurt', baseFrames(spec.anims.hurt), 1, 0);

  for (const skin of COSMETIC_SKINS) {
    const skinFrames = (indices: number[]) =>
      indices.map((frame) => ({ key: skin.textureKey, frame }));
    create(scene, getAnimKey(skin.id, 'idle'), skinFrames(spec.anims.idle), 3, -1);
    create(scene, getAnimKey(skin.id, 'run'), skinFrames(spec.anims.run), spec.runFrameRate, -1);
    create(scene, getAnimKey(skin.id, 'jump'), skinFrames(spec.anims.jump), 1, 0);
    create(scene, getAnimKey(skin.id, 'fall'), skinFrames(spec.anims.fall), 1, 0);
    create(scene, getAnimKey(skin.id, 'hurt'), skinFrames(spec.anims.hurt), 1, 0);
  }

  create(
    scene,
    'walker-walk',
    [
      { key: TEX.walker, frame: 0 },
      { key: TEX.walker, frame: 1 },
    ],
    6,
    -1,
  );

  create(
    scene,
    'shell-walk',
    [
      { key: TEX.shell, frame: 0 },
      { key: TEX.shell, frame: 1 },
    ],
    6,
    -1,
  );
  create(scene, 'shell-idle', [{ key: TEX.shell, frame: 2 }], 1, 0);
  create(
    scene,
    'shell-spin',
    [
      { key: TEX.shell, frame: 2 },
      { key: TEX.shell, frame: 3 },
    ],
    14,
    -1,
  );

  create(
    scene,
    'hopper-fly',
    [
      { key: TEX.hopper, frame: 0 },
      { key: TEX.hopper, frame: 1 },
    ],
    7,
    -1,
  );

  create(
    scene,
    'spiny-compiled',
    [
      { key: TEX.spiny, frame: 0 },
      { key: TEX.spiny, frame: 1 },
    ],
    6,
    -1,
  );
  create(
    scene,
    'spiny-source',
    [
      { key: TEX.spiny, frame: 2 },
      { key: TEX.spiny, frame: 3 },
    ],
    6,
    -1,
  );
}

function create(
  scene: Phaser.Scene,
  key: string,
  frames: Phaser.Types.Animations.AnimationFrame[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames, frameRate, repeat });
}
