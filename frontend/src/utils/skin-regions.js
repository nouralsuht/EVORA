export function mappedAreas(item, mesh) {
  if (!item) return [];
  const lids = [[33, 7, 163, 144, 145, 153, 154, 155, 133], [362, 382, 381, 380, 374, 373, 390, 249, 263]];
  const point = id => [mesh[id].x * 1000, mesh[id].y * 1000];
  if (item.icon === "eyes") {
    if (!mesh) return [];
    // Follow the visible lower lid towards the cheek, keeping the eye itself clear.
    return lids.flatMap(ids => {
      const [cx, cy] = point(ids[4]);
      const [ax, ay] = point(ids[0]);
      const [bx, by] = point(ids[8]);
      const width = Math.hypot(bx-ax, by-ay);
      if (!item.regions.some(([t,l,b,r]) =>
        Math.abs((l+r)/2-cx) < width*.85 && Math.abs((t+b)/2-cy) < width*.75)) return [];
      const dx = mesh[152].x - mesh[10].x;
      const dy = mesh[152].y - mesh[10].y;
      const scale = width / (Math.hypot(dx,dy) || 1);
      const edge = depth => ids.map((id,i) => {
        const [x,y] = point(id);
        const offset = scale * (.055 + depth * Math.sin(Math.PI*i/8));
        return [x+offset*dx,y+offset*dy].join(",");
      });
      return [{points:[...edge(.025),...edge(.23).reverse()].join(" ")}];
    });
  }
  const result = [];
  for (const [t,l,b,r] of item.regions) {
    const cx = (l+r)/2, cy = (t+b)/2;
    if (mesh) {
      const face = [10,109,67,103,54,21,162,127,234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454,356,389,251,284,332,297,338].map(point);
      let inside = false;
      face.forEach(([x,y],i) => {
        const [u,v] = face[(i+1)%face.length];
        if ((y>cy)!==(v>cy) && cx < x+(cy-y)*(u-x)/(v-y)) inside=!inside;
      });
      if (!inside) continue;
      if (item.icon !== "lips" && lids.some(ids => {
        const [x,y] = point(ids[4]);
        const w = Math.abs(point(ids[0])[0]-point(ids[8])[0]);
        return Math.abs(cx-x)<w*.53 && cy>y-w*.48 && cy<y+w*.025;
      })) continue;
    }
    const rx = Math.max(14,(r-l)/2+4), ry = Math.max(14,(b-t)/2+4);
    if (result.some(a => Math.hypot((cx-a.cx)/a.rx,(cy-a.cy)/a.ry)<.85)) continue;
    result.push({cx,cy,rx,ry});
  }
  return result;
}
