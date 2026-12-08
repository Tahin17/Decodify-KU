export interface SafePoint {
  x: number;
  y: number;
}

export interface SafeGroundParams {
  playerX: number;
  playerY: number;
  playerBottom: number;
  playerHalfW: number;
  grounded: boolean;
  onDynamicSupport: boolean;
  tileSize: number;
  isSolidAt: (px: number, py: number) => boolean;
  isHazardAt: (px: number, py: number) => boolean;
}

/**
 * Computes a safe static solid ground respawn point if (and only if) the player
 * is standing safely on static terrain away from spikes/hazards.
 *
 * Insets away from cliff edges so respawning never drops the player straight
 * back into an adjacent pit. Returns `null` when airborne, on dynamic/moving
 * supports, or near tile hazards.
 */
export function computeSafeGroundPoint(params: SafeGroundParams): SafePoint | null {
  const {
    playerX,
    playerY,
    playerBottom,
    playerHalfW,
    grounded,
    onDynamicSupport,
    tileSize,
    isSolidAt,
    isHazardAt,
  } = params;

  if (!grounded || onDynamicSupport) return null;

  const footY = playerBottom + 4;
  if (!isSolidAt(playerX, footY)) return null;

  // Reject if touching or overlapping a spike/spring tile around the player body.
  const probeXs = [playerX, playerX - playerHalfW - 2, playerX + playerHalfW + 2];
  for (const px of probeXs) {
    if (isHazardAt(px, playerY) || isHazardAt(px, playerBottom - 4)) {
      return null;
    }
  }

  const col = Math.floor(playerX / tileSize);
  const tileLeft = col * tileSize;
  const tileRight = tileLeft + tileSize;
  const tileMidX = tileLeft + tileSize * 0.5;
  const edgeMargin = playerHalfW + 6;

  const hasLeftSupport = isSolidAt(playerX - tileSize * 0.55, footY);
  const hasRightSupport = isSolidAt(playerX + tileSize * 0.55, footY);

  let safeX = playerX;
  if (!hasLeftSupport && !hasRightSupport) {
    safeX = tileMidX;
  } else if (!hasLeftSupport) {
    safeX = Math.max(playerX, tileLeft + edgeMargin);
  } else if (!hasRightSupport) {
    safeX = Math.min(playerX, tileRight - edgeMargin);
  }

  if (!isSolidAt(safeX, footY) || isHazardAt(safeX, playerY)) {
    safeX = tileMidX;
  }

  return { x: safeX, y: playerY };
}
