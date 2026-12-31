// 공개 제원의 전장·날개폭·높이에 맞추는 배율 [길이, 폭, 높이]. x는 기수 끝을 고정하고 늘린다(폭은 가운데, 높이는 기준선부터).
// air.js(기체)와 flight/surfaces.js(조종면 표)가 같은 값을 쓴다.
export const FIT = { rafale: [1.0566, 0.966], typhoon: [1.0325, 0.99], j20: [1.0495, 0.996], a10: [0.961, 0.993], mq9: [0.9934, 1, 1.13], kf21: [1, 0.9773], su35: [0.9733, 1], b2: [1, 1, 1.12] }

/** 만들어진 모델 묶음 m을 배율에 맞춘다. nose: 기수 끝 x */
export function fit(id, m, nose) {
  const f = FIT[id]; if (!f) return m
  const [kx, kz, ky = 1] = f, X = (x) => nose - (nose - x) * kx, P = (p) => { if (p) { p[0] = X(p[0]); p[1] *= ky; p[2] *= kz } }
  for (const g of [m.hull, m.glass, m.stores, m.legs]) if (g) {
    const a = g.attributes.position; for (let i = 0; i < a.count; i += 1) { a.setX(i, X(a.getX(i))); if (ky !== 1 && g !== m.legs) a.setY(i, a.getY(i) * ky); a.setZ(i, a.getZ(i) * kz) }
    a.needsUpdate = true; g.boundingBox = null; g.boundingSphere = null; g.computeBoundingSphere()
  }
  for (const q of [...(m.marks ?? []), ...(m.decals ?? []).flatMap((d) => d.at)]) { P(q.p); q.skin?.flat().forEach(P) }
  for (const q of m.nozzles ?? []) P(q); for (const q of m.rails ?? []) P(q); for (const q of m.rotors ?? []) P(q.pos)
  P(m.gunAt); return m
}
