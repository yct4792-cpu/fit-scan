// Synthetic person masks and landmarks for body-check tests. Not a person; geometry only.
export function bodyView({ view = 'front', W = 640, H = 1100, top = 50, span = 1000, chestW = 200, chestD = 150, armsOnChest = false, armsDown = false, second = false, offAngle = false } = {}) {
  const m = new Uint8Array(W * H), cx = W / 2;
  const fill = (f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f(x, y)) m[y * W + x] = 255; };
  const y = f => top + f * span; // f: share of span from the head top
  const shY = y(0.18), hipY = y(0.47), chestY = shY + 0.34 * (hipY - shY);
  const torsoHalf = (view === 'front' ? chestW : chestD) / 2;
  fill((x, yy) => ((x - cx) / (span * 0.055)) ** 2 + ((yy - y(0.065)) / (span * 0.065)) ** 2 <= 1); // head
  fill((x, yy) => yy >= y(0.125) && yy <= shY && Math.abs(x - cx) < span * 0.03); // neck
  fill((x, yy) => yy >= shY && yy <= hipY + span * 0.02 && Math.abs(x - cx) <= torsoHalf); // torso, constant width
  fill((x, yy) => yy >= hipY && yy <= top + span - 1 && Math.abs(x - cx) <= torsoHalf * 0.8 && (view === 'side' || Math.abs(x - cx) > 6)); // legs
  const lm = Array.from({ length: 33 }, () => ({ x: cx, y: y(0.5), visibility: 0.99 }));
  const sDx = view === 'front' ? torsoHalf * 1.05 : (offAngle ? torsoHalf * 0.9 : torsoHalf * 0.15);
  const set = (i, x, yy) => { lm[i] = { x, y: yy, visibility: 0.99 }; };
  set(0, cx, y(0.07)); set(2, cx - 20, y(0.06)); set(5, cx + 20, y(0.06));
  set(11, cx + sDx, shY); set(12, cx - sDx, shY); set(23, cx + sDx * 0.8, hipY); set(24, cx - sDx * 0.8, hipY);
  set(27, cx + 30, y(0.96)); set(28, cx - 30, y(0.96)); set(29, cx + 30, y(0.985)); set(30, cx - 30, y(0.985));
  if (view === 'front') {
    const ax = torsoHalf + (armsDown ? -2 : 40);
    fill((x, yy) => yy >= shY && yy <= y(0.5) && Math.abs(Math.abs(x - cx) - ax - 18) <= 18 && !armsOnChest);
    if (armsOnChest) { set(13, cx + 30, chestY); set(14, cx - 30, chestY); set(15, cx + 10, chestY + 5); set(16, cx - 10, chestY + 5); }
    else { set(13, cx + ax + 18, y(0.33)); set(14, cx - ax - 18, y(0.33)); set(15, cx + ax + 18, y(0.48)); set(16, cx - ax - 18, y(0.48)); }
  } else {
    // arms held forward, clear of the chest outline
    fill((x, yy) => yy >= shY && yy <= shY + 30 && x > cx + torsoHalf + 10 && x < cx + torsoHalf + 200);
    const ex = armsDown ? cx : cx + torsoHalf + 120;
    set(13, ex, armsDown ? chestY : shY + 15); set(14, ex, armsDown ? chestY : shY + 15); set(15, ex + 60, shY + 15); set(16, ex + 60, shY + 15);
  }
  if (second) fill((x, yy) => x < 60 && yy > y(0.3) && yy < y(0.9));
  return { mask: { width: W, height: H, data: m }, lm, poses: second ? 2 : 1 };
}
