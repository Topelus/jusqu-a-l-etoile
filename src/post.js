import * as THREE from 'three'

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`
const tri = new THREE.BufferGeometry()
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))

export class Post {
  constructor(renderer, tier) {
    this.r = renderer; this.tier = tier
    this.cam = new THREE.Camera()
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false
    this.scene = new THREE.Scene(); this.scene.add(this.quad)
    const mk = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...extra })
    this.down = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return mix(c, min(c,vec3(14.))/(1.+first*.06*max(c.r,max(c.g,c.b))), first); }
      void main(){ vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); gl_FragColor=vec4(c/8.,1.); }`)
    this.up = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=(texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,-1.)).rgb)*2.
        +(texture2D(t,vUv+px*vec2(2.,0.)).rgb+texture2D(t,vUv-px*vec2(2.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,2.)).rgb+texture2D(t,vUv-px*vec2(0.,2.)).rgb);
        gl_FragColor=vec4(c/12.*k,1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true })
    this.final = mk({
      tS: { value: null }, tD: { value: null }, tB: { value: null }, t1: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() },
      near: { value: 0.1 }, far: { value: 900 }, focus: { value: 6 }, dof: { value: 1 }, bloom: { value: 0.09 }, exposure: { value: 1 }, time: { value: 0 }, vig: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, fade: { value: 0 },
    }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tS,tD,tB,t1,t2; uniform vec2 px; uniform float near,far,focus,dof,bloom,exposure,time,vig,fade; uniform vec3 tint;
      float lin(float z){ return near*far/(far-z*(far-near)); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec3 c=texture2D(tS,vUv).rgb;
        #ifdef DOF
        float d=lin(texture2D(tD,vUv).r);
        float dl=lin(texture2D(tD,vUv+px*vec2(5.,3.)).r), dr=lin(texture2D(tD,vUv-px*vec2(5.,-3.)).r);
        d=min(d,min(dl,dr)*1.0+ (d>focus?1e4:0.));
        float coc=clamp((abs(1./focus-1./d)*focus-.28)*1.5,0.,1.)*dof*step(d,500.); if(d<focus) coc*=.9;
        vec3 b1=texture2D(t1,vUv).rgb;
        vec3 b2=(texture2D(t2,vUv+px*vec2(3.,3.)).rgb+texture2D(t2,vUv+px*vec2(-3.,3.)).rgb+texture2D(t2,vUv+px*vec2(3.,-3.)).rgb+texture2D(t2,vUv+px*vec2(-3.,-3.)).rgb)*.25;
        c=mix(c,b1,smoothstep(0.,.45,coc)); c=mix(c,b2,smoothstep(.4,1.,coc));
        #endif
        c+=texture2D(tB,vUv).rgb*bloom;
        vec2 q=vUv-.5; c*=1.-vig*dot(q,q)*1.15;
        c=aces(c*exposure*tint*.82);
        c=mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055, step(.0031308,c));
        float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.022;
        gl_FragColor=vec4(mix(c,vec3(.016,.024,.055),fade),1.); }`)
    if (tier.dof) this.final.defines = { DOF: 1 }
  }
  setSize(w, h) {
    this.dispose()
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.tier.msaa, depthTexture: new THREE.DepthTexture(w, h) })
    this.mips = []
    let a = w, b = h
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })) }
    this.b0 = new THREE.WebGLRenderTarget(this.mips[1].width, this.mips[1].height, { ...o, depthBuffer: false })
    this.w = w; this.h = h
  }
  dispose() { if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.b0.dispose(); this.mips.forEach((m) => m.dispose()) } }
  pass(mat, target, clear = true) {
    this.quad.material = mat; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.scene, this.cam)
  }
  render(scene, camera) {
    const r = this.r, m = this.mips
    r.setRenderTarget(this.rt); r.autoClear = true; r.render(scene, camera)
    let src = this.rt
    m.forEach((t, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; this.pass(this.down, t); src = t })
    // remontée : on additionne les niveaux flous dans mips[2..], puis dans b0 (quart de résolution)
    const up = (from, to, k, clear) => { this.up.uniforms.t.value = from.texture; this.up.uniforms.px.value.set(0.5 / from.width, 0.5 / from.height); this.up.uniforms.k.value = k; this.pass(this.up, to, clear) }
    for (let i = 5; i > 2; i--) up(m[i], m[i - 1], 1, false)
    up(m[2], this.b0, 1, true)
    const u = this.final.uniforms
    u.tS.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.tB.value = this.b0.texture; u.t1.value = m[0].texture; u.t2.value = m[1].texture
    u.px.value.set(1 / this.w, 1 / this.h); u.near.value = camera.near; u.far.value = camera.far
    this.pass(this.final, null)
    r.autoClear = true
  }
}
