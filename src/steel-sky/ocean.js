// 바다: 거스트너 파도 8개, 픽셀 단위 법선, 사진 하늘 반사 + 평면 반사, 얕은 바다색, 해안 거품, 함정 항적.
// 기법 참고(코드는 새로 작성): MengTo '3D Ultra Realistic Water'(파장 0.63배씩 줄이기, 픽셀 크기에 따라 파도 지우기, 야코비안 거품)
// https://www.ui-skills.com/skills/mengto/3d-ultra-realistic-water , 평면 반사는 three.js Reflector 예제(MIT)의 방식.
import * as THREE from 'three'

export const SEA = 14 // 항적을 그리는 배의 수
const WAVES = Array.from({ length: 8 }, (_, i) => {
  const L = 92 * 0.62 ** i, a = 0.62 * 0.6 ** i, dir = 0.5 + Math.sin(i * 2.4) * (0.35 + i * 0.09)
  const k = Math.PI * 2 / L
  return { k, a, w: Math.sqrt(9.81 * k), x: Math.cos(dir), z: Math.sin(dir), L }
})
/** 배를 띄우는 파도 높이(화면용) */
export function swell(x, z, t, sea = 1) { let y = 0; for (let i = 0; i < 4; i += 1) { const w = WAVES[i]; y += w.a * sea * Math.cos(w.k * (w.x * x + w.z * z) - w.w * t) } return y }

/** 사진 하늘(위쪽 반구). 지평선은 안개색에 녹인다 */
export function skyDome(sky, tex, fold = 0) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: { value: tex }, g: { value: sky.gain }, f: { value: new THREE.Color(sky.fog) }, s: { value: sky.sun }, sc: { value: new THREE.Color(sky.sunCol) }, fo: { value: fold } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform sampler2D t; uniform float g,fo; uniform vec3 f,s,sc; varying vec3 d;
      void main(){ vec3 n=normalize(d); float u=atan(n.z,n.x)/6.2831853+.5; if(fo>0.){ float q=fract(u-fo); u=fo+min(q,1.-q); } float e=asin(clamp(n.y,-1.,1.))/1.5707963;
      vec3 c=textureLod(t,vec2(u,clamp(e,.004,1.)),0.).rgb*g; c=mix(f,c,smoothstep(-.005,.085,e));
      float m=max(dot(n,s),0.); c+=sc*(pow(m,900.)*6.+pow(m,24.)*.16); gl_FragColor=vec4(c,1.); }`,
  }))
  dome.frustumCulled = false
  dome.renderOrder = -10
  return dome
}

export function buildOcean({ renderer, scene, map, sky, skyTex, high, zoneU, zoneC, zoneA, sea = 1 }) {
  // 원점 둘레로 갈수록 성겨지는 동심원 그물
  const R = high ? 190 : 110, S = high ? 288 : 144, pos = new Float32Array((R * S + 1) * 3), idx = []
  for (let i = 0; i < R; i += 1) { const r = 11 * (Math.exp((high ? 0.0355 : 0.0615) * (i + 1)) - 1); for (let j = 0; j < S; j += 1) { const a = j / S * Math.PI * 2, k = (i * S + j + 1) * 3; pos[k] = Math.cos(a) * r; pos[k + 2] = Math.sin(a) * r } }
  for (let j = 0; j < S; j += 1) idx.push(0, (j + 1) % S + 1, j + 1)
  for (let i = 0; i < R - 1; i += 1) for (let j = 0; j < S; j += 1) { const a = i * S + j + 1, b = i * S + (j + 1) % S + 1; idx.push(a, b, a + S, b, b + S, a + S) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx)
  // 수심표(반 해상도, 반정밀도)
  const n = Math.floor(map.n / 2), half = new Uint16Array(n * n)
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) half[j * n + i] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(20, map.h[j * 2 * map.n + i * 2])))
  const depth = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType); depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true
  const rt = high ? new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }) : null
  const L = new THREE.Color(sky.sunCol)
  const warm = sky.id === 'fire'
  const u = {
    uT: { value: 0 }, uO: { value: new THREE.Vector2() }, uSky: { value: skyTex }, uG: { value: sky.gain }, uFog: { value: new THREE.Color(sky.fog) }, uDen: { value: sky.dens }, uSun: { value: sky.sun }, uSunC: { value: new THREE.Vector3(L.r, L.g, L.b) }, uSunI: { value: sky.sunI }, uSea: { value: sea },
    uDep: { value: depth }, uE: { value: map.ext }, uRef: { value: rt?.texture ?? null }, uRM: { value: new THREE.Matrix4() }, uZ: zoneU, uZC: zoneC, uZA: zoneA,
    uDeep: { value: new THREE.Color(...(warm ? [0.016, 0.034, 0.045] : [0.008, 0.042, 0.06])) }, uShal: { value: new THREE.Color(...(warm ? [0.09, 0.16, 0.14] : [0.05, 0.24, 0.22])) },
    uS: { value: Array.from({ length: SEA }, () => new THREE.Vector4(1e6, 0, 0, 0)) }, uS2: { value: Array.from({ length: SEA }, () => new THREE.Vector4(1, 1, 0, 0)) }, uSn: { value: 0 }, uFo: { value: sky.fold ?? 0 }, uDay: { value: warm ? 0.62 : 1 },
  }
  const wv = WAVES.map((w, i) => `W(${w.k.toFixed(5)},${w.a.toFixed(5)},${w.w.toFixed(5)},${'('+w.x.toFixed(4)+')'},${'('+w.z.toFixed(4)+')'},${w.L.toFixed(3)},${i})`).join('\n')
  const mat = new THREE.ShaderMaterial({
    uniforms: u, defines: high ? { MIRROR: 1 } : {},
    vertexShader: `uniform float uT,uSea,uE; uniform vec2 uO; uniform sampler2D uDep; varying vec3 vP; varying vec2 vB; varying float vD;
      float dep(vec2 p){ vec2 q=(p+uE)/(2.*uE); vec2 e=step(vec2(0.),q)*step(q,vec2(1.)); return mix(-30.,textureLod(uDep,clamp(q,0.,1.),0.).r,e.x*e.y); }
      void main(){ vec2 b=position.xz+uO; vB=b; float d=dep(b); vD=d; float sh=uSea*(.12+.88*(1.-smoothstep(-16.,-1.,d))); float foot=length(position.xz)*.0185; vec3 p=vec3(b.x,0.,b.y);
       #define W(KK,AA,WW,DX,DZ,LL,II) { float f=KK*(DX*b.x+DZ*b.y)-WW*uT; float m=(1.-smoothstep(.18*LL,.5*LL,foot))*AA*sh; p.y+=m*cos(f); p.x-=m*.75*DX*sin(f); p.z-=m*.75*DZ*sin(f); }
       ${wv}
       #undef W
       vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `#include <common>
      uniform float uFo,uT,uG,uDen,uSunI,uSea,uE,uZA,uDay; uniform sampler2D uSky,uDep,uRef; uniform vec3 uFog,uSun,uSunC,uDeep,uShal,uZC[5]; uniform vec4 uZ[5]; uniform mat4 uRM; uniform vec4 uS[${SEA}],uS2[${SEA}]; uniform int uSn;
      varying vec3 vP; varying vec2 vB; varying float vD;
      float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      vec3 nd(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f),du=6.*f*(1.-f); float a=hh(i),b=hh(i+vec2(1,0)),c=hh(i+vec2(0,1)),d=hh(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
      vec3 skyc(vec3 n){ float a=atan(n.z,n.x)/6.2831853+.5; if(uFo>0.){ float q=fract(a-uFo); a=uFo+min(q,1.-q); } float e=asin(clamp(n.y,-1.,1.))/1.5707963; vec3 c=textureLod(uSky,vec2(a,clamp(e,.004,1.)),0.).rgb*uG; return mix(uFog,c,smoothstep(-.005,.085,e)); }
      float cell(vec2 p){ vec2 i=floor(p),f=fract(p); float m=1.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec2 o=vec2(hh(i+g),hh(i+g+7.7)); o=.5+.4*sin(uT*.7+6.28*o); m=min(m,length(g+o-f)); } return m; }
      void main(){
       vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float foot=dist*.0011/max(.12,V.y); vec2 b=vB;
       float sh=uSea*(.12+.88*(1.-smoothstep(-16.,-1.,vD))); vec3 dx=vec3(1.,0.,0.),dz=vec3(0.,0.,1.); float J=0.;
       #define W(KK,AA,WW,DX,DZ,LL,II) { float f=KK*(DX*b.x+DZ*b.y)-WW*uT; float m=(1.-smoothstep(.18*LL,.5*LL,foot))*AA*sh*KK; float sf=sin(f),cf=cos(f); dx+=vec3(-.75*m*DX*DX*cf,-m*DX*sf,-.75*m*DX*DZ*cf); dz+=vec3(-.75*m*DX*DZ*cf,-m*DZ*sf,-.75*m*DZ*DZ*cf); }
       ${wv}
       #undef W
       J=dx.x*dz.z-dx.z*dz.x; vec3 N=normalize(cross(dz,dx));
       // 잔물결: 거리에 따라 사라지는 네 겹의 잡음
       vec2 g=vec2(0.); float w1=uT*.9; mat2 rm=mat2(.8,.6,-.6,.8); vec2 q=b; float amp=.105*(.6+.4*uSea);
       for(int i=0;i<4;i++){ float fr=.42*pow(2.1,float(i)); float fade=1.-smoothstep(.12/fr,.55/fr,foot); q=rm*q; vec3 n=nd(q*fr+vec2(w1*(.6+.25*float(i)),-w1*.4)); g+=n.yz*amp*fade*(1.-.12*float(i)); }
       float gust=nn(b*.0045+uT*.012)*.6+nn(b*.014-uT*.02)*.4; g*=.45+1.1*gust; N=normalize(N+vec3(-g.x,0.,-g.y));
       float dN=max(dot(N,V),0.); float rough=clamp(foot*.35,0.,.5); float F=.02+.98*pow(1.-max(dN,.06+rough*.12),5.);
       vec3 Rv=reflect(-V,N); Rv.y=abs(Rv.y)+.012+rough*.09; Rv=normalize(Rv); vec3 refl=min(skyc(Rv),vec3(1.5));
       #ifdef MIRROR
        vec4 c4=uRM*vec4(vP.x,0.,vP.z,1.); vec2 uvr=c4.xy/c4.w+N.xz*(.035+.05*(1.-smoothstep(40.,400.,dist))); vec4 mir=texture2D(uRef,clamp(uvr,.002,.998)); refl=mix(refl,min(mir.rgb,vec3(3.)),clamp(mir.a,0.,1.));
       #endif
       float dl=max(uSun.y,0.); float dp=max(0.,-vD+.35*nn(b*.1)); vec3 body=mix(uShal*1.5,uShal,smoothstep(0.,3.,dp)); body=mix(body,uDeep,smoothstep(1.,15.,dp)); body*=(.55+dl*1.1)*uDay*uSunI*.27;
       float sss=pow(max(dot(-V,normalize(uSun+vec3(0.,-.15,0.))),0.),3.)*smoothstep(-.1,.9,vP.y); body+=uShal*sss*.9*uSunI*.2; body+=uShal*.16*max(0.,vP.y)*uDay;
       vec3 c=mix(body,refl,F*(1.-rough*.35));
       float rl=max(dot(reflect(-V,N),uSun),0.); c+=uSunC*uSunI*(pow(rl,1100.)*9.*(1.-rough)+pow(rl,140.)*.5+pow(rl,18.)*.02)*(.2+.8*F);
       // 거품: 부서지는 물마루, 해안선으로 밀려오는 띠, 항적
       vec2 fw=b+vec2(nn(b*.7+uT*.2),nn(b*.7+9.-uT*.17))*1.5; 
       #ifdef MIRROR
        float lace=smoothstep(.22,.62,cell(fw*.55)); float lace2=smoothstep(.2,.7,cell(fw*1.7+4.));
       #else
        float lace=smoothstep(.3,.7,nn(fw*1.1)),lace2=nn(fw*3.3);
       #endif
        float fz=nn(fw*2.6)*.55+nn(fw*7.)*.45; float tex=mix(clamp(lace*.42+lace2*.34+fz*.62-.12,0.,1.),.55,smoothstep(150.,520.,dist));
       float cap=(1.-smoothstep(.36,.62,J))*smoothstep(.45,.8,gust)*uSea; float foam=cap*tex*.9;
       float shore=smoothstep(-3.4,.05,vD); float ph=vD*2.1+uT*.55+nn(b*.05)*5.; float band=pow(.5+.5*sin(ph),5.)*smoothstep(-3.2,-.6,vD); foam=max(foam,(band*.85+smoothstep(-.55,.1,vD))*(.35+.9*tex)*step(-20.,vD)*shore);
       for(int i=0;i<${SEA};i++){ if(i>=uSn) break; vec4 s=uS[i],s2=uS2[i]; vec2 d=b-s.xy; float cs=cos(s.z),sn=sin(s.z); vec2 l=vec2(d.x*cs+d.y*sn,-d.x*sn+d.y*cs); float v=s.w,Le=s2.x*.5,B=s2.y*.5; if(abs(l.y)>Le*2.4+40.||l.x>Le+20.||l.x<-Le-v*46.) continue;
        float ay=abs(l.y), back=max(0.,Le-l.x), aft=max(0.,-Le*.92-l.x); float k=clamp(v/9.,0.,1.4); float wob=(nn(b*.09)-.5)*3.;
        float hull=B*pow(clamp(1.-max(0.,(l.x)/Le),0.,1.),.55); hull*=smoothstep(-Le*1.02,-Le*.9,l.x);
        float side=smoothstep(2.6+back*.012,0.,abs(ay-hull-.6))*step(-Le,l.x)*(.35+.65*smoothstep(Le*.2,Le,l.x));
        float turb=smoothstep(B*(.95+aft*.006)+wob+aft*.022,B*.2,ay)*step(l.x,-Le*.86)*exp(-aft/(26.+v*14.));
        float arm=ay-B*.5-back*.31+wob*.7; float kel=exp(-arm*arm/(5.+back*.05))*exp(-back/(30.+v*11.))*smoothstep(0.,Le*.3,back);
        foam=max(foam,k*(side*.85+turb*1.05+kel*.6)*(.3+.95*tex)); c+=uShal*turb*k*.35*uDay; }
       foam=clamp(foam,0.,.96); vec3 fc=(vec3(.62,.66,.68)*uDay+uSunC*.12)*(.42+.5*dl*uSunI*.55); c=mix(c,fc,foam);
       vec3 zc=vec3(0.); float za=0.; for(int i=0;i<5;i++){ float ql=length(b-uZ[i].xy); float e=max(1.3,fwidth(ql)*1.5); float ll=1.-smoothstep(e*.6,e*1.4,abs(ql-uZ[i].z)); za=max(za,ll); zc=mix(zc,uZC[i],step(.001,ll)); } c=mix(c,zc,za*uZA*.7);
       float fg=1.-exp(-dist*dist*uDen*uDen); vec3 hz=mix(uFog,skyc(normalize(vec3(-V.x,.02,-V.z))),.35); c=mix(c,hz,fg);
       float al=(1.-smoothstep(-.32,.12,vD)); gl_FragColor=vec4(c,mix(1.,.0,1.-al)); if(gl_FragColor.a<.02) discard;
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: true,
  })
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1
  scene.add(mesh)

  const mc = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q4 = new THREE.Vector4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  const tmp = new THREE.Vector3(), look = new THREE.Vector3()
  return {
    mesh, u,
    /** 배 목록: [{x,z,h,v,len,beam}] */
    ships(list) { const m = Math.min(SEA, list.length); u.uSn.value = m; for (let i = 0; i < m; i += 1) { const s = list[i]; u.uS.value[i].set(s.x, s.z, s.h, s.v); u.uS2.value[i].set(s.len, s.beam, 0, 0) } },
    /** 물에 비친 모습: 카메라를 수면 아래로 뒤집어 한 번 더 그린다 */
    mirror(cam, hide, w, h) {
      if (!rt || cam.position.y > 900) return
      const W = Math.max(8, Math.round(w * 0.45)), H = Math.max(8, Math.round(h * 0.45)); if (rt.width !== W || rt.height !== H) rt.setSize(W, H)
      cam.updateMatrixWorld()
      const y = cam.position.y
      mc.position.set(cam.position.x, -y, cam.position.z)
      look.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position); look.y = -look.y
      mc.up.set(0, 1, 0).applyQuaternion(cam.quaternion); mc.up.y = -mc.up.y
      mc.up.negate(); mc.lookAt(look)
      mc.projectionMatrix.copy(cam.projectionMatrix); mc.updateMatrixWorld()
      u.uRM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse)
      // 수면 아래는 잘라 낸다(가까운 면을 수면에 맞춘 투영)
      plane.set(tmp.set(0, 1, 0), 0.1).applyMatrix4(mc.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      const e = mc.projectionMatrix.elements; q4.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q4)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w
      const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false }); mesh.visible = false
      const sh = renderer.shadowMap.autoUpdate, old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), tm = renderer.toneMapping
      renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(null)
      renderer.setClearColor(old, oa); renderer.shadowMap.autoUpdate = sh; renderer.toneMapping = tm
      hide.forEach((o, i) => { o.visible = vis[i] }); mesh.visible = true
    },
    frame(cam, t) { const g = 8; u.uO.value.set(Math.round(cam.position.x / g) * g, Math.round(cam.position.z / g) * g); u.uT.value = t },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); depth.dispose(); rt?.dispose() },
  }
}
