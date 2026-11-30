export function ffx_start_lives() { return 9; }
export function ffx_star_rating(lives_left, service_total) {
  const L = lives_left >>> 0;
  const s = service_total | 0;
  if (L >= 7 && s >= 115) return 3;
  if (L >= 4 || s >= 60) return 2;
  return 1;
}
