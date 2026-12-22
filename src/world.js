import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng, clamp, lerp, material } from './core.js'

const relief = (x, z) => {
  const r = Math.hypot(x, z)
  const k = clamp((r - 26) / 90)
  return k * k * (9 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) + 7 * Math.sin((x + z) * 0.013 + 2)) + clamp((r - 130) / 200) * 46
    + 0.22 * Math.sin(x * 0.42) * Math.cos(z * 0.37) + 0.12 * Math.sin(x * 1.1 + z * 0.7)
}

// Une lagune et ses maisons sur pilotis, clin d'œil à Ganvié
export const LAGUNE = { x: -19.6, z: 61, r: 25 }
const LH = relief(LAGUNE.x, LAGUNE.z)
export const hill = (x, z) => {
  const a = Math.atan2(z - LAGUNE.z, x - LAGUNE.x), d = Math.hypot(x - LAGUNE.x, z - LAGUNE.z) * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7))
  const h = relief(x, z), R = LAGUNE.r
  if (d > R * 1.5) return h
  const k = clamp((R * 1.5 - d) / (R * 0.5)), b = clamp((R - d) / (R * 0.3))
  return lerp(h, LH, k * k * (3 - 2 * k)) - 15 * b * b * (3 - 2 * b)
}

export function buildWorld(tier) {
  const group = new THREE.Group()
  const R = rng(88)
  const far = new THREE.Group() // lointain, visible seulement quand la brume se lève
  group.add(far)

  // ---------- ciel ----------
  const skyU = { uTop: { value: new THREE.Color(0x050a1c) }, uHor: { value: new THREE.Color(0x14264a) }, uClear: { value: 0 }, uAurora: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), material({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertex: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragment: /* glsl */ `varying vec3 vD; uniform vec3 uTop,uHor; uniform float uClear,uAurora;
      #include <kit>
      void main(){
        vec3 d=normalize(vD); float h=max(d.y,0.);
        vec3 c=mix(uHor,uTop,pow(h,.55));
        #ifdef STARS
        vec3 g=d*95.; vec3 id=floor(g), f=fract(g)-.5; float rn=hash1(id+3.1);
        float st=step(.955,rn)*smoothstep(.32,0.,length(f+(vec3(hash1(id+7.),hash1(id+1.),hash1(id+5.))-.5)*.35));
        c+=st*(.5+.9*fract(rn*57.))*(.75+.25*sin(uTime*2.+rn*900.))*smoothstep(.02,.35,h)*mix(vec3(.7,.82,1.),vec3(1.,.86,.66),fract(rn*91.));
        #endif
        if(uAurora>.01){
          vec2 e=normalize(d.xz+1e-5);
          float w=(e.x*e.y)*.16+vnoise(vec3(e*2.4,uTime*.04))*.26;
          float b=h-.16-w; float ray=.35+.65*vnoise(vec3(e*24.+w*9.,uTime*.16));
          float a=smoothstep(0.,.035,b)*exp(-max(b,0.)*7.5)*ray*(.25+.75*vnoise(vec3(e*1.7+4.,uTime*.03)));
          c+=uAurora*a*mix(vec3(.08,.95,.52),vec3(.42,.22,.95),smoothstep(.0,.32,b))*.62;
        }
        float m=dot(d,uMoonDir); c+=smoothstep(.9983,.9986,m)*vec3(1.35,1.28,1.1)*(.7+.3*vnoise(d*34.)) + pow(max(m,0.),150.)*.2*vec3(.6,.75,1.);
        c=mix(uFogC,c,uClear);
        gl_FragColor=vec4(c,1.); }`,
  }))
  if (tier.stars) sky.material.defines = { STARS: 1 }
  sky.frustumCulled = false; sky.renderOrder = 10; sky.layers.enable(2)
  group.add(sky)

  // ---------- sol enneigé ----------
  const ringG = new THREE.RingGeometry(0.1, 1, tier.name === 'bas' ? 120 : 180, tier.name === 'bas' ? 76 : 100)
  {
    const p = ringG.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), rr = 420 * Math.pow(r, 2.4), a = Math.atan2(y, x)
      const X = Math.cos(a) * rr, Z = Math.sin(a) * rr
      const mound = 0.55 * Math.exp(-Math.pow(rr / 5, 2))
      p.setXYZ(i, X, hill(X, Z) + mound - 0.15, -Z * -1)
    }
    const ix = ringG.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t }
    ringG.computeVertexNormals()
  }
  const ground = new THREE.Mesh(ringG, material({
    vertex: `varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragment: /* glsl */ `varying vec3 vP,vN;
      #include <kit>
      void main(){
        float d=distance(cameraPosition,vP);
        float det=exp(-d*.045);
        vec3 bn=vec3(vnoise(vP*2.3)-.5+ (vnoise(vP*9.)-.5)*.35,0.,vnoise(vP*2.3+40.)-.5+(vnoise(vP*9.+9.)-.5)*.35);
        vec3 n=normalize(normalize(vN)+bn*.55*det);
        vec3 alb=vec3(.6,.68,.82);
        float r=length(vP.xz);
        float occ=mix(1.,mix(.45,1.,smoothstep(3.,24.,r)),1.);
        vec3 c=alb*baseLight(vP,n,.35)*occ;
        c+=alb*vec3(1.,.6,.28)*uTreeGlow*1.5*exp(-pow(max(r-12.,0.)/17.,1.25))*occ;
        // paillettes de neige
        vec3 cell=floor(vP*26.); float sp=step(.988,hash1(cell)); vec3 v=normalize(cameraPosition-vP);
        float tw=pow(max(0.,sin(hash1(cell+5.)*60.+dot(v,vec3(23.,11.,17.)))),12.);
        c+=sp*tw*det*(uGuideC*.5/(1.+.1*dot(uGuideP-vP,uGuideP-vP))+uAmbT*2.);
        gl_FragColor=vec4(withFog(c,d),1.); }`,
  }))
  ground.frustumCulled = false; ground.layers.enable(2)
  group.add(ground)

  // ---------- forêt et village au loin ----------
  const farMat = (win) => material({
    side: THREE.DoubleSide,
    vertex: /* glsl */ `attribute vec3 kind; varying vec3 vN,vP; varying vec3 vK; 
      void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vK=kind; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `varying vec3 vN,vP,vK;
      #include <kit>
      void main(){
        vec3 n=normalize(vN);
        vec3 alb=vK.x<.5?mix(vec3(.018,.045,.04),vec3(.42,.52,.68),smoothstep(.2,.8,n.y+vK.y)):vK.x<1.5?vec3(.13,.075,.05):vK.x<2.5?vec3(.6,.7,.86):mix(vec3(.3,.18,.07),vec3(.5,.55,.62),smoothstep(.5,.62,vP.y*.0+vK.y+n.y*.4));
        vec3 c=alb*(ambient(n)+uMoonC*max(0.,dot(n,uMoonDir)))*1.3;
        if(vK.x>2.5&&vK.x<3.5) c=vec3(3.,1.55,.5)*vK.z;
        gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`,
  })
  const tag = (g, k, s = 0, e = 1) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) a.set([k, s, e], i * 3)
    g = g.index ? g.toNonIndexed() : g; const m = g.attributes.position.count
    const a2 = new Float32Array(m * 3); for (let i = 0; i < m; i++) a2.set([k, s, e], i * 3)
    g.setAttribute('kind', new THREE.BufferAttribute(a2, 3)); g.deleteAttribute('uv'); return g
  }
  const pine = mergeGeometries([0, 1, 2, 3].map((i) => tag(new THREE.ConeGeometry(2.9 - i * 0.62, 3.6, 7, 1, true).translate(0, 2.6 + i * 2.05, 0), 0, -0.1 + i * 0.06)))
  const mObj = new THREE.Object3D()
  const nT = tier.forest
  const forest = new THREE.InstancedMesh(pine, farMat(), nT)
  for (let i = 0; i < nT; i++) {
    const a = R() * 6.283, r = lerp(116, 300, Math.pow(R(), 0.8)) // une clairière autour du sapin
    const x = Math.sin(a) * r, z = Math.cos(a) * r, s = R.range(0.8, 1.9) * (r > 150 ? 1.5 : 1)
    mObj.position.set(x, hill(x, z) - 0.5, z); mObj.scale.set(s, s * R.range(0.95, 1.35), s); mObj.rotation.y = R() * 6; mObj.updateMatrix(); forest.setMatrixAt(i, mObj.matrix)
  }
  forest.frustumCulled = false; far.add(forest)

  const win = (x, y, z, w, h) => tag(new THREE.PlaneGeometry(w, h).translate(x, y, z), 3, 0, 1)
  const roof = (() => { const s = new THREE.Shape(); s.moveTo(-3.1, 0); s.lineTo(0, 2.9); s.lineTo(3.1, 0); s.lineTo(2.6, 0); s.lineTo(0, 2.3); s.lineTo(-2.6, 0); return tag(new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }).translate(0, 3, -3.7), 2) })()
  const gable = (() => { const s = new THREE.Shape(); s.moveTo(-2.5, 0); s.lineTo(0, 2.3); s.lineTo(2.5, 0); return tag(new THREE.ExtrudeGeometry(s, { depth: 6.4, bevelEnabled: false }).translate(0, 3, -3.2), 1) })()
  const house = mergeGeometries([
    tag(new THREE.BoxGeometry(5, 4, 6.4).translate(0, 1.2, 0), 1), gable, roof,
    tag(new THREE.BoxGeometry(0.8, 2.2, 0.8).translate(1.3, 5.3, 1), 1), tag(new THREE.BoxGeometry(1, 0.35, 1).translate(1.3, 6.5, 1), 2),
    win(-1.2, 1.6, 3.22, 0.95, 1.2), win(1.2, 1.6, 3.22, 0.95, 1.2), win(0, 3.9, 3.22, 0.7, 0.8),
    win(-1.2, 1.6, -3.22, 0.95, 1.2), win(1.2, 1.6, -3.22, 0.95, 1.2),
    tag(new THREE.PlaneGeometry(1, 1.2).rotateY(Math.PI / 2).translate(2.52, 1.6, 1.4), 3), tag(new THREE.PlaneGeometry(1, 1.2).rotateY(Math.PI / 2).translate(2.52, 1.6, -1.4), 3),
    tag(new THREE.PlaneGeometry(1, 1.2).rotateY(Math.PI / 2).translate(-2.52, 1.6, 1.4), 3), tag(new THREE.PlaneGeometry(1, 1.2).rotateY(Math.PI / 2).translate(-2.52, 1.6, -1.4), 3),
  ])
  const nH = 30
  const homes = new THREE.InstancedMesh(house, farMat(), nH)
  for (let i = 0; i < nH; i++) {
    const a = i < 22 ? 14.5 + Math.PI + R.range(-0.8, 0.8) : R() * 6.283, r = R.range(112, 165)
    const x = Math.sin(a) * r, z = Math.cos(a) * r, s = R.range(1.4, 2.1)
    mObj.position.set(x, hill(x, z) - 0.4, z); mObj.scale.setScalar(s); mObj.rotation.y = a + R.range(-0.7, 0.7); mObj.updateMatrix(); homes.setMatrixAt(i, mObj.matrix)
  }
  homes.frustumCulled = false; far.add(homes)

  // ---------- la lagune ----------
  {
    const wy = LH - 0.55, B = (w, h, d, x, y, z, k, s, e) => tag(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k, s, e)
    const posts = []; for (const x of [-2.4, 0, 2.4]) for (const z of [-1.7, 1.7]) posts.push(B(0.2, 3.4, 0.2, x, 0.6, z, 1))
    const cone = (r, h, y) => tag(new THREE.ConeGeometry(r, h, 4, 1).rotateY(Math.PI / 4).scale(1.18, 1, 0.92).translate(0, y, 0), 4)
    const hut = mergeGeometries([...posts, B(6, 0.22, 4.4, 0, 2.2, 0, 1), B(4.3, 2.1, 3.1, -0.2, 3.3, 0, 1), cone(4.1, 2.7, 5.55),
      ...[1.56, -1.56].flatMap((z) => [win(-1.4, 3.4, z, 0.8, 0.9), win(1.0, 3.4, z, 0.8, 0.9), win(-0.2, 3.1, z, 0.75, 1.4)]),
      tag(new THREE.PlaneGeometry(0.9, 0.9).rotateY(Math.PI / 2).translate(1.97, 3.4, 0), 3), tag(new THREE.PlaneGeometry(0.9, 0.9).rotateY(Math.PI / 2).translate(-2.37, 3.4, 0), 3), tag(new THREE.SphereGeometry(0.2, 6, 5).translate(2.7, 2.9, 2), 3)])
    const boat = mergeGeometries([tag(new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(3, 0.55, 0.55).translate(0, 0.35, 0), 1), B(0.32, 1.1, 0.3, -1.2, 1, 0, 1), tag(new THREE.SphereGeometry(0.2, 7, 5).translate(-1.2, 1.7, 0), 1), tag(new THREE.ConeGeometry(0.48, 0.3, 8).translate(-1.2, 1.92, 0), 4), B(0.07, 3.4, 0.07, -0.85, 1.5, 0.3, 1), tag(new THREE.SphereGeometry(0.24, 7, 5).translate(2.2, 0.95, 0), 3)])
    const put = (geo, list) => {
      const m = new THREE.InstancedMesh(geo, farMat(), list.length * 2); m.frustumCulled = false
      list.forEach(([x, z, s, rot], i) => { for (const f of [1, -1]) { mObj.position.set(LAGUNE.x + x, wy, LAGUNE.z + z); mObj.scale.set(s, s * f, s); mObj.rotation.y = rot; mObj.updateMatrix(); m.setMatrixAt(i * 2 + (f < 0 ? 1 : 0), mObj.matrix) } }) // la seconde copie, renversée, fait le reflet
      far.add(m)
    }
    put(hut, [[-9, 7, 1.3, 0.5], [3, 11, 1.15, -0.3], [11, 1, 1.3, 1.2], [-13, -4, 1.15, 0.9], [0, 1, 1.4, 0.2], [9, -9.5, 1.15, -0.6], [-4, -9.5, 1.25, 1.6]])
    put(boat, [[-6, 0.5, 1, 0.9], [6, 5.5, 1, 2.4], [4, -5, 1.05, -0.4], [-9, -9.5, 1, 1.9]])
    const water = new THREE.Mesh(new THREE.CircleGeometry(LAGUNE.r * 1.12, 48).rotateX(-Math.PI / 2), material({
      transparent: true, uniforms: { uSkyG: skyU.uAurora, uHor2: skyU.uHor },
      vertex: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragment: /* glsl */ `varying vec3 vP; uniform float uSkyG; uniform vec3 uHor2;
        #include <kit>
        void main(){ float d=distance(cameraPosition,vP); vec3 v=normalize(cameraPosition-vP);
          float rip=vnoise(vec3(vP.x*.9,uTime*.35,vP.z*.9))*.6+vnoise(vec3(vP.x*2.6+4.,uTime*.6,vP.z*2.6))*.4;
          float f=pow(1.-max(v.y,0.),4.);
          vec3 c=vec3(.004,.011,.03)+uHor2*f*.55+vec3(.02,.2,.15)*uSkyG*f*(.15+.5*rip*rip)+vec3(1.,.6,.25)*uTreeGlow*smoothstep(.62,.9,rip)*.18;
          gl_FragColor=vec4(withFog(c,d),.6+.22*rip); }`,
    }))
    water.position.set(LAGUNE.x, wy, LAGUNE.z); water.renderOrder = 5; far.add(water)
  }

  // ---------- neige qui tombe / poussière dorée ----------
  const nS = tier.snow
  const sg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2))
  const seed = new Float32Array(nS * 4); for (let i = 0; i < nS * 4; i++) seed[i] = R()
  sg.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4)); sg.instanceCount = nS
  const snowU = { uAmount: { value: 0.5 }, uBox: { value: 22 }, uFall: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSize: { value: 0.045 } }
  const snow = new THREE.Mesh(sg, material({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: snowU,
    vertex: /* glsl */ `attribute vec4 iS; uniform float uAmount,uBox,uFall,uSize; varying vec2 vU; varying float vA; varying vec3 vL;
      #include <kit>
      void main(){
        vU=position.xy; vec3 q=iS.xyz*uBox; q.y-=uTime*(.55+iS.w)*uFall; q.x+=sin(uTime*.5+iS.w*40.)*.8; q.z+=cos(uTime*.4+iS.x*40.)*.8;
        vec3 p=mod(q-cameraPosition,uBox)-uBox*.5+cameraPosition;
        vec4 mv=viewMatrix*vec4(p,1.); float d=length(mv.xyz);
        float s=uSize*(.5+iS.w)*(uBox/22.)*(1.+1.6*smoothstep(3.,.6,d));
        vL=ambient(vec3(0,1,0))*1.6+pointLight(p,vec3(0,1,0),uGuideP,uGuideC,.3,3.)*.7+vec3(1.,.7,.4)*uTreeGlow*.25;
        vA=step(iS.x*.999,uAmount)*smoothstep(.4,1.6,d)*smoothstep(uBox*.5,uBox*.3,d)*step(.02,p.y);
        mv.xy+=position.xy*s; gl_Position=projectionMatrix*mv; }`,
    fragment: `varying vec2 vU; varying float vA; varying vec3 vL; uniform vec3 uTint; void main(){ float r=length(vU); if(r>1.||vA<.01) discard; gl_FragColor=vec4(vL*uTint*vA*smoothstep(1.,.2,r),1.); }`,
  }))
  snow.frustumCulled = false; snow.renderOrder = 22
  group.add(snow)

  return { group, far, skyU, snowU, ground }
}
