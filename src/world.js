import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { U, rng, clamp, lerp, material } from './core.js'
import { statueGeometry } from './statue.js'
import { tag, B, etoileRouge, palaisAbomey, bioGuera, femme, homme } from './monuments.js'

// Repère de la vue finale : F s'éloigne derrière le sapin, D va vers la droite de l'écran.
export const AZ = 14.5
const F = { x: -Math.sin(AZ), z: -Math.cos(AZ) }, D = { x: -F.z, z: F.x }
const spot = (lat, prof) => ({ x: D.x * lat + F.x * prof, z: D.z * lat + F.z * prof })

const relief = (x, z) => {
  const r = Math.hypot(x, z)
  const k = clamp((r - 26) / 90)
  return k * k * (3 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) + 2.2 * Math.sin((x + z) * 0.013 + 2)) + clamp((r - 150) / 200) * 13
    + 0.13 * Math.sin(x * 0.42) * Math.cos(z * 0.37) + 0.07 * Math.sin(x * 1.1 + z * 0.7)
}

// Une lagune et ses maisons sur pilotis, comme à Ganvié
export const LAGUNE = { x: -19.6, z: 61, r: 25 }
const LH = relief(LAGUNE.x, LAGUNE.z)
export const hill = (x, z) => {
  const a = Math.atan2(z - LAGUNE.z, x - LAGUNE.x), d = Math.hypot(x - LAGUNE.x, z - LAGUNE.z) * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7))
  const h = relief(x, z), R = LAGUNE.r
  if (d > R * 1.5) return h
  const k = clamp((R * 1.5 - d) / (R * 0.5)), b = clamp((R - d) / (R * 0.3))
  return lerp(h, LH, k * k * (3 - 2 * k)) - 15 * b * b * (3 - 2 * b)
}

// Couleurs du lointain ; au-delà de 1, la matière éclaire d'elle-même
const FEUILLE = [0.035, 0.085, 0.03], FEUILLE2 = [0.1, 0.15, 0.04], BOIS = [0.12, 0.07, 0.04], BANCO = [0.34, 0.15, 0.07], OCRE = [0.45, 0.24, 0.1], TOLE = [0.2, 0.19, 0.2], CHAUME = [0.32, 0.21, 0.09], FENETRE = [3, 1.55, 0.5]

// rayon de la piste que le zémidjan suit autour du sapin
const ANNEAU = 34
// Ombres du soleil (et de la lune) : celle du sapin se calcule, celles du décor viennent d'une carte de profondeur.
const OMBRES = /* glsl */ `uniform highp sampler2D uOmb; uniform mat4 uOmbM; uniform float uOmbK;
  float soleil(vec3 p){
    if(uVue<.01) return 1.;
    float a=dot(uMoonDir.xz,uMoonDir.xz), s=-dot(p.xz,uMoonDir.xz)/a, o=1.;
    if(s>0.){ float h=p.y+uMoonDir.y*s; if(h<66.){ float R=19.5*(1.-h/64.); o=smoothstep(-2.5,1.+s*.03,length(p.xz+uMoonDir.xz*s)-R); } }
    #ifdef OMBRE_CARTE
    if(uOmbK>.01){ vec3 q=(uOmbM*vec4(p,1.)).xyz; if(all(lessThan(abs(q-.5),vec3(.495)))){ float k=0., b=q.z-.0009; vec2 e=vec2(1./2048.);
      k+=step(b,texture2D(uOmb,q.xy+e*vec2(-.6,-1.4)).r)+step(b,texture2D(uOmb,q.xy+e*vec2(1.4,-.6)).r)+step(b,texture2D(uOmb,q.xy+e*vec2(.6,1.4)).r)+step(b,texture2D(uOmb,q.xy+e*vec2(-1.4,.6)).r)+step(b,texture2D(uOmb,q.xy).r);
      o=min(o,mix(1.,k*.2,uOmbK)); } }
    #endif
    return mix(1.,o,uVue);
  }
  // brume du matin, posée au ras du sol
  vec3 brume(vec3 c, vec3 p, float d){ if(uBrume<.01) return c; float n=vnoise(vec3(p.x*.03+uTime*.05,p.y*.12,p.z*.03)); float k=uBrume*exp(-max(p.y,0.)*.16)*smoothstep(25.,150.,d)*(.45+.75*n); return mix(c,uFogC*1.12+uMoonC*.06,clamp(k,0.,.85)); }`

const JAUNE = [0.95, 0.62, 0.03]
const tube = (a, b, r0, r1, seg = 8) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z) }

export function buildWorld(tier) {
  const group = new THREE.Group()
  const R = rng(88)
  const far = new THREE.Group() // lointain, visible seulement quand la brume se lève
  group.add(far)

  // ---------- ciel ----------
  const skyU = { uTop: { value: new THREE.Color(0x050a20) }, uHor: { value: new THREE.Color(0x33203c) }, uClear: { value: 0 }, uAurora: { value: 0 }, uCouchant: { value: new THREE.Vector2(F.x, F.z) }, uSoleil: { value: new THREE.Vector3(F.x, 0.2, F.z) } }
  const ombre = { uOmb: { value: null }, uOmbM: { value: new THREE.Matrix4() }, uOmbK: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), material({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertex: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragment: /* glsl */ `varying vec3 vD; uniform vec3 uTop,uHor; uniform float uClear,uAurora; uniform vec2 uCouchant; uniform vec3 uSoleil;
      #include <kit>
      void main(){
        vec3 d=normalize(vD); float h=max(d.y,0.);
        vec3 c=mix(uHor,uTop,pow(h,.5));
        // dernières lueurs du couchant, derrière le sapin
        float w=max(dot(normalize(d.xz+1e-5),uCouchant),0.);
        c+=vec3(.95,.33,.09)*exp(-h*8.5)*(.16+.62*w*w)+vec3(.42,.08,.2)*exp(-h*3.6)*(.05+.3*w*w);
        float nuit=1.-smoothstep(.0,.55,uJour);
        #ifdef STARS
        if(nuit>.01){ vec3 g=d*95.; vec3 id=floor(g), f=fract(g)-.5; float rn=hash1(id+3.1);
        float st=step(.955,rn)*smoothstep(.32,0.,length(f+(vec3(hash1(id+7.),hash1(id+1.),hash1(id+5.))-.5)*.35));
        c+=nuit*st*(.5+.9*fract(rn*57.))*(.75+.25*sin(uTime*2.+rn*900.))*smoothstep(.06,.4,h)*mix(vec3(.7,.82,1.),vec3(1.,.86,.66),fract(rn*91.)); }
        #endif
        if(uAurora>.01){ // Voie lactée
          float q=dot(d,normalize(vec3(.62,.5,-.6)))+.05, b=exp(-q*q*26.)*smoothstep(.16,.5,h);
          if(b>.004){ float n=vnoise(d*7.)*.6+vnoise(d*17.)*.4;
          c+=uAurora*b*(.25+1.1*n*n)*mix(vec3(.16,.15,.36),vec3(.42,.24,.3),vnoise(d*4.+9.))*.75;
          vec3 g2=d*190.; vec3 i2=floor(g2); c+=uAurora*b*step(.93,hash1(i2+2.))*smoothstep(.4,0.,length(fract(g2)-.5))*.5; }
        }
        if(nuit>.01){ float m=dot(d,uMoonDir); c+=nuit*(smoothstep(.9983,.9986,m)*vec3(1.35,1.28,1.1)*(m>.998?.7+.3*vnoise(d*34.):1.) + pow(max(m,0.),150.)*.2*vec3(.8,.78,.85)); }
        if(uJour>.001){ // le matin : bleu lavé en haut, or et rose à l'horizon, quelques nuages étirés
          float s=max(dot(d,uSoleil),0.);
          vec3 j=mix(vec3(.72,.34,.17),vec3(.085,.2,.44),pow(h,.46));
          j+=vec3(.26,.05,.09)*exp(-pow((h-.13)*7.5,2.))+vec3(.7,.28,.05)*pow(s,9.)*.5+vec3(1.5,.7,.18)*pow(s,90.)*.6;
          vec2 q=d.xz/(d.y+.16); float n=vnoise(vec3(q.x*1.1+uTime*.012,q.y*2.6,1.))*.62+vnoise(vec3(q.x*2.9+uTime*.02,q.y*6.5,7.))*.38;
          float nu=smoothstep(.5,.8,n)*smoothstep(.03,.2,h)*(1.-smoothstep(.45,.85,h));
          j=mix(j,mix(vec3(.62,.32,.3),vec3(1.35,.74,.36),pow(s,4.)),nu*.6);
          j+=smoothstep(.9993,.99955,s)*vec3(5.,2.9,1.);
          c=mix(c,j,smoothstep(0.,1.,uJour)); }
        c=mix(uFogC,c,uClear);
        gl_FragColor=vec4(c,1.); }`,
  }))
  if (tier.stars) sky.material.defines = { STARS: 1 }
  sky.frustumCulled = false; sky.renderOrder = 10; sky.layers.enable(2)
  group.add(sky)

  // ---------- terre rouge ----------
  const ringG = new THREE.RingGeometry(0.1, 1, tier.name === 'bas' ? 120 : 180, tier.name === 'bas' ? 76 : 100)
  {
    const p = ringG.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), rr = 420 * Math.pow(r, 2.4), a = Math.atan2(y, x)
      const X = Math.cos(a) * rr, Z = Math.sin(a) * rr
      const mound = 0.55 * Math.exp(-Math.pow(rr / 5, 2))
      p.setXYZ(i, X, hill(X, Z) + mound - 0.15, Z)
    }
    const ix = ringG.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t }
    ringG.computeVertexNormals()
  }
  const ROUTE = 43
  const carte = tier.name === 'bas' ? null : new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048) }), defines = carte ? { OMBRE_CARTE: 1 } : {}
  if (carte) ombre.uOmb.value = carte.depthTexture
  const ground = new THREE.Mesh(ringG, material({ defines,
    uniforms: { uF: skyU.uCouchant, ...ombre },
    vertex: `varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragment: /* glsl */ `varying vec3 vP,vN; uniform vec2 uF;
      #include <kit>
      ${OMBRES}
      void main(){
        float d=distance(cameraPosition,vP);
        float det=max(0.,exp(-d*mix(.05,.034,uVue))-.06*uVue);
        float n1=vnoise(vP*2.3), n2=.5, n3=vnoise(vP*.35); vec3 n=normalize(vN);
        if(det>.001){ n2=mix(.5,vnoise(vP*9.),min(1.,det*(1.+30.*uVue)+1.-uVue)); // le grain fin se perd avec la distance
          n=normalize(n+vec3(n1-.5+(n2-.5)*.45,0.,vnoise(vP*2.3+40.)-.5+(vnoise(vP*9.+9.)-.5)*.45)*.6*det); }
        float r=length(vP.xz);
        vec3 terre=mix(vec3(.36,.125,.05),vec3(.5,.21,.085),n1*.6+n2*.4);
        // petits cailloux de latérite
        vec2 q=vP.xz*5.; vec2 ip=floor(q); float hc=hash1(vec3(ip,3.)); float cail=step(.86,hc)*smoothstep(.34,.2,length(fract(q)-.5+(hc-.93)*2.));
        terre=mix(terre,vec3(.5,.27,.15)*(.6+.6*fract(hc*37.)),cail*det); n=normalize(n+vec3(fract(hc*17.)-.5,0.,fract(hc*29.)-.5)*cail*det);
        // herbe rase, plus présente au loin ; piste de terre claire
        float herbe=smoothstep(.45,.75,n3*.7+n2*.3)*smoothstep(12.,45.,r);
        terre=mix(terre,mix(vec3(.13,.13,.035),vec3(.2,.17,.05),n2),herbe*.85);
        float route=smoothstep(3.2,1.8,abs(dot(vP.xz,uF)-${ROUTE.toFixed(1)}+sin(vP.x*.05)*1.2))*smoothstep(-8.,0.,dot(vP.xz,vec2(-uF.y,uF.x)));
        float a=atan(vP.x,vP.z); float rond=smoothstep(2.6,1.3,abs(r-${ANNEAU.toFixed(1)}+.5*sin(a*7.)))*uVue; // le tour du sapin
        terre=mix(terre,vec3(.56,.27,.13),max(route,rond)*.8);
        float occ=mix(.45,1.,smoothstep(3.,24.,r));
        vec3 l=baseLight(vP,n,.35)-uMoonC*max(0.,(dot(n,uMoonDir)+.35)/1.35)*(1.-soleil(vP));
        vec3 c=terre*l*occ*1.25;
        // la lueur du sapin tombe en taches de couleur, comme à travers les branches
        vec3 lu=vec3(1.,.6,.28); if(uVue>.5&&r<60.){ vec2 g=vec2(a*13.,r*.42); vec2 ig=floor(g); float hh=hash1(vec3(ig,5.)); float ta=smoothstep(.62,.1,length(fract(g)-.5+(vec2(hh,fract(hh*37.))-.5)*.4)); vec3 co=hh<.3?vec3(1.5,.3,.2):hh<.5?vec3(.35,1.,.5):hh<.65?vec3(.35,.55,1.6):vec3(1.5,.95,.35); lu=mix(lu,lu*.72+co*.62,ta*smoothstep(12.,20.,r)*.75); }
        c+=terre*lu*uTreeGlow*2.1*exp(-pow(max(r-12.,0.)/19.,1.2))*occ;
        gl_FragColor=vec4(brume(withFog(c,d),vP,d),1.); }`,
  }))
  ground.frustumCulled = false; ground.layers.enable(2)
  group.add(ground)

  // ---------- matière du lointain ----------
  const farMat = (extra = {}) => material({
    side: THREE.DoubleSide, defines, uniforms: { uSpots: { value: extra.spots ?? 0 }, uEfface: { value: extra.efface ?? 1 }, uDanse: { value: extra.danse ?? 0 }, uGrain: { value: extra.grain ?? (extra.danse ? 0 : 1) }, ...ombre },
    vertex: /* glsl */ `attribute vec3 col; varying vec3 vN,vP,vK,vO; varying float vH,vPagne; uniform float uEfface,uDanse,uTime,uWind,uLibre;
      void main(){ vH=position.y; vO=position; vPagne=0.;
        #ifdef USE_INSTANCING
        mat4 m=modelMatrix*instanceMatrix;
        #else
        mat4 m=modelMatrix;
        #endif
        vec4 w=m*vec4(position,1.); vec3 o=m[3].xyz;
        // ce qui passerait entre la caméra et le sapin s'efface dans le sol
        float cd=length(cameraPosition.xz); w.y-=60.*uEfface*(1.-uLibre)*smoothstep(30.,45.,cd)*smoothstep(24.,31.,dot(o.xz,cameraPosition.xz)/max(cd,.01));
        if(uDanse>.5){ float ph=o.x*3.1+o.z*1.7; w.y+=.16*abs(sin(uTime*2.4+ph))*uWind; w.xz+=vec2(-o.z,o.x)/length(o.xz)*sin(uTime*1.2+ph)*.12*position.y*uWind; }
        vP=w.xyz; vN=normalize(mat3(m)*normal); vK=col;
        #ifdef USE_INSTANCING_COLOR
        if(col.r>.98&&col.r<1.02){ vK=instanceColor; vPagne=1.+fract(o.x*3.7)*.9; }
        #endif
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `varying vec3 vN,vP,vK,vO; varying float vH,vPagne; uniform float uSpots,uGrain;
      #include <kit>
      ${OMBRES}
      void main(){
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        float dc=distance(cameraPosition,vP); vec3 K=vK;
        if(vPagne>.5&&dc<95.){ // pagne wax : rosaces, chevrons et liseré, tirés de la couleur du tissu
          vec2 u=vec2(atan(vO.x,vO.z)*1.6,vO.y*2.4)*1.7; float m=fract(vPagne*7.3);
          vec2 f=fract(u)-.5; float ro=length(f); float t1=m<.5?smoothstep(.06,.0,abs(ro-.3)-.05)+smoothstep(.16,.1,ro):smoothstep(.06,.0,abs(fract(u.y+abs(f.x)*1.2)-.5)-.12);
          vec3 cl=m<.25?vec3(.95,.72,.2):m<.6?vec3(.93,.86,.7):vK.brg*.8+.05; K=mix(vK,cl,clamp(t1,0.,1.)*.75*smoothstep(95.,45.,dc)); }
        else if(uGrain>.5&&vK.r<1.2&&dc<50.){ // matière vue de près : banco lissé à la main, bronze patiné
          float g1=vnoise(vP*1.7), g2=vnoise(vP*6.3), g3=vnoise(vP*vec3(2.,17.,2.)); float pr=smoothstep(50.,15.,dc);
          K=mix(vK,vK*(uGrain>1.5?mix(vec3(.72,.95,.9),vec3(1.35,1.12,.8),g1):vec3(.78+.44*g1))*(.82+.36*g2),pr); n=normalize(n+(vec3(g2,uGrain>1.5?g1:g3,vnoise(vP*6.3+20.))-.5)*(uGrain>1.5?.16:.42)*pr); }
        vec3 l=(ambient(n)+uMoonC*max(0.,dot(n,uMoonDir))*soleil(vP))*1.35;
        float r=length(vP.xz); vec3 t=normalize(vec3(-vP.x,28.-vP.y,-vP.z)); // le sapin allumé éclaire le village
        l+=vec3(1.,.6,.28)*uTreeGlow*(.35+.65*max(0.,dot(n,t)))*2.2*exp(-r/75.);
        if(uSpots>.5){ vec3 s=normalize(vec3(cameraPosition.x-vP.x,-14.,cameraPosition.z-vP.z)*vec3(1.,1.,1.)); vec3 v=normalize(cameraPosition-vP);
          l+=(1.-uJour)*vec3(1.,.62,.3)*max(0.,dot(n,normalize(s+vec3(0.,-.5,0.)))*.7+.2)*mix(1.5,.35,clamp(vH/30.,0.,1.))*uSpots; l+=vec3(.5,.42,.5)*pow(1.-max(dot(n,v),0.),3.); if(uGrain>1.5) l+=uMoonC*pow(max(dot(n,normalize(uMoonDir+v)),0.),24.)*2.2*soleil(vP); }
        vec3 c=mix(K*l,vK*mix(1.,.3,uJour),step(1.2,vK.r));
        gl_FragColor=vec4(brume(withFog(c,dc),vP,dc),1.); }`,
  })
  const pane = (x, y, z, w, h, rot = 0) => tag(new THREE.PlaneGeometry(w, h).rotateY(rot).translate(x, y, z), FENETRE)
  const mObj = new THREE.Object3D()
  const scatter = (geo, list, mat = farMat()) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length); m.frustumCulled = false
    list.forEach(({ x, y, z, s, sy = s, rot = 0, tx = 0 }, i) => { mObj.position.set(x, y ?? hill(x, z) - 0.3, z); mObj.scale.set(s, sy, s); mObj.rotation.set(tx, rot, 0); mObj.updateMatrix(); m.setMatrixAt(i, mObj.matrix) })
    far.add(m); return m
  }
  // les monuments, autour du sapin : on les découvre en tournant
  const lieux = { etoile: spot(-55, 82), palais: spot(76, -36), nord: spot(8, -92) }
  const devant = (x, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); return Object.values(lieux).some((q) => { const d = Math.abs(((a - Math.atan2(q.x, q.z) + 9.4248) % 6.2832) - 3.1416), R = Math.hypot(q.x, q.z); return d * R < 24 && r < R + 16 }) }
  // place libre : ni devant un monument, ni dans la lagune, ni devant la statue, ni sur la piste
  const latOf = (x, z) => x * D.x + z * D.z, profOf = (x, z) => x * F.x + z * F.z
  const libre = (x, z, m = 0) => !devant(x, z) && Math.hypot(x - LAGUNE.x, z - LAGUNE.z) > LAGUNE.r * 1.3 + m && !(latOf(x, z) > 24 && latOf(x, z) < 84 && profOf(x, z) > -10 && profOf(x, z) < 104) && Math.abs(profOf(x, z) - ROUTE) > 4 + m

  // ---------- palmiers ----------
  const palm = (seed, n, len) => {
    const r = rng(seed), parts = [], lean = r.range(0.6, 1.6)
    const trunk = new THREE.CatmullRomCurve3([[0, 0, 0], [lean * 0.25, 3, 0], [lean * 0.7, 6.3, 0], [lean, 9.4, 0]].map((a) => new THREE.Vector3(...a)))
    parts.push(tag(new THREE.TubeGeometry(trunk, 5, 0.23, 5), BOIS))
    const pos = []
    const a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3()
    for (let i = 0; i < n; i++) {
      const th = (i / n) * 6.283 + r.range(-0.2, 0.2), up = i % 3 === 0 ? 0.95 : r.range(0.15, 0.6), dx = Math.cos(th), dz = Math.sin(th)
      const at = (s, o) => o.set(lean + dx * len * s, 9.3 + up * len * s * 0.9 - len * 1.05 * s * s, dz * len * s)
      for (let k = 0; k < 7; k++) {
        at(k / 7, a); at((k + 1) / 7, b)
        for (const sd of [-1, 1]) { const wd = 0.95 * Math.sin(Math.PI * Math.min(1, 0.2 + (k / 7) * 0.8)) + 0.2; at((k + 1.35) / 7, t); t.x += -dz * sd * wd; t.z += dx * sd * wd; t.y -= wd * 0.55; pos.push(a.x, a.y, a.z, b.x, b.y, b.z, t.x, t.y, t.z) }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    parts.push(tag(g, FEUILLE), tag(new THREE.IcosahedronGeometry(0.42, 0).translate(lean, 9, 0.2), [0.2, 0.14, 0.04]))
    return mergeGeometries(parts)
  }
  const palms = [[], []], nP = Math.round(tier.forest * 0.62)
  for (let i = 0, g = 0; i < nP && g < 6000; g++) {
    const a = R() * 6.283, r = lerp(58, 260, Math.pow(R(), 0.75)), x = Math.sin(a) * r, z = Math.cos(a) * r
    if (!libre(x, z) || (r < 105 && (R() < 0.6 || profOf(x, z) < 12))) continue
    const s = R.range(0.9, 1.6) * (r > 150 ? 1.35 : 1); palms[i++ % 2].push({ x, z, s, sy: s * R.range(0.9, 1.25), rot: R() * 6 })
  }
  // quelques palmiers choisis, au bord de la lagune et de part et d'autre du village
  for (const [l, p, s] of [[-23, 58, 1.5], [-27, 66, 1.25], [-79, 38, 1.6], [-84, 50, 1.3], [-76, 62, 1.45], [-34, 74, 1.35], [92, 60, 1.6], [97, 72, 1.4], [88, 88, 1.5]]) { const q = spot(l, p); palms[0].push({ ...q, s, rot: l }) }
  scatter(palm(3, 12, 4.4), palms[0]); scatter(palm(8, 10, 3.7), palms[1])

  // ---------- baobabs ----------
  {
    const r = rng(41), parts = []
    const prof = [[1.95, 0], [1.6, 0.7], [1.55, 2.2], [1.7, 3.8], [1.3, 5.2], [0.5, 6]].map((a) => new THREE.Vector2(...a))
    parts.push(tag(new THREE.LatheGeometry(prof, 10), [0.2, 0.13, 0.1]))
    for (let i = 0; i < 9; i++) {
      const th = i * 2.4, out = r.range(2, 3.6), h = r.range(1.4, 3)
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(th) * 0.7, 4.8, Math.sin(th) * 0.7), new THREE.Vector3(Math.cos(th) * out * 0.9, 5.6, Math.sin(th) * out * 0.9), new THREE.Vector3(Math.cos(th) * out, 5.6 + h, Math.sin(th) * out))
      parts.push(tag(new THREE.TubeGeometry(c, 3, 0.26, 4), [0.2, 0.13, 0.1]))
      parts.push(tag(new THREE.IcosahedronGeometry(1, 1).scale(r.range(1.1, 1.7), r.range(0.55, 0.8), r.range(1.1, 1.7)).translate(Math.cos(th) * out, 5.8 + h, Math.sin(th) * out), i % 2 ? FEUILLE : FEUILLE2))
    }
    const list = [[-98, 96, 2.3], [30, 128, 2.4], [112, 104, 2.6], [-52, 122, 2]].map(([l, p, s]) => ({ ...spot(l, p), s, rot: l }))
    for (let i = 0; i < 14; i++) { const a = R() * 6.283, rr = R.range(110, 200), x = Math.sin(a) * rr, z = Math.cos(a) * rr; if (libre(x, z, 6)) list.push({ x, z, s: R.range(1.5, 2.4), rot: R() * 6 }) }
    scatter(mergeGeometries(parts), list)
  }

  // ---------- village : cases rondes et maisons de banco ----------
  const roof = (() => { const s = new THREE.Shape(); s.moveTo(-3.3, 0); s.lineTo(0, 1.7); s.lineTo(3.3, 0); s.lineTo(3.1, -0.12); s.lineTo(0, 1.52); s.lineTo(-3.1, -0.12); return tag(new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }).translate(0, 3.1, -3.7), TOLE) })()
  const gable = (() => { const s = new THREE.Shape(); s.moveTo(-2.5, 0); s.lineTo(0, 1.3); s.lineTo(2.5, 0); return tag(new THREE.ExtrudeGeometry(s, { depth: 6.4, bevelEnabled: false }).translate(0, 3.1, -3.2), BANCO) })()
  const H2 = Math.PI / 2
  const house = mergeGeometries([B(5, 4.2, 6.4, 0, 1.1, 0, BANCO), gable, roof, B(5.06, 0.7, 6.46, 0, 0.2, 0, [0.16, 0.06, 0.035]),
    ...[3.22, -3.22].flatMap((z) => [pane(-1.2, 1.7, z, 0.9, 1), pane(1.2, 1.35, z, 0.95, 1.7)]), ...[2.52, -2.52].flatMap((x) => [pane(x, 1.7, 1.5, 0.9, 1, H2), pane(x, 1.7, -1.5, 0.9, 1, H2)])])
  const round = mergeGeometries([tag(new THREE.CylinderGeometry(2.3, 2.45, 3.6, 14, 1, true).translate(0, 1.2, 0), OCRE), tag(new THREE.ConeGeometry(3.5, 3.1, 14, 1).translate(0, 4.4, 0), CHAUME), tag(new THREE.ConeGeometry(0.5, 0.7, 8).translate(0, 6, 0), BOIS),
    ...[0, 2.1, 4.2].map((a) => tag(new THREE.PlaneGeometry(0.95, a ? 0.8 : 1.8).translate(0, a ? 1.9 : 1.2, 2.45).rotateY(a), FENETRE))])
  const homes = [[], []]
  for (let i = 0, g = 0; i < 34 && g < 2000; g++) {
    const a = i < 25 ? AZ + Math.PI + R.range(-0.85, 0.85) : R() * 6.283, r = R.range(100, 165), x = Math.sin(a) * r, z = Math.cos(a) * r
    if (!libre(x, z, 4)) continue
    homes[i % 5 < 2 ? 1 : 0].push({ x, z, s: R.range(1.3, 1.9), rot: a + R.range(-0.7, 0.7) }); i++
  }
  scatter(house, homes[0]); scatter(round, homes[1])

  // ---------- tata somba : les maisons-châteaux de l'Atacora ----------
  {
    const T = [[-3, 0.6, 1.7, 5.4, 1], [3, 0.6, 1.7, 5.4, 1], [-2.2, -3.4, 1.5, 4.6, 0], [2.2, -3.4, 1.5, 4.6, 1], [0, 2, 1.25, 4.2, 0]], parts = []
    for (const [x, z, r, h, cap] of T) {
      parts.push(tag(new THREE.CylinderGeometry(r * 0.86, r * 1.08, h, 12).translate(x, h / 2 - 0.4, z), OCRE), tag(new THREE.TorusGeometry(r * 0.9, 0.13, 5, 14).rotateX(H2).translate(x, h - 0.45, z), BANCO))
      if (cap) parts.push(tag(new THREE.ConeGeometry(r * 1.25, r * 1.5, 12).translate(x, h + r * 0.3, z), CHAUME))
    }
    parts.push(B(6, 3.4, 4, 0, 1.4, -1.4, BANCO), pane(0, 1.1, 3.32, 0.85, 1.7), pane(-3, 3.2, 2.2, 0.4, 0.55), pane(3, 3.2, 2.2, 0.4, 0.55))
    scatter(mergeGeometries(parts), [[-84, 100, 2.3], [-92, 78, 1.9], [-14, -92, 2.4]].map(([l, p, s]) => { const q = spot(l, p); return { ...q, s, rot: Math.atan2(-q.x, -q.z) + 0.15 } }))
  }

  // ---------- la lagune ----------
  const wy = LH - 0.55
  {
    const posts = []; for (const x of [-2.4, 0, 2.4]) for (const z of [-1.7, 1.7]) posts.push(B(0.2, 3.4, 0.2, x, 0.6, z, BOIS))
    const hut = mergeGeometries([...posts, B(6, 0.22, 4.4, 0, 2.2, 0, BOIS), B(4.3, 2.1, 3.1, -0.2, 3.3, 0, [0.2, 0.11, 0.055]), tag(new THREE.ConeGeometry(4.1, 2.7, 4, 1).rotateY(Math.PI / 4).scale(1.18, 1, 0.92).translate(0, 5.55, 0), CHAUME),
      ...[1.56, -1.56].flatMap((z) => [pane(-1.4, 3.4, z, 0.8, 0.9), pane(1.0, 3.4, z, 0.8, 0.9), pane(-0.2, 3.1, z, 0.75, 1.4)]),
      pane(1.97, 3.4, 0, 0.9, 0.9, H2), pane(-2.37, 3.4, 0, 0.9, 0.9, H2), tag(new THREE.SphereGeometry(0.2, 6, 5).translate(2.7, 2.9, 2), FENETRE)])
    const boat = mergeGeometries([tag(new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, H2, H2).scale(3, 0.55, 0.55).translate(0, 0.35, 0), BOIS), B(0.32, 1.1, 0.3, -1.2, 1, 0, [0.1, 0.16, 0.34]), tag(new THREE.SphereGeometry(0.2, 7, 5).translate(-1.2, 1.7, 0), BOIS), tag(new THREE.ConeGeometry(0.48, 0.3, 8).translate(-1.2, 1.92, 0), CHAUME), B(0.07, 3.4, 0.07, -0.85, 1.5, 0.3, BOIS), tag(new THREE.SphereGeometry(0.24, 7, 5).translate(2.2, 0.95, 0), FENETRE)])
    const put = (geo, list) => scatter(geo, list.flatMap(([x, z, s, rot]) => [1, -1].map((f) => ({ x: LAGUNE.x + x, y: wy, z: LAGUNE.z + z, s, sy: s * f, rot }))), farMat({ efface: 0 })) // la copie renversée fait le reflet
    put(hut, [[-9, 7, 1.3, 0.5], [3, 11, 1.15, -0.3], [11, 1, 1.3, 1.2], [-13, -4, 1.15, 0.9], [-3.5, 1.5, 1.4, 0.2], [14, -8, 1.15, -0.6], [-8, -11, 1.25, 1.6]])
    put(boat, [[-6, 0.5, 1, 0.9], [6, 5.5, 1, 2.4], [11.5, -14.5, 1.05, -0.4], [-9, -9.5, 1, 1.9]])
    const water = new THREE.Mesh(new THREE.CircleGeometry(LAGUNE.r * 1.12, 48).rotateX(-H2), material({
      transparent: true, uniforms: { uHor2: skyU.uHor },
      vertex: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragment: /* glsl */ `varying vec3 vP; uniform vec3 uHor2;
        #include <kit>
        ${OMBRES}
        void main(){ float d=distance(cameraPosition,vP); vec3 v=normalize(cameraPosition-vP);
          float rip=vnoise(vec3(vP.x*.9,uTime*.35,vP.z*.9))*.6+vnoise(vec3(vP.x*2.6+4.,uTime*.6,vP.z*2.6))*.4;
          float f=pow(1.-max(v.y,0.),4.);
          vec3 c=mix(vec3(.006,.013,.032)+uHor2*f*.8+vec3(.85,.3,.1)*f*(.08+.34*rip*rip),mix(vec3(.1,.17,.24),vec3(.95,.58,.36),f)*(.7+.4*rip),uJour)+vec3(1.,.6,.25)*uTreeGlow*smoothstep(.62,.9,rip)*.18;
          // le sapin se reflète : on suit le rayon renvoyé par l'eau jusqu'à l'axe du tronc
          if(uVue>.5){ vec3 rr=reflect(-v,normalize(vec3((rip-.5)*.1,1.,(vnoise(vP*1.7+9.)-.5)*.1))); float a=dot(rr.xz,rr.xz), s=-dot(vP.xz,rr.xz)/a;
            if(s>0.){ float hh=vP.y+rr.y*s, lat=length(vP.xz+rr.xz*s), R=19.5*(1.-hh/63.); float in1=smoothstep(R+.8,R-1.2,lat)*step(hh,63.);
              float gu=smoothstep(.55,1.,sin(hh*1.15+lat*.2)); vec3 q=vec3(floor(hh*1.4),floor(lat*1.4),1.); float b=step(.72,hash1(q));
              vec3 cs=mix(vec3(.03,.09,.04),vec3(.12,.24,.1),uJour)+uTreeGlow*(vec3(1.,.62,.24)*(.12+.5*gu)+b*vec3(1.3,.5,.35)*.5); c=mix(c,cs,in1*.82*(.55+.45*smoothstep(.2,.7,rip))); c+=vec3(1.6,1.1,.5)*uTreeGlow*exp(-length(vec2(lat,hh-63.))*.55); } }
          gl_FragColor=vec4(brume(withFog(c,d),vP,d),.72+.2*rip); }`,
    }))
    water.position.set(LAGUNE.x, wy, LAGUNE.z); water.renderOrder = 5; far.add(water)
  }

  // ---------- la statue de l'Amazone ----------
  const statue = new THREE.Mesh(mergeGeometries([statueGeometry(tier.name === 'bas' ? 0.17 : 0.125), B(4.6, 0.9, 3.4, 0, -0.42, 0, [0.15, 0.115, 0.1]), B(6.2, 0.45, 4.8, 0, -1.0, 0, [0.11, 0.085, 0.075])]), farMat({ spots: 1, grain: 2 }))
  statue.scale.setScalar(2.55); far.add(statue)
  const place = (aspect) => { // assez près du bord pour laisser la vedette au sapin
    const q = aspect > 1.15 ? spot(clamp(36.6 * aspect - 10, 43, 64), 62) : spot(39, 66)
    const e = aspect > 1.15 ? lieux.etoile : spot(-49, 82); if (monuments[2]) { const m = monuments[2].m; m.position.set(e.x, hill(e.x, e.z) + 0.2, e.z); m.rotation.y = Math.atan2(-e.x, -e.z); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; monuments[2].p.set(e.x, m.position.y + 18, e.z) }
    statue.position.set(q.x, hill(q.x, q.z) + 2.6, q.z); statue.rotation.y = AZ + (aspect > 1.15 ? -0.12 : 0); statue.updateMatrix(); statue.matrixWorldNeedsUpdate = true
  }

  // ---------- les autres monuments ----------
  const monuments = [{ nom: 'L’Amazone de Cotonou', p: new THREE.Vector3(), r: 10 }, { nom: 'Bio Guéra, le cavalier de la résistance', p: new THREE.Vector3(), r: 9 }]
  const poser = (geo, q, s, y, spots = 1, grain = 1) => { const m = new THREE.Mesh(geo, farMat({ spots, grain })); m.position.set(q.x, hill(q.x, q.z) + y, q.z); m.rotation.y = Math.atan2(-q.x, -q.z); m.scale.setScalar(s); far.add(m); return m }
  for (const [geo, q, s, y, nom, h, r, lum] of [
    [etoileRouge(tier.name === 'bas' ? 0.13 : 0.085), lieux.etoile, 1, 0.2, 'La place de l’Étoile Rouge, à Cotonou', 18, 9, 0.55], [palaisAbomey(), lieux.palais, 1.2, 0, 'Les palais royaux d’Abomey', 4, 15, 0.3],
  ]) { const m = poser(geo, q, s, y, lum); monuments.push({ nom, m, p: m.position.clone().setY(m.position.y + h), r }) }
  monuments.push({ nom: 'Ganvié, la cité sur l’eau', p: new THREE.Vector3(LAGUNE.x, LH + 3, LAGUNE.z), r: 13 })
  const bio = poser(bioGuera(tier.name === 'bas' ? 0.2 : 0.16), lieux.palais, 2.3, 0, 0.45, 2)
  const placeStatue = place
  const placeTout = (aspect) => { // Bio Guéra tient compagnie à l'Amazone quand l'écran est assez large, sinon on le trouve en tournant
    placeStatue(aspect)
    const q = aspect > 1.6 ? spot(46, 92) : spot(24, -90)
    bio.position.set(q.x, hill(q.x, q.z) + 4.4, q.z); bio.rotation.y = AZ + (aspect > 1.6 ? Math.PI - 0.35 : Math.PI + 0.3); bio.updateMatrix(); bio.matrixWorldNeedsUpdate = true
    monuments[0].p.copy(statue.position).y += 12; monuments[1].p.copy(bio.position).y += 9
  }

  // ---------- les villageois et leurs lampes ----------
  const pieds = []
  {
    const r = rng(2612), C = [0xb3141f, 0xe7a52c, 0x16467e, 0x0f7a55, 0xd9571c, 0x8e1a5a, 0xe9dcc4, 0x1a9a9a], cl = new THREE.Color(), L = [[], []]
    for (let i = 0; i < (tier.name === 'bas' ? 44 : 78); i++) { const g = Math.floor(i / 4), a0 = ((g * 0.331 + (i % 4) * 0.062 + r.range(-0.03, 0.03) - AZ + 25.1327) % 6.2832) / 6.2832, a = AZ + 0.6 + a0 * (6.2832 - 1.2), // ils laissent la place devant les cadeaux
        rr = 24.5 + (g % 3) * 2.6 + r.range(-0.8, 0.8), x = Math.sin(a) * rr, z = Math.cos(a) * rr, s = i % 4 === 3 ? r.range(0.85, 1.05) : r.range(1.4, 1.65); L[i % 2].push({ x, y: hill(x, z) - 0.15, z, s, rot: Math.atan2(-x, -z) + r.range(-0.35, 0.35) }) }
    pieds.push(...L.flat())
    L.forEach((l, k) => { const m = scatter(k ? homme() : femme(), l, farMat({ efface: 0, danse: 1 })); l.forEach((_, i) => m.setColorAt(i, cl.setHex(r.pick(C)))) })
  }

  // ---------- buissons et lanternes sur la plaine ----------
  {
    const r = rng(505), touffe = (() => { // longues feuilles arquées
      const pos = []
      for (let i = 0; i < 17; i++) {
        const a = i * 2.4, out = r.range(0.7, 2.1), h = r.range(1.3, 2.5), w = r.range(0.13, 0.24), c = Math.cos(a), z = Math.sin(a), at = (k) => [c * out * k * k + c * 0.1, h * (1.9 * k - 1.05 * k * k), z * out * k * k + z * 0.1], L = [0.8, 1, 0.75, 0]
        for (let k = 0; k < 3; k++) { const p = at(k / 3), q = at((k + 1) / 3), u = w * L[k], v = w * L[k + 1], A = [p[0] - z * u, p[1], p[2] + c * u], B1 = [p[0] + z * u, p[1], p[2] - c * u], C = [q[0] - z * v, q[1], q[2] + c * v], E = [q[0] + z * v, q[1], q[2] - c * v]; pos.push(...A, ...B1, ...C); if (v) pos.push(...B1, ...E, ...C) }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return tag(g, [0.075, 0.13, 0.035])
    })()
    const lanterne = mergeGeometries([B(0.16, 3.6, 0.16, 0, 1.8, 0, BOIS), B(0.9, 0.12, 0.12, 0.35, 3.5, 0, BOIS), tag(new THREE.CylinderGeometry(0.26, 0.2, 0.6, 8).translate(0.7, 3.0, 0), [3.4, 1.9, 0.65]), tag(new THREE.ConeGeometry(0.36, 0.25, 8).translate(0.7, 3.42, 0), CHAUME)])
    const b = [], l = []
    for (let g = 0; g < 900 && b.length < 90; g++) { const a = r() * 6.283, rr = r.range(38, 120), x = Math.sin(a) * rr, z = Math.cos(a) * rr; if (Math.hypot(x - LAGUNE.x, z - LAGUNE.z) > LAGUNE.r * 1.3 && Math.abs(profOf(x, z) - ROUTE) > 5 && !(profOf(x, z) < 0 && profOf(x, z) > -60 && Math.abs(latOf(x, z)) < 24)) b.push({ x, z, s: r.range(0.8, 1.9), rot: a }) }
    for (let i = 0; i < 9; i++) { const q = spot(14 + i * 13, ROUTE + 4.2); l.push({ ...q, s: 1.35, rot: AZ + 1.6 }) }
    for (let i = 0; i < 14; i++) { const a = i * 0.449 + 0.2, q = { x: Math.sin(a) * 37, z: Math.cos(a) * 37 }; if (Math.hypot(q.x - LAGUNE.x, q.z - LAGUNE.z) > LAGUNE.r * 1.15 && !(profOf(q.x, q.z) < 0 && Math.abs(latOf(q.x, q.z)) < 15)) l.push({ ...q, s: 1.35, rot: a }) }
    scatter(touffe, b); scatter(lanterne, l)
  }

  // ---------- un zémidjan passe sur la piste ----------
  const passager = new THREE.Mesh(mergeGeometries([B(0.32, 0.7, 0.42, -0.52, 1.36, 0, [0.12, 0.32, 0.5]), tag(new THREE.SphereGeometry(0.2, 10, 8).translate(-0.5, 1.9, 0), [0.07, 0.035, 0.02]), B(0.42, 0.42, 0.42, -0.52, 2.32, 0, [0.6, 0.03, 0.05]), B(0.44, 0.44, 0.1, -0.52, 2.32, 0, [0.9, 0.6, 0.15])]), farMat())
  const zem = new THREE.Mesh(mergeGeometries([
    ...[-0.75, 0.75].map((x) => tag(new THREE.TorusGeometry(0.36, 0.1, 6, 14).translate(x, 0.4, 0), [0.03, 0.03, 0.035])),
    B(1.3, 0.32, 0.26, 0, 0.72, 0, [0.4, 0.04, 0.03]), B(0.9, 0.12, 0.3, -0.35, 0.95, 0, [0.04, 0.035, 0.035]), B(0.1, 0.8, 0.08, 0.66, 0.8, 0, TOLE),
    // le conducteur, vu de près depuis la selle : chemise jaune, bras sur le guidon, casque
    tag(new THREE.CapsuleGeometry(0.2, 0.42, 5, 14).scale(0.88, 1, 1.12).translate(-0.05, 1.34, 0), JAUNE), tag(new THREE.SphereGeometry(0.17, 12, 8).scale(0.9, 0.55, 1.75).translate(-0.03, 1.6, 0), JAUNE), ...[-1, 1].flatMap((s) => [tag(tube([0, 1.58, s * 0.26], [0.3, 1.36, s * 0.34], 0.085, 0.07), JAUNE), tag(tube([0.3, 1.36, s * 0.34], [0.62, 1.3, s * 0.3], 0.06, 0.045), [0.1, 0.05, 0.03]), tag(tube([-0.05, 1.05, s * 0.14], [0.42, 0.95, s * 0.2], 0.12, 0.1), [0.05, 0.06, 0.12]), tag(tube([0.42, 0.95, s * 0.2], [0.36, 0.45, s * 0.22], 0.09, 0.07), [0.05, 0.06, 0.12])]),
    B(0.12, 0.05, 0.05, -0.23, 1.38, 0, [0.12, 0.09, 0.05]), tag(tube([0.62, 1.3, -0.36], [0.62, 1.3, 0.36], 0.03, 0.03), [0.05, 0.05, 0.055]), tag(tube([0, 1.72, 0], [0, 1.86, 0], 0.09, 0.09), [0.1, 0.05, 0.03]), tag(new THREE.SphereGeometry(0.21, 18, 12).scale(1.08, 1, 0.95).translate(0, 1.98, 0), [0.9, 0.56, 0.03]), tag(new THREE.TorusGeometry(0.212, 0.018, 6, 24).rotateX(H2).scale(1.08, 1, 0.95).translate(0, 1.95, 0), [0.06, 0.05, 0.05]),
    ...[-1, 1].flatMap((s) => [tag(tube([0.6, 1.3, s * 0.3], [0.52, 1.55, s * 0.42], 0.012, 0.012), [0.08, 0.08, 0.08]), tag(new THREE.SphereGeometry(0.075, 10, 6).scale(0.35, 0.8, 1).translate(0.51, 1.6, s * 0.43), [0.3, 0.32, 0.36])]),
    tag(new THREE.SphereGeometry(0.15, 8, 6).translate(0.82, 1.02, 0), [9, 6.5, 3.4]), tag(new THREE.SphereGeometry(0.07, 6, 5).translate(-0.98, 0.9, 0), [5, 0.3, 0.1]),
  ]), farMat({ efface: 0 })); zem.scale.setScalar(2.1); zem.add(passager); far.add(zem)
  // les postes d'observation : où se tenir et vers où regarder, dans le repère de chaque monument
  const pv = new THREE.Vector3(), local = (m, x, y, z, o = pv) => o.set(x, y, z).applyMatrix4(m.matrixWorld)
  const tour = { a: AZ - 0.5, mis: false } // position du zémidjan sur l'anneau
  const vues = {
    etoile: (o) => { const m = monuments[2].m; m.updateMatrixWorld(true); local(m, 2.5, 36.1, -5.4, o.pos); o.look.set(0, 32, 0); o.fov = 56 },
    amazone: (o) => { const s = statue.position, k = 1 / Math.hypot(s.x, s.z), dx = s.x * k, dz = s.z * k; o.pos.set(s.x + dx * 15 - dz * 7.6, s.y + 20.5, s.z + dz * 15 + dx * 7.6); o.look.set(0, 27, 0); o.fov = 54 },
    palais: (o) => { const m = monuments[3].m; m.updateMatrixWorld(true); local(m, 0.4, 2.7, 5.6, o.pos); o.look.set(0, 24.5, 0); o.fov = 62 },
    ganvie: (o, t, still) => { const k = still ? 0 : t; o.pos.copy(pirogue.position); local(pirogue, -4.3, 3.3, 0, o.pos); o.look.set(0, 17.5 + 0.5 * Math.sin(k * 0.6), 0); o.fov = 66 },
    zem: (o, t, still) => { zem.updateMatrixWorld(true); if (o.tall) local(zem, -2.9, 3, 2.2, o.pos); else local(zem, -1.5, 2.42, 0.16, o.pos); const c = Math.cos(tour.a), s = Math.sin(tour.a), v = o.tall ? 0.8 : 1.05, d = o.tall ? 0.88 : 0.8; o.look.set(o.pos.x + (c * v - s * d) * 30, o.tall ? 14 : 11.5, o.pos.z + (-s * v - c * d) * 30); o.fov = o.tall ? 74 : 68 },
  }
  // la pirogue du visiteur
  const pirogue = new THREE.Mesh((() => {
    const g = new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, H2, H2), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x * 5, p.getY(i) * 0.62 + 0.62 + 0.62 * x * x * x * x, p.getZ(i) * 0.82 * (1 - 0.25 * x * x)) }
    g.computeVertexNormals(); const bois = [0.17, 0.085, 0.04], P = [tag(g, bois)]
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const e = (k) => { const x = -1 + (k / 14) * 2, q = Math.sqrt(Math.max(0, 1 - x * x)); return [x * 5, 0.62 + 0.62 * x ** 4, s * q * 0.82 * (1 - 0.25 * x * x)] }; P.push(tag(tube(e(i), e(i + 1), 0.055, 0.055, 5), [0.28, 0.14, 0.06])) }
    for (const x of [-1.6, 0.6, 2.4]) P.push(B(0.34, 0.07, 1.45, x, 0.5, 0, [0.24, 0.13, 0.06]))
    // lampe à la proue, nasse et filet, pagaie posée
    P.push(tag(tube([4.1, 0.9, 0], [4.25, 2.1, 0], 0.035, 0.03), BOIS), tag(tube([4.25, 2.1, 0], [3.8, 2.12, 0], 0.025, 0.02), BOIS), tag(new THREE.CylinderGeometry(0.15, 0.12, 0.3, 10).translate(3.8, 1.88, 0), [4.2, 2.3, 0.8]), tag(new THREE.ConeGeometry(0.21, 0.14, 10).translate(3.8, 2.1, 0), CHAUME))
    P.push(tag(new THREE.CylinderGeometry(0.3, 0.38, 0.62, 12, 4, true).translate(1.5, 0.75, 0.12), [0.42, 0.27, 0.11]), tag(new THREE.TorusGeometry(0.3, 0.035, 5, 16).rotateX(H2).translate(1.5, 1.06, 0.12), [0.5, 0.33, 0.14]))
    P.push(tag(tube([-1.4, 0.62, 0.5], [2.2, 0.62, 0.62], 0.03, 0.03), [0.3, 0.17, 0.08]), tag(new THREE.SphereGeometry(1, 10, 6).scale(0.42, 0.03, 0.14).translate(2.5, 0.63, 0.63), [0.3, 0.17, 0.08]))
    return mergeGeometries(P)
  })(), farMat({ efface: 0, grain: 1 })); far.add(pirogue)
  let poste = null
  const update = (t, still) => {
    const x = LAGUNE.x + 2.6 + (still ? 0 : 0.7 * Math.sin(t * 0.13)), z = LAGUNE.z - 5.6 + (still ? 0 : 1.1 * Math.sin(t * 0.09))
    pirogue.position.set(x, wy - 0.12 + (still ? 0 : 0.05 * Math.sin(t * 1.1)), z); pirogue.rotation.set(still ? 0 : 0.02 * Math.sin(t * 0.9), Math.atan2(z, -x) + (still ? 0 : 0.05 * Math.sin(t * 0.17)), 0, 'YXZ'); pirogue.updateMatrix(); pirogue.matrixWorldNeedsUpdate = true; pirogue.updateMatrixWorld(true)
    passager.visible = poste !== 'zem'
    if (poste === 'zem') { // il emmène le visiteur autour du sapin
      const dt = clamp(t - (tour.t ?? t), 0, 0.1); tour.t = t; if (!still) tour.a += dt * 0.125
      const s = Math.sin(tour.a), c = Math.cos(tour.a), X = s * ANNEAU, Z = c * ANNEAU
      zem.position.set(X, hill(X, Z) - 0.1 + (still ? 0 : 0.045 * Math.abs(Math.sin(t * 9)) + 0.05 * Math.sin(t * 1.7)), Z); zem.rotation.y = tour.a; zem.updateMatrix(); zem.matrixWorldNeedsUpdate = true; return
    }
    tour.t = undefined
    // il arrive de la droite, disparaît derrière le sapin, puis repart
    const T = 34, k = ((t + 8) % T) / T, back = k > 0.5, l = still ? 46 : back ? lerp(0, 118, (k - 0.5) * 2) : lerp(118, 0, k * 2)
    const q = spot(l, ROUTE - Math.sin((D.x * l) * 0.05) * 1.2)
    zem.position.set(q.x, hill(q.x, q.z) - 0.12 + (still ? 0 : 0.05 * Math.abs(Math.sin(t * 9))), q.z); zem.rotation.y = Math.atan2(-D.z, D.x) + (back ? 0 : Math.PI); zem.updateMatrix(); zem.matrixWorldNeedsUpdate = true
  }

  // ---------- touffes d'herbe au pied ----------
  {
    const r = rng(12), pos = []
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, l = r.range(0.25, 0.6), o = r.range(0.1, 0.35), w = 0.022; const x = Math.cos(a), z = Math.sin(a); pos.push(-z * w + x * 0.04, 0, x * w + z * 0.04, z * w + x * 0.04, 0, -x * w + z * 0.04, x * o, l, z * o) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    const n = tier.name === 'bas' ? 220 : 420, m = new THREE.InstancedMesh(tag(g, [0.3, 0.24, 0.07]), material({
      side: THREE.DoubleSide,
      vertex: `attribute vec3 col; varying vec3 vC;
        #include <kit>
        void main(){ vec4 w=instanceMatrix*vec4(position,1.); w.x+=sin(uTime*1.3+w.x*2.)*.05*position.y*uWind; vec3 c=col*(.35+position.y*1.3)*baseLight(w.xyz,vec3(0.,1.,0.),.8); c+=col*vec3(1.,.6,.28)*uTreeGlow*.7; vC=withFog(c,distance(cameraPosition,w.xyz)); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragment: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`,
    }), n)
    for (let i = 0; i < n; i++) { const a = R() * 6.283, rr = 3.5 + 34 * Math.pow(R(), 1.1), x = Math.sin(a) * rr, z = Math.cos(a) * rr; mObj.position.set(x, hill(x, z) - 0.18, z); mObj.scale.setScalar(R.range(0.6, 1.5)); mObj.rotation.set(0, R() * 6, 0); mObj.updateMatrix(); m.setMatrixAt(i, mObj.matrix) }
    m.frustumCulled = false; group.add(m)
  }

  // ---------- lucioles et poussière dorée ----------
  const nS = tier.snow
  const sg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2))
  const seed = new Float32Array(nS * 4); for (let i = 0; i < nS * 4; i++) seed[i] = R()
  sg.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4)); sg.instanceCount = nS
  const snowU = { uAmount: { value: 0.5 }, uBox: { value: 22 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSize: { value: 0.045 }, uLuciole: { value: 0 } }
  const snow = new THREE.Mesh(sg, material({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: snowU,
    vertex: /* glsl */ `attribute vec4 iS; uniform float uAmount,uBox,uSize,uLuciole; varying vec2 vU; varying float vA; varying vec3 vL;
      #include <kit>
      void main(){
        vU=position.xy; vec3 q=iS.xyz*uBox; q.y+=uTime*(.05+.12*iS.w); q.x+=sin(uTime*.35+iS.w*40.)*1.3; q.z+=cos(uTime*.28+iS.x*40.)*1.3; q.y+=sin(uTime*.5+iS.z*30.)*.5;
        vec3 p=mod(q-cameraPosition,uBox)-uBox*.5+cameraPosition;
        vec4 mv=viewMatrix*vec4(p,1.); float d=length(mv.xyz);
        float s=uSize*(.5+iS.w)*(uBox/22.)*(1.+1.6*smoothstep(3.,.6,d))*mix(1.,1.5,uLuciole);
        float bl=pow(max(0.,sin(uTime*(.7+iS.y)+iS.w*50.)),3.);
        vL=mix(ambient(vec3(0,1,0))*1.6+pointLight(p,vec3(0,1,0),uGuideP,uGuideC,.3,3.)*.7+vec3(1.,.7,.4)*uTreeGlow*.25, vec3(1.5,1.9,.45)*bl, uLuciole*step(.45,iS.y));
        vA=step(iS.x*.999,uAmount)*smoothstep(.4,1.6,d)*smoothstep(uBox*.5,uBox*.3,d)*step(.02,p.y);
        mv.xy+=position.xy*s; gl_Position=projectionMatrix*mv; }`,
    fragment: `varying vec2 vU; varying float vA; varying vec3 vL; uniform vec3 uTint; void main(){ float r=length(vU); if(r>1.||vA<.01) discard; gl_FragColor=vec4(vL*uTint*vA*smoothstep(1.,.2,r),1.); }`,
  }))
  snow.frustumCulled = false; snow.renderOrder = 22
  group.add(snow)

  // ---------- ombres portées du décor ----------
  const plan = carte && material({ side: THREE.DoubleSide, vertex: `void main(){
      #ifdef USE_INSTANCING
      mat4 m=modelMatrix*instanceMatrix;
      #else
      mat4 m=modelMatrix;
      #endif
      gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }`, fragment: `void main(){ gl_FragColor=vec4(1.); }` })
  const lampe = new THREE.OrthographicCamera(-125, 125, 85, -50, 1, 640); lampe.layers.set(3)
  far.traverse((o) => { if (o.isMesh && o.renderOrder !== 5) o.layers.enable(3) })
  const ombres = (renderer, scene, k) => { // redessinées seulement quand le soleil bouge
    ombre.uOmbK.value = k; if (!carte || k < 0.01) return
    lampe.position.copy(U.uMoonDir.value).multiplyScalar(320); lampe.lookAt(0, 0, 0); lampe.updateMatrixWorld(true)
    scene.overrideMaterial = plan; renderer.setRenderTarget(carte); renderer.autoClear = true
    ombre.uOmb.value = null; renderer.render(scene, lampe); ombre.uOmb.value = carte.depthTexture
    renderer.setRenderTarget(null); scene.overrideMaterial = null
    ombre.uOmbM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(lampe.projectionMatrix).multiply(lampe.matrixWorldInverse)
  }

  // ---------- ombres douces au pied des villageois, tournées vers l'extérieur ----------
  {
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-H2).translate(0, 0, 0.5), m = new THREE.InstancedMesh(q, material({
      transparent: true, depthWrite: false,
      vertex: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragment: `varying vec2 vU; uniform float uTreeGlow,uJour,uVue; void main(){ float l=1.-vU.y; float w=mix(.2,.5,l); float a=smoothstep(w,w*.25,abs(vU.x-.5))*smoothstep(0.,.06,l)*pow(max(1.-l,0.),1.4); gl_FragColor=vec4(.05,.012,.01,a*.62*uVue*min(1.,uTreeGlow*1.6)*(1.-uJour)); }`,
    }), pieds.length)
    pieds.forEach((p, i) => { mObj.position.set(p.x, hill(p.x, p.z) - 0.05, p.z); mObj.rotation.set(0, Math.atan2(p.x, p.z), 0); mObj.scale.set(1.5 * p.s, 1, 3.6 * p.s); mObj.updateMatrix(); m.setMatrixAt(i, mObj.matrix) })
    m.frustumCulled = false; m.renderOrder = 4; far.add(m)
  }

  placeTout(1.7); update(0, true)
  return { group, far, skyU, snowU, ground, place: placeTout, update, monuments, vues, ombres, set poste(v) { poste = v }, get poste() { return poste } }
}
