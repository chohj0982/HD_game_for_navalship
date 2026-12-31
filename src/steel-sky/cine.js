// 화면 마무리: 틈새 그늘(깊이로 계산), 햇살 줄기, 대기에 번지는 빛, 색 보정과 선명도
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
const quad = (fs, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }))
const POS = `uniform sampler2D tDepth; uniform mat4 iP;
vec3 at(vec2 u){ float d=texture2D(tDepth,u).x; vec4 p=iP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`

/** 하늘별 색: 그림자, 밝은 곳, 채도, 대비, 햇살 세기 */
export const LOOKS = {
  field: { lo: [0.985, 1.0, 1.025], hi: [1.02, 1.005, 0.975], sat: 1.08, con: 1.07, ray: 0.5, haze: 0.55 },
  fire: { lo: [0.97, 0.985, 1.05], hi: [1.045, 1.0, 0.95], sat: 1.06, con: 1.08, ray: 0.85, haze: 0.9 },
  winter: { lo: [0.965, 0.995, 1.05], hi: [1.035, 1.005, 0.96], sat: 1.03, con: 1.08, ray: 0.7, haze: 0.7 },
}

class Air extends Pass {
  constructor(camera, { ao, sun, sunCol, look, dens }) {
    super()
    this.camera = camera; this.sun = sun; this.ao = ao
    const half = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
    this.rA = ao ? half() : null; this.rR = half()
    const common = { tDepth: { value: null }, iP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }
    this.u = common
    if (ao) this.qA = quad(`${POS} varying vec2 vUv; uniform vec2 px; uniform mat4 P;
      void main(){
        float d=texture2D(tDepth,vUv).x; if(d>=1.){ gl_FragColor=vec4(1.); return; }
        vec3 p=at(vUv), r=at(vUv+vec2(px.x,0.))-p, l=p-at(vUv-vec2(px.x,0.)), t=at(vUv+vec2(0.,px.y))-p, b=p-at(vUv-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
        float z=-p.z, R=clamp(z*.022,1.1,12.), s=R*P[1][1]/z*.5, a=h2(gl_FragCoord.xy)*6.283, o=0.;
        for(int i=0;i<14;i++){
          float k=(float(i)+.6)/14.; float g=a+float(i)*2.39996; vec2 u=vUv+vec2(cos(g)*P[0][0]/P[1][1],sin(g))*s*k;
          vec3 v=at(u)-p; float q=dot(v,v);
          o+=max(0.,dot(v,n)-.012*R-.0012*z)/(q+.02*R*R)*R*smoothstep(R*R*2.2,0.,q);
        }
        gl_FragColor=vec4(vec3(clamp(1.-o*.15,0.,1.)),1.);
      }`, { ...common, P: { value: new THREE.Matrix4() } })
    this.qR = quad(`${POS} varying vec2 vUv; uniform sampler2D tCol; uniform vec2 sp; uniform float asp;
      void main(){
        vec2 d=(sp-vUv)*.92/28.; vec2 u=vUv+d*h2(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.;
        for(int i=0;i<28;i++){ if(texture2D(tDepth,u).x>=1.){ vec3 c=texture2D(tCol,u).rgb; vec2 q=(u-sp)*vec2(asp,1.); s+=min(c,vec3(6.))*w*exp(-dot(q,q)*9.); } w*=.965; u+=d; }
        gl_FragColor=vec4(s/28.,1.);
      }`, { ...common, tCol: { value: null }, sp: { value: new THREE.Vector2() }, asp: { value: 1 } })
    this.q = quad(`${POS} varying vec2 vUv; uniform sampler2D tCol,tRay; uniform vec2 px; uniform vec3 sun,sunCol; uniform float kRay,kHaze,dens;
      ${ao ? 'uniform sampler2D tAO;' : ''}
      void main(){
        vec4 c=texture2D(tCol,vUv); vec3 p=at(vUv); float sky=step(1.,texture2D(tDepth,vUv).x);
        ${ao ? `float z=-p.z,s=0.,w=0.; for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){ vec2 u=vUv+(vec2(i,j)-.5)*px*2.; float k=exp(-abs(-at(u).z-z)/(z*.012+.3)); s+=texture2D(tAO,u).r*k; w+=k; }
        float o=mix(s/max(w,.001),1.,max(sky,smoothstep(700.,1800.,z))); o=mix(o,1.,smoothstep(1.2,3.,max(c.r,max(c.g,c.b)))); c.rgb*=mix(vec3(o*o*.4+o*.6),vec3(o),c.rgb);` : ''}
        vec3 v=normalize(p); float m=max(0.,dot(v,sun)); float f=1.-exp(-length(p)*dens*1.6);
        c.rgb+=sunCol*(pow(m,6.)*.16+pow(m,48.)*.5)*kHaze*f*(1.-sky);
        c.rgb+=texture2D(tRay,vUv).rgb*sunCol*kRay;
        gl_FragColor=c;
      }`, { ...common, tCol: { value: null }, tRay: { value: this.rR.texture }, tAO: { value: this.rA?.texture }, sun: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color(sunCol) }, kRay: { value: 0 }, kHaze: { value: look.haze }, dens: { value: dens } })
    this.look = look
  }

  setSize(w, h) { this.asp = w / h; this.u.px.value.set(1 / w, 1 / h); this.rA?.setSize(w >> 1, h >> 1); this.rR.setSize(w >> 2, h >> 2) }

  render(r, write, read) {
    const c = this.camera, s = (this._s ??= new THREE.Vector3())
    this.u.tDepth.value = read.depthTexture; this.u.iP.value.copy(c.projectionMatrixInverse)
    s.copy(this.sun).transformDirection(c.matrixWorldInverse); this.q.material.uniforms.sun.value.copy(s)
    const front = -s.z, sp = this.qR.material.uniforms.sp.value
    if (this.ao) { this.qA.material.uniforms.P.value.copy(c.projectionMatrix); r.setRenderTarget(this.rA); this.qA.render(r) }
    let k = 0
    if (front > 0.05) {
      const e = c.projectionMatrix.elements; sp.set(s.x / front * e[0] * 0.5 + 0.5, s.y / front * e[5] * 0.5 + 0.5)
      const out = Math.max(0, Math.abs(sp.x - 0.5) - 0.5, Math.abs(sp.y - 0.5) - 0.5); k = this.look.ray * Math.max(0, 1 - out * 1.8) * Math.min(1, front * 2)
    }
    this.q.material.uniforms.kRay.value = k
    if (k > 0.01) { this.qR.material.uniforms.tCol.value = read.texture; this.qR.material.uniforms.asp.value = this.asp; r.setRenderTarget(this.rR); this.qR.render(r) }
    this.q.material.uniforms.tCol.value = read.texture
    r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r)
  }

  dispose() { this.rA?.dispose(); this.rR.dispose(); for (const q of [this.qA, this.qR, this.q]) { q?.material.dispose(); q?.dispose() } }
}

class Grade extends Pass {
  constructor(look) {
    super()
    this.q = quad(`varying vec2 vUv; uniform sampler2D tCol; uniform vec2 px; uniform vec3 lo,hi; uniform float sat,con,t;
      float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){
        vec3 c=texture2D(tCol,vUv).rgb,a=texture2D(tCol,vUv+vec2(px.x,0.)).rgb,b=texture2D(tCol,vUv-vec2(px.x,0.)).rgb,d=texture2D(tCol,vUv+vec2(0.,px.y)).rgb,e=texture2D(tCol,vUv-vec2(0.,px.y)).rgb;
        vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));
        c=clamp(c+(c*4.-a-b-d-e)*.16,mn,mx+.02);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,sat); c*=mix(lo,hi,smoothstep(.08,.75,l)); c=mix(c,c*c*(3.-2.*c),(con-1.)*2.2);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
        c+=(h2(gl_FragCoord.xy+t)-.5)*.014;
        gl_FragColor=vec4(c,1.);
      }`, { tCol: { value: null }, px: { value: new THREE.Vector2() }, lo: { value: look.lo }, hi: { value: look.hi }, sat: { value: look.sat }, con: { value: look.con }, t: { value: 0 } })
  }

  setSize(w, h) { this.q.material.uniforms.px.value.set(1 / w, 1 / h) }
  render(r, write, read, dt) { const u = this.q.material.uniforms; u.tCol.value = read.texture; u.t.value = (u.t.value + (dt ?? 0.016) * 61) % 97; r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r) }
  dispose() { this.q.material.dispose(); this.q.dispose() }
}

/** 전장과 비행이 함께 쓰는 후처리. q 2=높음, 3=최고(틈새 그늘 포함) */
export function cinema(renderer, scene, camera, w, h, pr, { q = 2, sun, sunCol, sky = 'field', dens = 0.0002 }) {
  const look = LOOKS[sky] ?? LOOKS.field
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w * pr, h * pr, THREE.UnsignedIntType) })
  const c = new EffectComposer(renderer, rt)
  c.setPixelRatio(pr); c.setSize(w, h)
  for (const p of [new RenderPass(scene, camera), new Air(camera, { ao: q >= 3, sun, sunCol, look, dens }), new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.22, 0.55, 1.6), new OutputPass(), new Grade(look)]) c.addPass(p)
  const end = c.dispose.bind(c)
  c.dispose = () => { for (const p of c.passes) p.dispose?.(); end() }
  return c
}
