/* MIWORU - © 2026 Lars Kröger. Alle Rechte vorbehalten. Kopie, Weitergabe und Weiterverwendung ohne schriftliche Genehmigung untersagt. */
// MIWORU – Spielcode (Stand Prototyp 0.6).
// Noch eine einzige Datei; wird schrittweise in Module aufgeteilt (Strecke, Gelände, Vegetation, Figuren, HUD).
import './legacycolor.js';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import './style.css';
import { straightenLegs } from './deerpose.js';
import { makeGroup, GROUP_COLORS } from './group.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Trainer, ClickPad, HeartRate, BLE_OK, DIAG } from './ble.js';
import { Rec, shareTCX } from './strava.js';
import { AUDIO } from './audio.js';
import { LOCKED, hasPass, checkPass, redeem, payConfig, loadPayPal, payCreate, payCapture } from './unlock.js';
const ROUTE_JSON=import.meta.glob('./routes/*.json');   // Mittellinie jeder Strecke wird erst beim Start der gewaehlten Strecke geladen (vorher stecken alle 21 im Startpaket, rund 5 MB)
const RJF={"buellberg":"buellberg","tour2":"miworu","wuppertal2":"wuppertal2","hagen":"hagen","iserlohn":"iserlohn","ibenstein":"ibenstein","deikamm":"deikamm","hemer":"hemer","dortmund":"dortmund","witberg":"witberg","hagen2":"hagen2","iserlohn2":"iserlohn2","iceland":"iceland","davos2":"davos2","madeira":"madeira","dyfi":"dyfi","tibet":"tibet","goldsee":"goldsee","hacklberg":"hacklberg","basenato":"basenato"};
const SURF_FILES=import.meta.glob('./routes/*.surf.json');   // Streckendaten werden pro Strecke nachgeladen (nicht mehr alle im Startpaket)
// Strecken: Standard ist MIWORU, andere per ?route=
const ROUTES={tour2:{data:null,label:'MIWORU',surf:'miworu',btn:'MIWORU',nhn0:52,place:'Bergkamen',dem:'miworu'},wuppertal2:{data:null,label:'Whopperthal',surf:'wuppertal2',btn:'Whopperthal',nhn0:127,place:'Whopperthal',dem:'wuppertal'},hagen:{data:null,label:'Hagmoor',surf:'hagen',btn:'Hagmoor',nhn0:216,place:'Hagmoor',dem:'hagen'},iserlohn:{data:null,label:'Isehorst',surf:'iserlohn',btn:'Isehorst',nhn0:245,place:'Isehorst',dem:'iserlohn'},ibenstein:{data:null,label:'Bad Ibenstein',surf:'ibenstein',btn:'Bad Ibenstein',nhn0:125,place:'Bad Ibenstein',dem:'ibenstein'},deikamm:{data:null,label:'Deikamm',surf:'deikamm',btn:'Deikamm',nhn0:161,place:'Deikamm',dem:'deikamm'},hemer:{data:null,cut:[[6391,6489]],label:'Hemstein',surf:'hemer',btn:'Hemstein',nhn0:286,place:'Hemstein',dem:'hemer'},buellberg:{merge:true,data:null,label:'Bölkamp',surf:'buellberg',btn:'Bölkamp',nhn0:155,place:'Bölkamp',dem:'buellberg'},dortmund:{data:null,label:'Dorbach',surf:'dortmund',btn:'Dorbach',nhn0:95,place:'Dorbach',dem:'dortmund'},witberg:{data:null,label:'Witberg',surf:'witberg',btn:'Witberg',nhn0:76,place:'Witberg',dem:'witberg'},hagen2:{data:null,label:'Hagfeld',surf:'hagen2',btn:'Hagfeld',nhn0:174,place:'Hagfeld',dem:'hagen2'},iserlohn2:{data:null,label:'Isebrink',surf:'iserlohn2',btn:'Isebrink',nhn0:244,place:'Isebrink',dem:'iserlohn2'},iceland:{data:null,label:'Iceland',surf:'iceland',btn:'Iceland',nhn0:250,place:'Hengill',dem:'iceland',alp:true,isl:true},davos2:{data:null,label:'Alps Epic',surf:'davos2',btn:'Alps Epic',nhn0:973,place:'Davos',dem:'davos2',alp:true},madeira:{data:null,label:'Madeira',surf:'madeira',btn:'Madeira',nhn0:28,place:'Madeira',dem:'madeira',mad:true},dyfi:{data:null,label:'Dyfi Valley',surf:'dyfi',btn:'Dyfi Valley',nhn0:11,place:'Machynlleth',dem:'dyfi',sco:true},tibet:{data:null,label:'Tibet Trail',surf:'tibet',btn:'Tibet Trail',nhn0:1484,place:'Vinschgau',dem:'tibet',alp:true},goldsee:{data:null,label:'Goldsee Bimbam',surf:'goldsee',btn:'Goldsee Bimbam',nhn0:905,place:'Trafoi',dem:'goldsee',alp:true},hacklberg:{data:null,label:'Hacklberg Trail',surf:'hacklberg',btn:'Hacklberg',nhn0:986,place:'Saalbach',dem:'hacklberg',alp:true},basenato:{data:null,label:'Basenato Longrun',surf:'basenato',btn:'Basenato',nhn0:132,place:'Finale Ligure',dem:'basenato'},};
let RKEY=new URLSearchParams(location.search).get('route');
const IPHONE=/iPhone|iPod/.test(navigator.userAgent),phBlock=k=>IPHONE&&k!=='tour2';   // iPhone: nur MIWORU (zu wenig Speicher, Safari beendet den Tab bei den anderen); iPad und Mac fahren alles
let PH_BLOCKED=false;if(RKEY&&phBlock(RKEY)){PH_BLOCKED=true;RKEY=null;}
let PAYWALL=null;   // gewuenschte, noch gesperrte Strecke: es startet MIWORU und das Freischalt-Fenster oeffnet sich
if(LOCKED.indexOf(RKEY)>=0&&!(await checkPass())){PAYWALL=RKEY;RKEY=null;}
const AUTOR=!RKEY&&!PAYWALL;   // Startseite ohne gewaehlte Strecke: Hintergrund ist ein Standbild (kein Dauerflug)
const LITE=AUTOR;   // Startseite ohne gewaehlte Strecke: nur Gelaende/Umgebung fuer den Menue-Hintergrund; Gebaeude, Hoehenraster, Baumkronen, Objekte, Strassen, Luftbild laedt erst die gewaehlte Strecke nach dem Seitenwechsel
if(!RKEY&&!PAYWALL){const _pool=IPHONE?['tour2']:['tour2','iserlohn','buellberg'];RKEY=_pool[Math.floor(Math.random()*_pool.length)];}   // Startbild: ohne ?route= fliegt die Kamera ueber eine zufaellige Strecke (ohne Support-Zugang nur die freie)   // Startbild ohne gewaehlte Strecke: nur leichte Strecken (2,9-5,2 MB), nicht mehr zufaellig Witberg (57 MB) - sonst lud das Menue schon eine Riesenstrecke
const RT=ROUTES[RKEY]||ROUTES.tour2;
if(RT&&!RT.custom&&!RT.data){const _rk=Object.keys(ROUTES).find(k=>ROUTES[k]===RT),_jk='./routes/'+RJF[_rk]+'.json';const _m=await ROUTE_JSON[_jk]();RT.data=_m.default||_m;}   // nur die aktive Strecke laden
const DVL=!!(RT&&/^(davos|tibet|goldsee)/.test(RT.dem||'')),STW=!!(RT&&/^(tibet|goldsee)$/.test(RT.dem||''));   // DVL: Hochgebirge mit Geroell ueber der Baumgrenze; STW: dazu graue Steinwueste ab ca. 2400 m (Tibet Trail, Goldsee)
const MITT=RT.data;
const WILD=(['tour2','dortmund','hagen','hagen2'].indexOf(RKEY)>=0||RKEY==null)?'root':RKEY==='hemer'?'stone':'mix';   // Charakter der Abfahrten: Wurzelstrecke (Halde, Dortmund, Hagen), Steinstrecke (Hemer), sonst gemischt
const W_ROOT=WILD==='root'?1.8:WILD==='stone'?0.85:RKEY==='buellberg'?1.9:1.15,W_STONE=WILD==='root'?0.4:WILD==='stone'?1.6:RKEY==='buellberg'?1.5:RKEY==='hemer'?1.35:1;   // Bölkamp/Hemstein: etwas mehr Steine als der Rest, sonst einheitlich
const MW=!!RT&&!RT.custom&&!!RT.dem;   // feste Strecken mit Geländedaten: Feinschliff (Unterwuchs, Wegzustand, Fassaden, Autos, Nightride, Nachbearbeitung)
// Echtes Geländemodell (DGM1 NRW, per npm run terrain erzeugt): Höhenraster in Dezimetern
const TERR=[];   // Gelaendekacheln (fuer die Bodenhoehe der Autos)
let _bp=0;const BOOT=(t,p)=>{const m=document.getElementById('bootmsg'),b=document.querySelector('#bootbar i');if(p!==undefined)_bp=p;if(m)m.textContent=t+' · '+_bp+' %';if(b&&p!==undefined)b.style.width=p+'%';return new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));};
await BOOT('Streckendaten werden geladen',5);
const GEL_F=import.meta.glob('./routes/*gelaende.json'),OSM_F=import.meta.glob('./routes/*umgebung.json'),LOD2_F=import.meta.glob('./routes/*.lod2.json'),CAN_F=import.meta.glob('./routes/*.canopy.json'),R1_F=import.meta.glob('./routes/*.dgm1.json'),STR_F=import.meta.glob('./routes/*.strassen.json'),OBJ_F=import.meta.glob('./routes/*.objekte.json'),LIF_F=import.meta.glob('./routes/*.lifte.json'),FERN_F=import.meta.glob('./routes/*.fern.json'),DOP_J=import.meta.glob('./routes/*.dop.json'),DOP_I=import.meta.glob('./routes/*.dop-*.jpg',{eager:true,query:'?url',import:'default'});
const DATA_KEY=(F,_,ext)=>Object.keys(F).find(k=>k.split('/').pop()===RT.dem+'.'+ext);   // Streckendaten: <strecke>.gelaende.json, <strecke>.umgebung.json usw.
const LZ=async(F,ext)=>{const k=DATA_KEY(F,0,ext);if(!k)return null;const m=await F[k]();return m.default||m;};
const _OK=!!RT&&!RT.custom;
const _FULL=_OK&&!LITE;
const [GEL_RAW,OSM_RAW,LOD2_RAW,CAN_RAW,R1_RAW,OBJ_RAW,DOP_RAW,SURF_RAW,STR_RAW]=await Promise.all([LZ(GEL_F,'gelaende.json'),_OK?LZ(OSM_F,'umgebung.json'):null,_FULL?LZ(LOD2_F,'lod2.json'):null,_FULL?LZ(CAN_F,'canopy.json'):null,_FULL?LZ(R1_F,'dgm1.json'):null,_FULL?LZ(OBJ_F,'objekte.json'):null,_FULL?LZ(DOP_J,'dop.json'):null,
  (async()=>{if(!RT)return null;const ov=Object.keys(SURF_FILES).find(k=>k.indexOf('/'+RT.surf+'.surf')>=0);if(!ov)return null;const m=await SURF_FILES[ov]();return m.default||m;})(),_FULL?LZ(STR_F,'strassen.json'):null]);
const FERN_RAW=(_OK&&(RT.alp||RT.mad||RT.sco))?await LZ(FERN_F,'fern.json'):null;   // grobes Fernmodell fuers Bergpanorama
let LIFTS=(_OK?await LZ(LIF_F,'lifte.json'):null)||[];   // Liftfahrten (Index-Bereiche im 2-m-Raster): werden uebersprungen
const GEL=(()=>{
  if(!GEL_RAW)return null;
  const g=GEL_RAW,bin=atob(g.dm),u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return {g:g,h:new Int16Array(u.buffer)};
})();
const CUS=!!RT&&!!RT.custom;   // eigene Strecke: ohne Höhenmodell und ohne OSM-Daten
const useDem=!!GEL&&!CUS;
function demH(x,z){
  const g=GEL.g,u=Math.max(0,Math.min(g.nx-1.001,(x-g.x0)/g.cell)),v=Math.max(0,Math.min(g.nz-1.001,(z-g.z0)/g.cell));
  const i=Math.floor(u),j=Math.floor(v),fu=u-i,fv=v-j,H=GEL.h,o=j*g.nx+i;
  return ((H[o]*(1-fu)+H[o+1]*fu)*(1-fv)+(H[o+g.nx]*(1-fu)+H[o+g.nx+1]*fu)*fv)/10;
}

// ================= Helfer =================
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const airU=()=>SHK.air?SHK.air.t/SHK.air.T:0,airH=()=>SHK.air?SHK.air.H*4*airU()*(1-airU()):0;
const TABS=[];   // Tables (Sprunghuegel): s0 = Beginn der Anfahrtsrampe, H = Hoehe; Profil: Rampe 3,2 m, Plateau 2,4 m, Landung 3,6 m
const smoothS=u=>u*u*(3-2*u),tabH=s=>{for(let i=0;i<TABS.length;i++){const t=TABS[i],u=s-t.s0;if(u<0)return 0;if(u>t.L)continue;if(t.K)return u<3.2?t.H*smoothS(u/3.2):t.H*(1-smoothS((u-3.2)/0.6));return u<3.6?t.H*smoothS(u/3.6):u<6.0?t.H:t.H*(1-smoothS((u-6.0)/4.2));}return 0;};
const tabD=s=>(tabH(s+0.4)-tabH(s-0.4))/0.8;
const BUMPS=[],FEAT=[],SHK={y:0,vy:0,r:0,vr:0,i:0,fi:0,w:0,wv:0,air:null};   // Stöße (Wurzeln/Steine) -> Cockpit ruppelt
let BGAIN=null;const BEREF=360;   // Ziel-Stossenergie je km fuer alle Strecken (gemessen: MIWORU 420, Hagmoor 593, Isebrink 608 -> etwas weniger Lenkerschlag, ueberall gleich stark)
function bumpE(){let E=0;BUMPS.forEach(b=>{const p=b.q?0.92:b.a>0.6?0.7:0.45;E+=p*b.a*b.a*Math.min(1.6,Math.max(0.2,b.o1-b.o0));});return E/Math.max(0.5,N*SEG/1000);}
function bumpGain(){if(BGAIN!==null)return BGAIN;const e=bumpE();BGAIN=Math.max(0.45,Math.min(1.8,Math.sqrt(BEREF/Math.max(1e-6,e))))*(RKEY==='buellberg'?1.15:1);return BGAIN;}   // Lenkerschlaege: alle Strecken auf gleiche Gesamtstaerke bringen (Isebrink etc. nicht wilder als der Rest)
const lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrapA=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
let _seed=20261113;
const rnd=()=>{_seed=(_seed*16807)%2147483647;return _seed/2147483647;};
function hash2(ix,iz){let n=(Math.imul(ix,374761393)+Math.imul(iz,668265263))|0;n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;return (n>>>0)/4294967296;}
function vn(x,z){const ix=Math.floor(x),iz=Math.floor(z);let fx=x-ix,fz=z-iz;fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz);
  const a=hash2(ix,iz),b=hash2(ix+1,iz),c=hash2(ix,iz+1),d=hash2(ix+1,iz+1);return a+(b-a)*fx+(c-a)*fz+(a-b-c+d)*fx*fz;}
function fbm(x,z){return vn(x,z)*0.5+vn(x*2.1+5.3,z*2.1+1.7)*0.25+vn(x*4.3+9.1,z*4.3+3.3)*0.15+vn(x*8.7,z*8.7)*0.1;}
const C=h=>new THREE.Color(h).convertSRGBToLinear();
function bbLegacy(root){   // Hoehe wie in three r128: Geometrie-Box je Mesh mal Weltmatrix, ohne Skelett-Pose (r160 liefert bei SkinnedMesh sonst andere Masse)
  const box=new THREE.Box3();root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&o.geometry){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
  return box;}
const L3=h=>{const c=C(h);return [c.r,c.g,c.b];};
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
// Island (Hengill/Landmannalaugar-Stil): schwarze Lava und Geroell, bunte Rhyolith-Haenge in Baendern (ocker/gelb/rost/beige/rosa), leuchtend gruene Moospolster, Schneeflecken hoch oben
const ISL_RH=[L3(0x8f7d5e),L3(0x9a7338),L3(0x8a4a2a),L3(0x6a4a34),L3(0xa08a50),L3(0x7a3a2a)],ISL_MS=[L3(0x2a3516),L3(0x3c4c1a),L3(0x56662a),L3(0x70793a)],ISL_DK=L3(0x24211f),ISL_SC=L3(0x5a5652),ISL_SN=L3(0xdfe3e6);
function islColor(x,z,el,sl){
  const nA=fbm(x/55+11,z/55+3),nB=fbm(x/9+2,z/9+8),nC=fbm(x/2.2,z/2.2+5),nD=fbm(x/120+5,z/120+80),ss=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  let c=mix3(ISL_DK,ISL_SC,ss(0.35,0.7,nB)*0.8);
  const rhW=ss(0.1,0.28,sl)*ss(300,420,el)*(0.55+0.45*ss(0.3,0.55,nD)),bnd=el*0.05+nA*5+nD*3,bi=((bnd%6)+6)%6,i0=Math.floor(bi);
  c=mix3(c,mix3(ISL_RH[i0%6],ISL_RH[(i0+1)%6],ss(0.3,0.7,bi-i0)),Math.min(1,rhW)*0.92);   // Baender entlang der Hoehenlinien
  const mW=(1-ss(0.18,0.45,sl))*(1-ss(580,780,el))*ss(0.3,0.5,nA+0.1*nD);
  c=mix3(c,mix3(mix3(ISL_MS[0],ISL_MS[1],ss(0.3,0.6,nB)),mix3(ISL_MS[2],ISL_MS[3],ss(0.5,0.8,nC)),ss(0.55,0.85,nB)),mW*0.92);
  c=mix3(c,ISL_SN,ss(720,820,el)*(1-ss(0.15,0.4,sl))*ss(0.64,0.74,fbm(x/70+200,z/70+3))*0.95);
  const kk=(0.86+0.28*nC)*0.72;return [c[0]*kk,c[1]*kk,c[2]*kk];
}

// ================= Strecke =================
const SEG=2,NHN0=(RT.nhn0!==undefined)?RT.nhn0:55.8;

const raw=[];
// Mittwochsrunde: GPX-Punkte (2 m Raster), x = Ost, z = -Nord, y = Höhe über Halden-Nullpunkt
function buildRouteRaw(){
  let P=MITT.pts;
  if(RT.cut){   // Stichstrecken (hin und zurueck auf derselben Linie) herausnehmen: Punktbereiche [von,bis] entfallen, Belag-Liste entsprechend
    const keep=i=>!RT.cut.some(c=>i>=c[0]&&i<=c[1]);
    if(Array.isArray(SURF_RAW)){const S2=SURF_RAW.filter((v,i)=>keep(i));SURF_RAW.length=0;for(const v of S2)SURF_RAW.push(v);}
    P=P.filter((v,i)=>keep(i));
  }
  for(let i=0;i<P.length;i++)raw.push({x:P[i][0],z:-P[i][1],y:Math.max(0,P[i][2]-NHN0),sec:1});
  const n=raw.length;
  for(let pass=0;pass<10;pass++){          // GPS-Zittern glätten
    const nx=raw.map(r=>r.x),nz=raw.map(r=>r.z);
    for(let i=1;i<n-1;i++){nx[i]=(raw[i-1].x+2*raw[i].x+raw[i+1].x)/4;nz[i]=(raw[i-1].z+2*raw[i].z+raw[i+1].z)/4;}
    for(let i=0;i<n;i++){raw[i].x=nx[i];raw[i].z=nz[i];}
  }
  if(RT){   // Strecken werden mehrfach gefahren: Wiederholungen liegen wegen GPS-Versatz oft 1-8 m neben der ersten Fahrt und ergaeben parallele Linien. Spaetere Punkte werden auf die fruehere Linie gezogen.
    const cum=[0];for(let i=1;i<n;i++)cum.push(cum[i-1]+Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z));
    const G=new Map(),key=(x,z)=>Math.floor(x/10)*100003+Math.floor(z/10);
    for(let i=0;i<n;i++){
      const r=raw[i];let bj=-1,bd=1e9;const cx=Math.floor(r.x/10),cz=Math.floor(r.z/10);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=G.get((cx+a)*100003+cz+b);if(L)for(let q=0;q<L.length;q++){const j=L[q];if(cum[i]-cum[j]>150&&Math.abs(r.y-raw[j].y)<4){const d=Math.hypot(r.x-raw[j].x,r.z-raw[j].z);if(d<bd){bd=d;bj=j;}}}}
      if(bj>=0&&bd<12){const w=1-sstep(4,12,bd);r.x+=(raw[bj].x-r.x)*w;r.z+=(raw[bj].z-r.z)*w;r.y+=(raw[bj].y-r.y)*w;}
      const k=key(r.x,r.z);let L=G.get(k);if(!L)G.set(k,L=[]);L.push(i);
    }
    for(let pass=0;pass<6;pass++){const nx=raw.map(r=>r.x),nz=raw.map(r=>r.z),ny=raw.map(r=>r.y);for(let i=1;i<n-1;i++){nx[i]=(raw[i-1].x+2*raw[i].x+raw[i+1].x)/4;nz[i]=(raw[i-1].z+2*raw[i].z+raw[i+1].z)/4;ny[i]=(raw[i-1].y+2*raw[i].y+raw[i+1].y)/4;}for(let i=0;i<n;i++){raw[i].x=nx[i];raw[i].z=nz[i];raw[i].y=ny[i];}}
  }
  // Untergrund: 0 Asphalt, 1 Schotter, 2 Trail. Mit OSM-Datei (npm run surfaces) sonst frei aus der Steigung geschätzt.
  if(SURF_RAW){const a=SURF_RAW;for(let i=0;i<n;i++)raw[i].sec=a[Math.min(a.length-1,i)];return;}
  let cls=raw.map((r,i)=>{
    const a=raw[Math.max(0,i-10)],b=raw[Math.min(n-1,i+10)],g=(b.y-a.y)/(Math.hypot(b.x-a.x,b.z-a.z)||1)*100;
    return g<-5.5?2:g<-2?1:g>7?2:g>2?0:1;
  });
  for(let pass=0;pass<2;pass++){          // Mehrheit im 120-m-Fenster
    cls=cls.map((c,i)=>{const k=[0,0,0];for(let j=Math.max(0,i-30);j<=Math.min(n-1,i+30);j++)k[cls[j]]++;return k[0]>=k[1]&&k[0]>=k[2]?0:k[1]>=k[2]?1:2;});
  }
  let a=0;                                // Abschnitte unter 80 m dem Vorgänger zuschlagen
  for(let i=1;i<=n;i++){
    if(i===n||cls[i]!==cls[a]){if(i-a<40&&a>0)for(let j=a;j<i;j++)cls[j]=cls[a-1];a=i;}
  }
  for(let i=0;i<n;i++)raw[i].sec=cls[i];
}
buildRouteRaw();

const cum=[0];
for(let i=1;i<raw.length;i++)cum.push(cum[i-1]+Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z));
const N=Math.floor(cum[cum.length-1]/SEG),TOTAL=N*SEG;
const PX=new Float32Array(N+1),PY=new Float32Array(N+1),PZ=new Float32Array(N+1);
const SEC=new Array(N+1);
(function(){
  let j=0;
  for(let i=0;i<=N;i++){
    const s=i*SEG;
    while(j<raw.length-2&&cum[j+1]<s)j++;
    const f=clamp((s-cum[j])/((cum[j+1]-cum[j])||1),0,1);
    PX[i]=lerp(raw[j].x,raw[j+1].x,f);PY[i]=lerp(raw[j].y,raw[j+1].y,f);PZ[i]=lerp(raw[j].z,raw[j+1].z,f);
    SEC[i]=raw[j].sec;
  }
})();
// Mit echtem Gelände: Streckenhöhe aus dem Höhenmodell (Median aus Mitte und ±3 m seitlich gegen GPS-Versatz),
// stark geglättet und auf 17 % Steigung begrenzt. So liegt die Strecke auf dem Gelände statt in der Luft.
const OFF=new Float32Array(N+1);
if(useDem){
  const tmp=new Float32Array(N+1);
  for(let i=0;i<=N;i++){
    const i0=Math.max(0,i-2),i1=Math.min(N,i+2),dx=PX[i1]-PX[i0],dz=PZ[i1]-PZ[i0],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    const a=demH(PX[i],PZ[i]),b=demH(PX[i]+nx*3,PZ[i]+nz*3),c=demH(PX[i]-nx*3,PZ[i]-nz*3);
    tmp[i]=Math.max(Math.min(a,b),Math.min(Math.max(a,b),c));       // Median
  }
  for(let i=0;i<=N;i++)PY[i]=Math.max(0,tmp[i]);
  smoothArr(PY,12);
  for(let it=0;it<80;it++){
    let ch=false;
    for(let i=0;i<N;i++){const d=PY[i+1]-PY[i],mx=0.17*SEG;if(Math.abs(d)>mx){const e=(Math.abs(d)-mx)/2*Math.sign(d);PY[i]+=e;PY[i+1]-=e;ch=true;}}
    if(!ch)break;
  }
  for(let i=0;i<=N;i++){const dh=demH(PX[i],PZ[i])+0.14;PY[i]=dh+clamp(PY[i]-dh,-0.5,0.5);}   // Strecke bleibt dicht am echten Gelaende (kein Damm, kein Einschnitt)
  smoothArr(PY,2);
  for(let i=0;i<=N;i++)OFF[i]=PY[i]-0.14-demH(PX[i],PZ[i]);        // Abweichung Strecke ↔ Gelände
  smoothArr(OFF,8);
}
const SURF=new Uint8Array(N+1);
for(let i=0;i<=N;i++)SURF[i]=RT.isl?2:SEC[i];   // Island: am Hengill alles schmaler Trampelpfad (kein Asphalt, keine breite Schotterpiste)
const PRET=new Uint8Array(N+1);{let d=1e9;for(let i=N;i>=0;i--){if(SURF[i]===2)d=0;else d+=SEG;PRET[i]=(SURF[i]===1&&d<160)?1:0;}}   // Forstweg kurz vor dem Trail: etwas ruppiger
// Auto-Bremse: Lenken laeuft automatisch, Bremsen auch. Kurvenlimit (m/s) aus dem Streckenverlauf; vor engen Kurven wird rechtzeitig (3 m/s2) heruntergebremst.
const VLIM=new Float32Array(N+1).fill(40);
(function(){
  const k=Math.max(2,Math.round(8/SEG));
  for(let i=k;i<=N-k;i++){
    const a1=Math.atan2(PZ[i]-PZ[i-k],PX[i]-PX[i-k]),a2=Math.atan2(PZ[i+k]-PZ[i],PX[i+k]-PX[i]);
    let d=Math.abs(a2-a1);if(d>Math.PI)d=2*Math.PI-d;
    const kap=d/(2*k*SEG);
    if(kap>1e-4)VLIM[i]=Math.max(5.5,Math.min(40,Math.sqrt((SURF[i]===2?4.2:5.5)/kap)));
  }
  for(let i=N-1;i>=0;i--)VLIM[i]=Math.min(VLIM[i],Math.sqrt(VLIM[i+1]*VLIM[i+1]+2*3*SEG));
})();
function surfRuns(cb){let a=0;for(let i=1;i<=N+1;i++){if(i>N||SURF[i]!==SURF[a]){cb(SURF[a],a,Math.min(N,i));a=i;}}}
function smoothArr(arr,passes){
  const n=arr.length,t=new Float32Array(n);
  for(let p=0;p<passes;p++){
    for(let i=0;i<n;i++)t[i]=(arr[Math.max(0,i-1)]+arr[i]+arr[Math.min(n-1,i+1)])/3;
    for(let i=0;i<n;i++)arr[i]=t[i];
  }
}
const HW=new Float32Array(N+1),FLAT=new Float32Array(N+1),OUTR=new Float32Array(N+1);
for(let i=0;i<=N;i++){
  const s=SEC[i];
  HW[i]=[2.0,1.5,0.7][s];FLAT[i]=[5,4,2.3][s];OUTR[i]=[14,12,7][s];
}
if(!CUS&&OBJ_RAW){   // Asphaltbreite der Strecke aus der naechsten OSM-Strasse (width-Tag oder Typ-Standard)
  const rs=[];OBJ_RAW.lines.forEach(L=>{if(L[0]!=='road')return;const e=L[2]||{};if(e.u||e.br)return;const q=L[1];for(let i=0;i+3<q.length;i+=2)rs.push(q[i],q[i+1],q[i+2],q[i+3],e.w||5);});
  for(let i=0;i<=N;i++){if(SEC[i]!==0)continue;let bd=36,bw=0;const px=PX[i],pz=PZ[i];
    for(let k=0;k<rs.length;k+=5){const ax=rs[k],az=rs[k+1],dx=rs[k+2]-ax,dz=rs[k+3]-az;
      if(Math.abs(ax-px)>60||Math.abs(az-pz)>60)continue;
      const l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/l2)),ex=ax+dx*t-px,ez=az+dz*t-pz,d2=ex*ex+ez*ez;
      if(d2<bd){bd=d2;bw=rs[k+4];}}
    if(bw)HW[i]=Math.max(1.5,Math.min(4,bw/2));}
}
let strIn=null;   // liegt ein Punkt auf einer amtlichen Strassenflaeche? (nur wenn Daten vorhanden)
if(!CUS&&STR_RAW){   // echte Fahrbahnbreite aus den amtlichen Flaechen (ALKIS): quer zur Strecke messen
  const G=24,gm=new Map(),polys=STR_RAW.polys,bbs=polys.map(P=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<P.length;i+=2){a=Math.min(a,P[i]);c=Math.max(c,P[i]);b=Math.min(b,P[i+1]);d=Math.max(d,P[i+1]);}return [a,b,c,d];});
  polys.forEach((P,k)=>{const b=bbs[k];for(let cx=Math.floor(b[0]/G);cx<=Math.floor(b[2]/G);cx++)for(let cz=Math.floor(b[1]/G);cz<=Math.floor(b[3]/G);cz++){const key=cx*100000+cz;(gm.get(key)||gm.set(key,[]).get(key)).push(k);}});
  const inR=(x,z)=>{const l=gm.get(Math.floor(x/G)*100000+Math.floor(z/G));if(!l)return false;
    for(const k of l){const b=bbs[k];if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;const P=polys[k];let c=false;for(let u=0,w=P.length-2;u<P.length;w=u,u+=2){if((P[u+1]>z)!==(P[w+1]>z)&&x<(P[w]-P[u])*(z-P[u+1])/(P[w+1]-P[u+1])+P[u])c=!c;}if(c)return true;}return false;};
  strIn=inR;
  let nm=0;
  for(let i=0;i<=N;i++){if(SEC[i]!==0)continue;
    const a=Math.max(0,i-1),b=Math.min(N,i+1),dx=PX[b]-PX[a],dz=PZ[b]-PZ[a],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    let o0=null;for(let k=0;k<=8&&o0===null;k++){for(const sg of [1,-1]){const o=k*0.5*sg;if(inR(PX[i]+nx*o,PZ[i]+nz*o)){o0=o;break;}}}
    if(o0===null)continue;
    let r=o0,q=o0;while(r<o0+9&&inR(PX[i]+nx*(r+0.5),PZ[i]+nz*(r+0.5)))r+=0.5;while(q>o0-9&&inR(PX[i]+nx*(q-0.5),PZ[i]+nz*(q-0.5)))q-=0.5;
    HW[i]=Math.max(1.5,Math.min(3,(r-q)/2));nm++;}
  window.__strMeasured=nm;
}
smoothArr(HW,10);smoothArr(FLAT,10);smoothArr(OUTR,10);
const RW=new Float32Array(N+1);      // halbe Breite des sichtbaren Wegbandes
for(let i=0;i<=N;i++)RW[i]=HW[i]*[1,1.5,1.7][SURF[i]];

// Räumlicher Hash für "nächster Streckenpunkt"
const CELL=28;
function makeHash(i0,i1){
  const m=new Map();
  for(let i=i0;i<=i1;i++){
    const k=(Math.floor(PX[i]/CELL)+500)*1000+Math.floor(PZ[i]/CELL)+500;
    let a=m.get(k);if(!a){a=[];m.set(k,a);}a.push(i);
  }
  return m;
}
let nI=-1,nD=1e9;
function nearest(m,x,z){
  const cx=Math.floor(x/CELL)+500,cz=Math.floor(z/CELL)+500;let bd=1e12,bi=-1;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const a=m.get((cx+dx)*1000+cz+dz);if(!a)continue;
    for(let k=0;k<a.length;k++){const i=a[k],ex=PX[i]-x,ez=PZ[i]-z,d=ex*ex+ez*ez;if(d<bd){bd=d;bi=i;}}
  }
  nI=bi;nD=Math.sqrt(bd);return bi>=0;
}
// Mittwochsrunde: Gelände aus der Strecke abgeleitet (weiches Höhenfeld aus zwei Gauß-Unschärfen)
function buildField(){
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(let i=0;i<=N;i++){x0=Math.min(x0,PX[i]);x1=Math.max(x1,PX[i]);z0=Math.min(z0,PZ[i]);z1=Math.max(z1,PZ[i]);}
  const M=300,G=12,ox=x0-M,oz=z0-M,nx=Math.ceil((x1-x0+2*M)/G)+1,nz=Math.ceil((z1-z0+2*M)/G)+1;
  const mk=()=>new Float32Array(nx*nz),S1=mk(),T1=mk(),S2=mk(),T2=mk();
  function splat(S,T,sig){
    const R=Math.ceil(2.6*sig/G);
    for(let i=0;i<=N;i+=5){
      const gx=(PX[i]-ox)/G,gz=(PZ[i]-oz)/G,cx=Math.round(gx),cz=Math.round(gz);
      for(let dz=-R;dz<=R;dz++){const zz=cz+dz;if(zz<0||zz>=nz)continue;
        for(let dx=-R;dx<=R;dx++){const xx=cx+dx;if(xx<0||xx>=nx)continue;
          const ex=(xx-gx)*G,ez=(zz-gz)*G,w=Math.exp(-(ex*ex+ez*ez)/(sig*sig));S[zz*nx+xx]+=w;T[zz*nx+xx]+=w*PY[i];}}
    }
  }
  splat(S1,T1,55);splat(S2,T2,220);
  let s1m=0,s2m=0;for(let k=0;k<S1.length;k++){s1m=Math.max(s1m,S1[k]);s2m=Math.max(s2m,S2[k]);}
  return {ox:ox,oz:oz,nx:nx,nz:nz,G:G,S1:S1,T1:T1,S2:S2,T2:T2,s1m:s1m,s2m:s2m};
}
if(LIFTS.length&&LIFTS[0].ax!==undefined){   // Liftbereiche per Lage auf die (geglaettete, etwas kuerzere) Spielstrecke uebertragen
  const R0=Math.max(1,(MITT.pts?MITT.pts.length:N)-1),near=(x,z,y,est)=>{let bi=est,bd=1e12;for(let i=Math.max(0,est-900);i<=Math.min(N,est+900);i++){const dx=PX[i]-x,dz=PZ[i]-z,dy=(PY[i]-y)*0.6,d=dx*dx+dz*dz+dy*dy;if(d<bd){bd=d;bi=i;}}return bi;};
  LIFTS=LIFTS.map(l=>{const a=l.a===0?0:near(l.ax,l.az,l.ay,Math.round(l.a*N/R0)),b=near(l.bx,l.bz,l.by,Math.round(l.b*N/R0));return Object.assign({},l,{a:a,b:Math.max(b,a+10)});});
}
const FG=buildField();
function fld(a,x,z){
  const gx=clamp((x-FG.ox)/FG.G,0,FG.nx-1.001),gz=clamp((z-FG.oz)/FG.G,0,FG.nz-1.001),ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz,o=iz*FG.nx+ix;
  return lerp(lerp(a[o],a[o+1],fx),lerp(a[o+FG.nx],a[o+FG.nx+1],fx),fz);
}
function routePresence(x,z){return fld(FG.S2,x,z)/FG.s2m;}
// Landschaft aus OpenStreetMap (npm run osm -> src/routes/umgebung.json): Wald, Felder, Siedlung, Wasser, Gebäude
// Luftbilder (DOP): kommen asynchron; Gelaende- und Dachfarben werden danach nachgefaerbt
const DOPHOOK=[];let dopAt=()=>null;
const RES1=(()=>{if(!R1_RAW)return null;
  const j=R1_RAW,bin=atob(j.d),u=new Int8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i)<<24>>24;return {x0:j.x0,z0:j.z0,w:j.w,h:j.h,c:j.cell,q:j.q,d:u};})();   // 1-m-Gelaende: Abweichung vom 4-m-Raster in Streckennaehe
const resid=(x,z)=>{if(!RES1)return 0;const u=(x-RES1.x0)/RES1.c,v=(z-RES1.z0)/RES1.c;if(u<0||v<0||u>=RES1.w-1.001||v>=RES1.h-1.001)return 0;
  const i=u|0,j=v|0,fu=u-i,fv=v-j,o=j*RES1.w+i,D=RES1.d;return ((D[o]*(1-fu)+D[o+1]*fu)*(1-fv)+(D[o+RES1.w]*(1-fu)+D[o+RES1.w+1]*fu)*fv)*RES1.q;};
let CANK=4;
const CAN=(()=>{if(!CAN_RAW)return null;
  const j=CAN_RAW,bin=atob(j.t),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);CANK=j.k||4;return new Int16Array(u.buffer);})();   // Baeume aus Laserscan: x,z,Hoehe,Kronenradius (dm)
const OSM=!CUS?OSM_RAW:null;
// Amtliche 3D-Gebaeude LoD2 (npm run lod2 -- <strecke>): echte Dachformen und Hoehen, ersetzen die OSM-Gebaeude
const LOD2=!CUS&&OSM?LOD2_RAW:null;
const LUC=(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))?4*Math.min(2,Math.max(1,Math.ceil(Math.sqrt(((FG.nx-1)*FG.G/4)*((FG.nz-1)*FG.G/4)/2.7e6)))):4,LW=OSM?Math.ceil((FG.nx-1)*FG.G/LUC)+2:0,LH=OSM?Math.ceil((FG.nz-1)*FG.G/LUC)+2:0;
const LU=OSM?{K:new Float32Array(LW*LH),FD:new Float32Array(LW*LH),OP:new Float32Array(LW*LH),UR:new Float32Array(LW*LH),WA:new Float32Array(LW*LH),B:new Uint8Array(LW*LH)}:null;
if(LU){
  const CLS=new Uint8Array(LW*LH);
  const inPoly=(p,x,z)=>{let c=false;for(let a=0,b=p.length-2;a<p.length;b=a,a+=2){if((p[a+1]>z)!==(p[b+1]>z)&&x<(p[b]-p[a])*(z-p[a+1])/(p[b+1]-p[a+1])+p[a])c=!c;}return c;};
  const cells=(p,f,pad)=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let a=0;a<p.length;a+=2){x0=Math.min(x0,p[a]);x1=Math.max(x1,p[a]);z0=Math.min(z0,p[a+1]);z1=Math.max(z1,p[a+1]);}
    const i0=Math.max(0,Math.floor((x0-pad-FG.ox)/LUC)),i1=Math.min(LW-1,Math.ceil((x1+pad-FG.ox)/LUC)),j0=Math.max(0,Math.floor((z0-pad-FG.oz)/LUC)),j1=Math.min(LH-1,Math.ceil((z1+pad-FG.oz)/LUC));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)f(i,j,FG.ox+i*LUC,FG.oz+j*LUC);};
  const ORDER=[2,3,7,5,1,4];
  ORDER.forEach(k=>OSM.areas.forEach(a=>{if(a.k!==k)return;cells(a.p,(i,j,x,z)=>{if(inPoly(a.p,x,z))CLS[j*LW+i]=k;},0);}));
  OSM.lines.forEach(l=>{for(let a=0;a+3<l.p.length;a+=2){const ax=l.p[a],az=l.p[a+1],bx=l.p[a+2],bz=l.p[a+3],n=Math.ceil(Math.hypot(bx-ax,bz-az)/2)+1;
    for(let t=0;t<=n;t++){const x=ax+(bx-ax)*t/n,z=az+(bz-az)*t/n,r=l.w/2+1;for(let dj=-Math.ceil(r/LUC);dj<=Math.ceil(r/LUC);dj++)for(let di=-Math.ceil(r/LUC);di<=Math.ceil(r/LUC);di++){
      const i=Math.round((x-FG.ox)/LUC)+di,j=Math.round((z-FG.oz)/LUC)+dj;if(i<0||j<0||i>=LW||j>=LH)continue;
      if(Math.hypot(FG.ox+i*LUC-x,FG.oz+j*LUC-z)<=r)CLS[j*LW+i]=4;}}}});
  for(let q=0;q<CLS.length;q++){const k=CLS[q];if(!k)continue;LU.K[q]=1;LU.FD[q]=k===1?0.95:k===5?0.45:k===7?0.2:0;LU.OP[q]=k===2?1:k===7?0.5:0;LU.UR[q]=k===3?1:0;LU.WA[q]=k===4?1:0;}
  {const t=new Float32Array(LW*LH);for(let it=0;it<3;it++){for(let j=1;j<LH-1;j++)for(let i=1;i<LW-1;i++){const o=j*LW+i;t[o]=(LU.WA[o]*4+LU.WA[o-1]+LU.WA[o+1]+LU.WA[o-LW]+LU.WA[o+LW])/8;}LU.WA.set(t);}}   // Gewaesser-Maske weich auslaufen lassen (keine harten Kanten im Gelaende)
  OSM.buildings.forEach(b=>cells(b.p,(i,j,x,z)=>{if(inPoly(b.p,x,z)||b.p.some((v,a)=>a%2===0&&Math.hypot(v-x,b.p[a+1]-z)<LUC*1.2))LU.B[j*LW+i]=1;},LUC));
}
function lu(a,x,z){
  const gx=clamp((x-FG.ox)/LUC,0,LW-1.001),gz=clamp((z-FG.oz)/LUC,0,LH-1.001),ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz,o=iz*LW+ix;
  return lerp(lerp(a[o],a[o+1],fx),lerp(a[o+LW],a[o+LW+1],fx),fz);
}
const inBuilding=(x,z)=>{if(!LU)return false;const i=Math.round((x-FG.ox)/LUC),j=Math.round((z-FG.oz)/LUC);return i>=0&&j>=0&&i<LW&&j<LH&&LU.B[j*LW+i]===1;};
function baseRoute(x,z){
  const s1=fld(FG.S1,x,z),a=sstep(0.04,0.35,s1/FG.s1m);
  const m1=fld(FG.T1,x,z)/(s1+1e-6),m2=fld(FG.T2,x,z)/(fld(FG.S2,x,z)+0.02*FG.s2m);
  return lerp(m2,m1,a)+(fbm(x/60+11,z/60+7)-0.5)*5*sstep(0.1,0.5,s1/FG.s1m);
}
function islRough(x,z,y){   // Island: das Hoehenmodell ist zu glatt (30 m) - Felsrauheit aus Kuppen, Graten und Bloecken, in der Hoehe staerker
  const a=fbm(x/38+17,z/38+5),b=fbm(x/17+3,z/17+41),c=fbm(x/8.5+60,z/8.5+9),rd=1-Math.abs(a-0.5)*2;
  return ((rd-0.62)*3.4+(b-0.5)*2.4+(c-0.5)*1.2)*(0.6+0.6*sstep(280,520,y+NHN0));
}
function baseH(x,z){
  if(useDem){            // echtes Gelände, am Rand weich zur Umland-Ebene auslaufend
    const e=Math.min(x-FG.ox,FG.ox+(FG.nx-1)*FG.G-x,z-FG.oz,FG.oz+(FG.nz-1)*FG.G-z);
    const dh=demH(x,z);
    return lerp(-1.2,dh+resid(x,z)+(RT&&RT.isl?islRough(x,z,dh):0),sstep(0,110,e));
  }
  return baseRoute(x,z);
}
let ANL=null,ANLS=null;   // Anlieger: Staerke (0..1) und Seite (+1/-1 = Aussenseite der Kurve in Querrichtung) je Wegpunkt, wird nach dem Wegverlauf gefuellt
function ground(m,x,z){
  let h=baseH(x,z);
  if(nearest(m,x,z)){
    if(useDem){
      // Wegbett eben, dann sanft ins echte Gelände; die Höhenabweichung klingt über 28 m ab (keine Wände, keine Brücken)
      if(nD<((RT&&RT.mad)?46:14)){let t=sstep(RW[nI]+0.3,RW[nI]+5.5,nD);t=t*t*(3-2*t);t=t*t*(3-2*t)*0.35+t*0.65;h=lerp(PY[nI]-0.14,h+OFF[nI]*(1-sstep(RW[nI],RW[nI]+((RT&&RT.mad)?42:7),nD))+(fbm(x/2.6+3,z/2.6)-0.5)*0.34*sstep(RW[nI]+1.2,RW[nI]+5,nD)+(fbm(x/9,z/9+5)-0.5)*0.5*sstep(RW[nI]+2,RW[nI]+9,nD),t);}
    }else if(nD<OUTR[nI]){const w=1-sstep(FLAT[nI],OUTR[nI],nD);h=lerp(h,PY[nI]-0.14,w);}
    if(!(RT&&RT.isl)){const w=sstep(RW[nI]+1.5,RW[nI]+8,nD)*(1-sstep(30,70,nD));if(w>0)h+=w*((fbm(x/7+11,z/7+3)-0.5)*1.0+(fbm(x/16+3,z/16+8)-0.5)*1.6);}   // Mulden und Buckel neben dem Weg: Gelaende nicht wie geschoren
    if(ANL&&nD<10&&ANL[nI]>0.02){const i=nI,hh=HS[i],u=((x-PX[i])*(-Math.cos(hh))+(z-PZ[i])*Math.sin(hh))*ANLS[i];   // Anlieger: Aussenseite der Kurve leicht aufgeworfen
      if(u>0){const a0=HW[i]*0.9+0.2;h+=0.8*ANL[i]*sstep(a0,a0+2.4,u)*(1-sstep(a0+4.2,a0+8.4,u));}}
  }
  return h;
}
const allHash=makeHash(0,N);
const gnd=(x,z)=>ground(allHash,x,z);
// Hoehe wie sie das 4-m-Bodennetz tatsaechlich zeigt (Streuobjekte sitzen darauf; in Spitzkehren weicht das feine Hoehenmodell sonst ab und Steine/Blaetter/Wurzeln schweben)
const GMX=Math.floor((FG.nx-1)*FG.G/4)+1,GMZ=Math.floor((FG.nz-1)*FG.G/4)+1,GMC=new Float32Array(GMX*GMZ).fill(NaN);   // Zwischenspeicher: Hoehe der Netzknoten (gleich wie im Gelaendenetz)
const gmv=(ix,iz)=>{if(ix<0||iz<0||ix>=GMX||iz>=GMZ)return gnd(FG.ox+ix*4,FG.oz+iz*4);const k=iz*GMX+ix;let v=GMC[k];if(v!==v){v=gnd(FG.ox+ix*4,FG.oz+iz*4);GMC[k]=v;}return v;};
const gndM=(x,z)=>{const fx=(x-FG.ox)/4,fz=(z-FG.oz)/4,ix=Math.floor(fx),iz=Math.floor(fz),u=fx-ix,w=fz-iz;   // genau die Dreiecke des Netzes (Diagonale b-c2)
  const h00=gmv(ix,iz),h10=gmv(ix+1,iz),h01=gmv(ix,iz+1);
  if(u+w<=1)return h00+(h10-h00)*u+(h01-h00)*w;
  const h11=gmv(ix+1,iz+1);return h11+(h01-h11)*(1-u)+(h10-h11)*(1-w);};

const HS=new Float32Array(N+1),GR=new Float32Array(N+1),KV=new Float32Array(N+1);
for(let i=0;i<N;i++){HS[i]=Math.atan2(PX[i+1]-PX[i],PZ[i+1]-PZ[i]);GR[i]=(PY[i+1]-PY[i])/SEG*100;}
const STEEP=new Float32Array(N+2);   // 0..1: wie ruppig ist die Abfahrt hier (ab ~4 % bergab, voll bei ~12 %)
for(let i=0;i<=N;i++){let a=0,n=0;for(let k=-7;k<=7;k++){const j=i+k;if(j>=0&&j<N){a+=GR[j];n++;}}STEEP[i]=SURF[i]===0?0:Math.max(0,Math.min(1,(-(a/Math.max(1,n))-4)/8));}
for(let i=0;i<=N;i++)if(SURF[i]===2)HW[i]=Math.max(0.58,HW[i]*(1-0.14*STEEP[i]));   // Downhill-Trails sind schmaler als flache Trails
HS[N]=HS[N-1];GR[N]=GR[N-1];
for(let i=0;i<N;i++)KV[i]=wrapA(HS[i+1]-HS[i])/SEG;
smoothArr(KV,4);smoothArr(GR,3);
{const bk=new Float32Array(N+2),bs=new Float32Array(N+2);   // Anlieger in Kurven, nicht auf Asphalt
  for(let i=1;i<N-1;i++){if(SURF[i]===0)continue;const k=Math.abs(KV[i]),h=HS[i],c=(-Math.cos(h))*(Math.sin(HS[i+1])-Math.sin(HS[i-1]))+Math.sin(h)*(Math.cos(HS[i+1])-Math.cos(HS[i-1]));
    bk[i]=sstep(0.014,0.06,k)*clamp((-GR[i]-2.5)/4,0,1);bs[i]=c>0?-1:1;}   // auch weite Kurven (Radius bis ca. 70 m), nur bergab
  smoothArr(bk,8);ANL=bk;ANLS=bs;}

// ================= Renderer & Licht =================
const canvas=document.getElementById('c');
const IOSX=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);   // iPad/iPhone: sparsamer Speicherverbrauch (aeltere Geraete werden sonst vom Browser beendet)
const renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:!IOSX});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.useLegacyLights=true;   // altes Lichtmodell und Farbverhalten wie in r128
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=0.95;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;   // Schattenkarte beim Fahren nur jedes 2. Bild neu (sieht man nicht, spart viel)
let shN=0;
const scene=new THREE.Scene();
const HORIZON=new THREE.Color(0.62,0.74,0.86);
scene.background=HORIZON;
scene.fog=new THREE.FogExp2(HORIZON,0.00055);
// ================= Grafik+: Bodennebel, Jahreszeiten (gemeinsame Uniforms + Shader-Patches) =================
const GF={value:new THREE.Vector3(0,0,22)};   // x: Staerke Bodennebel, y: Obergrenze (Welt-y), z: Dicke des Uebergangs
const SEA={aut:{value:0},win:{value:0},snowY:{value:-1e5},snowK:{value:1}};   // Herbst 0..1, Winter 0..1, Schneegrenze (nur Alpen), Schneedeckung
// ===== Grafik Max: hochaufgeloestes Luftbild (1 m/Pixel) als Textur auf dem Gelaende, nur in einem Streifen um die Strecke =====
// Daten: npm run dop-max -- <strecke>  ->  <strecke>.dopx.json + <strecke>.dopx-<i>.jpg (500-m-Kacheln). Ohne diese Dateien gibt es die Stufe Max nicht.
const DOPX_J=import.meta.glob('./routes/*.dopx.json'),DOPX_I=import.meta.glob('./routes/*.dopx-*.jpg',{eager:true,query:'?url',import:'default'});
const PHX={avail:false,on:false,ready:false,W:2048,ox:1e9,oz:1e9,tiles:[],cache:new Map(),pend:new Set(),tm:0,
  U:{tex:{value:null},org:{value:new THREE.Vector2(-1e9,-1e9)},sz:{value:2048},on:{value:0}}};
window.__phx=PHX;
PHX.meta=(!!RT&&!RT.custom&&!/iPad|iPhone|iPod/.test(navigator.userAgent))?await(async()=>{const k=Object.keys(DOPX_J).find(q=>q.split('/').pop()===RT.dem+'.dopx.json');if(!k)return null;const m=await DOPX_J[k]();return m.default||m;})():null;
if(!PHX.meta&&!!RT&&!RT.custom&&!/iPad|iPhone|iPod/.test(navigator.userAgent)&&DOP_RAW&&DOP_RAW.tiles&&DOP_RAW.aff)PHX.meta=DOP_RAW;   // Strecken ohne eigene Max-Luftbilder: Max nutzt das vorhandene Luftbild als Textur
if(PHX.meta&&PHX.meta.tiles&&PHX.meta.tiles.length){
  const M=PHX.meta,A=M.aff,det=A.ex*A.nz-A.ez*A.nx,res=M.res;
  PHX.tiles=M.tiles.map((t,i)=>{
    const de0=t.e0-A.E0,dn0=t.n1-A.N0,m={a:res*A.nz/det,b:-res*A.nx/det,c:res*A.ez/det,d:-res*A.ex/det,e:(A.nz*de0-A.ez*dn0)/det,f:(-A.nx*de0+A.ex*dn0)/det,w:t.w,h:t.h,i:i};
    const xs=[],zs=[];[[0,0],[t.w,0],[0,t.h],[t.w,t.h]].forEach(q=>{xs.push(m.a*q[0]+m.c*q[1]+m.e);zs.push(m.b*q[0]+m.d*q[1]+m.f);});
    m.x0=Math.min(...xs);m.x1=Math.max(...xs);m.z0=Math.min(...zs);m.z1=Math.max(...zs);
    const key=Object.keys(DOPX_I).find(q=>q.split('/').pop()===t.f)||Object.keys(DOP_I).find(q=>q.split('/').pop()===t.f);m.url=key?(DOPX_I[key]||DOP_I[key]):null;return m;});
  PHX.avail=PHX.tiles.some(t=>t.url);
}
if(PHX.avail){
  const cv=document.createElement('canvas');cv.width=cv.height=PHX.W;PHX.ctx=cv.getContext('2d');
  const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.flipY=false;tx.generateMipmaps=true;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.magFilter=THREE.LinearFilter;tx.anisotropy=4;tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;
  PHX.tex=tx;PHX.U.tex.value=tx;
  PHX.redraw=function(){
    const W=PHX.W,ctx=PHX.ctx,ox=PHX.ox,oz=PHX.oz;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,W);let miss=0;
    PHX.tiles.forEach(t=>{
      if(t.x1<ox-300||t.x0>ox+W+300||t.z1<oz-300||t.z0>oz+W+300){const b=PHX.cache.get(t.i);if(b){b.close&&b.close();PHX.cache.delete(t.i);}return;}   // weit weg: Speicher freigeben
      if(t.x1<ox||t.x0>ox+W||t.z1<oz||t.z0>oz+W||!t.url)return;
      const b=PHX.cache.get(t.i);
      if(!b){miss++;if(!PHX.pend.has(t.i)){PHX.pend.add(t.i);fetch(t.url).then(r=>r.blob()).then(bl=>createImageBitmap(bl)).then(bm=>{PHX.cache.set(t.i,bm);PHX.pend.delete(t.i);clearTimeout(PHX.tm);PHX.tm=setTimeout(PHX.redraw,80);}).catch(()=>{PHX.pend.delete(t.i);});}return;}
      ctx.setTransform(t.a,t.b,t.c,t.d,t.e-ox,t.f-oz);ctx.drawImage(b,-0.75,-0.75,t.w+1.5,t.h+1.5);   // 0,75 Pixel Ueberlappung: keine Nahtlinien zwischen den (leicht gedrehten) Kacheln
    });
    ctx.setTransform(1,0,0,1,0,0);PHX.tex.needsUpdate=true;PHX.U.org.value.set(ox,oz);PHX.ready=true;
  };
  PHX.tick=function(x,z){
    const want=PHX.avail&&MAXG&&quality===3;
    if(want!==PHX.on){PHX.on=want;PHX.U.on.value=want&&PHX.ready?1:0;}
    if(!PHX.on)return;
    const W=PHX.W;if(Math.abs(x-(PHX.ox+W/2))>400||Math.abs(z-(PHX.oz+W/2))>400){PHX.ox=Math.round((x-W/2)/256)*256;PHX.oz=Math.round((z-W/2)/256)*256;PHX.redraw();}
    PHX.U.on.value=PHX.ready?1:0;
  };
}else PHX.tick=()=>{};
(function(){const C=THREE.ShaderChunk;
  C.fog_pars_vertex='#ifdef USE_FOG\n varying float fogDepth;\n varying float fogWY;\n#endif';
  C.fog_vertex='#ifdef USE_FOG\n fogDepth=-mvPosition.z;\n fogWY=cameraPosition.y+dot(viewMatrix[1].xyz,mvPosition.xyz);\n#endif';
  C.fog_pars_fragment='#ifdef USE_FOG\n uniform vec3 fogColor;uniform vec3 uGF;varying float fogDepth;varying float fogWY;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear;uniform float fogFar;\n #endif\n#endif';
  C.fog_fragment='#ifdef USE_FOG\n #ifdef FOG_EXP2\n float fogFactor=1.0-exp(-fogDensity*fogDensity*fogDepth*fogDepth);\n #else\n float fogFactor=smoothstep(fogNear,fogFar,fogDepth);\n #endif\n'
   +' if(uGF.x>0.0){float lay=uGF.x*clamp((uGF.y-fogWY)/uGF.z,0.0,1.0);fogFactor=1.0-(1.0-fogFactor)*(1.0-lay*(1.0-exp(-fogDepth*0.014)));}\n'
   +' gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);\n#endif';
  THREE.Material.prototype.onBeforeCompile=function(s){s.uniforms.uGF=GF;};
})();
const SEA_SN='float sn=clamp(uWin*smoothstep(uSnowY-60.0,uSnowY+40.0,vWP.y)*(0.8+0.2*sin(vWP.x*0.31)*sin(vWP.z*0.37)),0.0,1.0)*uSnowK;';
// Wege im Winter: Schnee liegt fleckig (mal bedeckt, mal frei), am Rand dichter; zwei duenne braune Fahrspuren und dunkle Matschpfuetzen bleiben frei
const SEA_PATH=(e0,cv,pdk)=>SEA_SN+'float cx=abs(vSeaUv.x-0.5)*2.0,sE=smoothstep('+e0+',0.95,cx),n1=sNz(vWP.xz*0.55)*0.65+sNz(vWP.xz*1.7)*0.35,pd=smoothstep(0.68,0.77,sNz(vWP.xz*0.8+7.0))*'+pdk.toFixed(2)+',rut=smoothstep(0.1,0.0,abs(cx-0.4+(sNz(vWP.xz*0.3)-0.5)*0.1));'
  +'float cov=min(1.0,sn*1.5)*mix(smoothstep(0.4,0.62,n1)*'+cv.toFixed(2)+',0.9,sE)*(1.0-rut*0.85)*(1.0-pd*(1.0-sE));'
  +'diffuseColor.rgb*=1.0-uWin*(0.4*pd*(1.0-sE)+0.18*rut);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.77,.81,.88),vec3(.9,.93,.97),sE),cov);';
const PHX_GLSL='if(uPhOn>0.5){vec2 pu=(vWP.xz-uPhOrg)/uPhSz;vec2 pe=min(pu,1.0-pu);float ed=smoothstep(0.0,0.05,min(pe.x,pe.y));if(ed>0.0){vec4 p0=texture2D(uPhoto,pu);vec4 pb=texture2D(uPhoto,pu,4.0);float cov=p0.a*ed;if(cov>0.02){vec3 pbl=pb.rgb/max(pb.a,0.05);vec3 pr=clamp(p0.rgb/max(pbl,vec3(0.012)),vec3(0.45),vec3(1.9));vec3 d1=diffuseColor.rgb*pr;float la=dot(p0.rgb,vec3(.3,.59,.11)),lb=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 d2=p0.rgb*clamp(lb/max(la,0.01),0.7,1.5);diffuseColor.rgb=mix(diffuseColor.rgb,mix(d1,d2,0.5),min(1.0,cov*2.0)*0.92);}}}';
const SEA_CODE={
  leaf:'float sN=sH(vSeed.xz*0.731+vSeed.y);float sL=dot(diffuseColor.rgb,vec3(.3,.55,.15));vec3 sA=sN<.3?vec3(1.0,.64,.14):(sN<.58?vec3(.95,.42,.08):(sN<.8?vec3(.72,.17,.07):vec3(.86,.78,.22)));diffuseColor.rgb=mix(diffuseColor.rgb,sA*sL*1.9,uAut);if(uWin>0.0&&sN<uWin*.3)discard;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.9),uWin*.4);',
  fir:'float sN=sH(vSeed.xz*0.731+vSeed.y);'+SEA_SN+'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),sn*(.4+.35*sN));',
  grs:SEA_SN+'float sL=dot(diffuseColor.rgb,vec3(.3,.55,.15));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.46,.2)*sL*2.0,uAut*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.79,.84),sn*.85);',
  gnd:PHX_GLSL+SEA_SN+'diffuseColor.rgb*=0.8+0.4*sNz(vWP.xz*0.05)*(0.6+0.4*sNz(vWP.xz*0.31));float sL=dot(diffuseColor.rgb,vec3(.3,.55,.15));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.36,.18)*sL*2.2,uAut*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.89),sn);',
  asp:SEA_PATH(0.3,0.85,0.25),
  gvl:SEA_PATH(0.25,0.8,0.7),
  trl:SEA_PATH(0.3,0.65,1.0)};
function seaPatch(mat,kind,inst){
  mat.onBeforeCompile=function(s){
    if(kind==='gnd'){s.uniforms.uPhoto=PHX.U.tex;s.uniforms.uPhOrg=PHX.U.org;s.uniforms.uPhSz=PHX.U.sz;s.uniforms.uPhOn=PHX.U.on;}
    s.uniforms.uGF=GF;s.uniforms.uAut=SEA.aut;s.uniforms.uWin=SEA.win;s.uniforms.uSnowY=SEA.snowY;s.uniforms.uSnowK=SEA.snowK;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSeed;varying vec3 vWP;varying vec2 vSeaUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSeaUv=uv;vSeed='+(inst?'instanceMatrix[3].xyz':'vec3(0.0)')+';vWP=(modelMatrix*'+(inst?'instanceMatrix*':'')+'vec4(transformed,1.0)).xyz;');
    const pre='#include <common>\nuniform float uAut,uWin,uSnowY,uSnowK;varying vec3 vSeed;varying vec3 vWP;varying vec2 vSeaUv;\nfloat sH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nfloat sNz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sH(i),sH(i+vec2(1.0,0.0)),f.x),mix(sH(i+vec2(0.0,1.0)),sH(i+vec2(1.0)),f.x),f.y);}';
    if(kind==='dep')s.fragmentShader=s.fragmentShader.replace('#include <common>',pre).replace('#include <alphatest_fragment>','if(uWin>0.0&&sH(vSeed.xz*0.731+vSeed.y)<uWin*.3)discard;\n#include <alphatest_fragment>');
    else s.fragmentShader=s.fragmentShader.replace('#include <common>',pre+(kind==='gnd'?'\nuniform sampler2D uPhoto;uniform vec2 uPhOrg;uniform float uPhSz,uPhOn;':'')).replace('#include <color_fragment>','#include <color_fragment>\n'+SEA_CODE[kind]);
  };
}
const camera=new THREE.PerspectiveCamera(64,16/9,0.4,(RT&&(RT.alp||RT.mad||RT.sco))?18000:6000);
const BK=!!RT&&!RT.custom&&!!RT.dem;   // feste Strecken: Sonnenstand nach Uhrzeit, fliegende Voegel
const SUN=new THREE.Vector3(-0.55,0.62,0.42).normalize();
const hemi=new THREE.HemisphereLight(new THREE.Color(0.72,0.84,1.0),new THREE.Color(0.34,0.31,0.22),0.75);scene.add(hemi);
const sun=new THREE.DirectionalLight(new THREE.Color(1.0,0.84,0.64),2.35);   // tiefstehende, warme Herbstsonne
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;
sun.shadow.camera.near=10;sun.shadow.camera.far=520;
sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.3;
scene.add(sun);scene.add(sun.target);
let composer=null,FXon=false,FXP=null;
function resize(){const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(composer){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);}}
window.addEventListener('resize',resize);resize();
let HDRTEX=null;const WXB={},PUDH={};
const WXN=['Klar','Nebel','Nieselregen'];let WX=0,WXC=0,WXR=1;   // WXC: Bewoelkung 0..1 (Live), WXR: Regenstaerke (1 = bisheriger Nieselregen, 0.5 leicht, 1.7 stark)
const WXS={rain:0,fog:0,day:1};
function growMat(m,gain){m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float k_=1.0+clamp((distance(ip_,cameraPosition)-8.0)/70.0,0.0,1.0)*'+gain.toFixed(2)+';\n transformed.xz*=k_;\n#endif');};m.customProgramCacheKey=()=>'gm'+gain;return m;}   // Feingut (Laub, Nadeln, Zweige) waechst mit der Entfernung, damit es in der Ferne nicht verschwindet und sich erst vor dem Rad aufbaut
const WETG=[];function wetReg(m,base){WETG.push({m:m,c:(base||m.color).clone()});wetApply();}
function wetApply(){const k=1-0.42*WXS.rain;WETG.forEach(o=>{o.m.color.copy(o.c).multiplyScalar(k);o.m.roughness=WXS.rain?0.42:1;o.m.needsUpdate=false;});}   // Regen: Trail und Schotter werden dunkel, nass und glaenzend
let PUSHOFF=null;   // Kleinmobiliar-Abstand zu gerenderten Strassen (wird beim Aufbau der Umgebung gesetzt)
let NIGHT=false,MOON=false,NOIR=false;const NT={emi:[],pools:[],lampPts:[],stars:null,city:null,moon:null,halo:null,lamp:null,lampT:null,flood:null,floodT:null,env:null,bloom:null};   // Nachtfahrt (nur Bergkamen): Taste L
try{const q=new URLSearchParams(location.search).get('nightride')||new URLSearchParams(location.search).get('nacht');NIGHT=MW&&q==='1';MOON=MW&&(new URLSearchParams(location.search).get('mond')==='1'||localStorage.getItem('miworu_moon')==='1');if(MOON&&MW&&q===null)NIGHT=NIGHT||localStorage.getItem('miworu_night')==='1';NOIR=MOON&&localStorage.getItem('miworu_noir')==='1';}catch(e){}
var AMB_SUNNY=(()=>{try{const g=k=>localStorage.getItem(k)==='1';return !(g('miworu_wxl')||g('miworu_wxfix')||g('miworu_wxstorm')||g('miworu_wxsnow')||g('miworu_wxaut'));}catch(e){return true;}})();   // Ambiente "Sonnig": immer sonnig und hell, die Tageszeit bestimmt nur Sonnenhoehe und Schatten
let WXLIVE=false,WXLIVEOK=false;   // Wetter: nur Aus oder Live (Open-Meteo zur Strecken-Position); ?wetter=0|1|2 erzwingt festen Zustand (Entwicklung)
try{const q=new URLSearchParams(location.search).get('wetter');if(q!==null&&!isNaN(+q))WX=clamp(+q|0,0,2);else WXLIVE=localStorage.getItem('miworu_wxl')==='1';}catch(e){}
// Qualitaetsstufen (Taste Q): Aufloesung, Schattenkarte
const TILES=[];const TREE_FAR=[0,360,560,950].map(v=>v*((RT&&(RT.mad||RT.sco||DVL))?1.7:1));let GRS=null;   // Sichtweite fuer Baum-/Buschkacheln je Qualitaetsstufe (m)
let DRS=1;   // dynamische Aufloesung: faellt bei zu niedriger Bildrate in kleinen Schritten, steigt wieder, wenn Luft ist
const QN={1:'Niedrig',2:'Mittel',3:'Hoch'};let quality=2;try{quality=clamp(+localStorage.getItem('miworu_q')||2,1,3);}catch(e){}
let MAXG=false;try{MAXG=localStorage.getItem('miworu_max')==='1';}catch(e){}   // Grafik Max = Hoch + Luftbild-Textur (nur Strecken mit dopx-Daten)
const maxOn=()=>PHX.avail&&MAXG&&quality===3;
const QE=()=>quality>1?3:1;   // Mittel und Hoch teilen die Aufloesung/Sichtweite/Schatten der frueheren Stufe Hoch (lief auf dem iPad gut); Hoch fuegt nur die Nachbearbeitung hinzu
function applyQ(){
  const dpr=window.devicePixelRatio||1;
  renderer.setPixelRatio([0,Math.min(dpr,0.7),Math.min(dpr,1.25),IOSX?Math.min(dpr,1.5):Math.max(Math.min(dpr,2),1.5)][QE()]*DRS);   // Niedrig bewusst weich, Hoch mit Supersampling
  scene.fog.density=[0,0.0009,0.00055,0.0004][QE()]*[1,5,2.2][WX]*(STORM()?1.5:1)*(NIGHT?(MOON?1.35:1.7):1)*((RT&&RT.alp)?0.32:(RT&&RT.mad)?1.5:1)*(1+SEA.win.value*0.7);                                  // Niedrig: naeher Dunst, spart Fernsicht
  sun.castShadow=quality>1&&!NIGHT&&WX!==2;if(NT.lamp)NT.lamp.castShadow=NIGHT&&quality>1;if(GRS)GRS.visible=quality>1;                                                       // Niedrig: keine Schatten, kein Gras
  const sz=[0,1024,2048,IOSX?2048:4096][QE()];
  if(sun.shadow.mapSize.x!==sz){sun.shadow.mapSize.set(sz,sz);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
  resize();
}
applyQ();
const qLabel=()=>quality===3?(maxOn()?'Max · 30 fps':'Hoch · 30 fps'):quality===1&&FPSCAP===30?'Akku · 30 fps':QN[quality];   // Akku = Niedrig (kleine Aufloesung, keine Schatten) + 30 fps   // Stufe 4 = Hoch mit 30 Bildern/s (Akku sparen)
function cycleQ(){if(PHX.avail&&quality===3&&!MAXG){MAXG=true;}else{MAXG=false;if(quality===1&&FPSCAP===0){FPSCAP=30;}else{quality=quality%3+1;FPSCAP=quality===3?30:0;}}try{localStorage.setItem('miworu_max',MAXG?'1':'0');localStorage.setItem('miworu_q',quality);localStorage.setItem('miworu_fps',String(FPSCAP));}catch(_){}applyQ();fxSetup();toastEl.textContent='Grafik: '+qLabel();toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1100);}
// Nachbearbeitung (nur Stufe "Hoch"): leichtes Bloom, Filmton, Vignette. ?fx=0 schaltet aus, ?fx=1 erzwingt.
function fxWanted(){let f=null;try{f=new URLSearchParams(location.search).get('fx');}catch(e){}if(f==='0')return false;if(f==='1')return true;if(IOSX)return false;return quality===3&&(MW||BK);}   // iPad: keine Nachbearbeitung (MSAA-Float-Puffer + Bloom sind zu schwer)
function fxSetup(){
  if(!fxWanted()){FXon=false;return;}
  if(!composer){
    const w=window.innerWidth,h=window.innerHeight;
    const rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,samples:4});
    composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,camera));
    composer.addPass(new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',   // Schutz: NaN/Inf-Pixel wuerden im Bloom als schwarze Quadrate aufblitzen
      fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec3 r=texture2D(tDiffuse,vUv).rgb;if(any(isnan(r))||any(isinf(r)))r=vec3(0.0);gl_FragColor=vec4(clamp(r,0.0,48.0),1.0);}'}));
    const bl=new UnrealBloomPass(new THREE.Vector2(w/2,h/2),0.14,0.55,0.93);composer.addPass(bl);NT.bloom=bl;if(NIGHT){bl.strength=0.45;bl.threshold=0.85;bl.radius=0.7;}
    FXP=new ShaderPass({uniforms:{tDiffuse:{value:null},exposure:{value:0.95},vig:{value:0.1},spd:{value:0},ray:{value:0},glr:{value:0},sunUV:{value:new THREE.Vector2(0.5,0.5)},rayCol:{value:new THREE.Color(1.0,0.8,0.52)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`uniform sampler2D tDiffuse;uniform float exposure,vig,spd,ray,glr;uniform vec2 sunUV;uniform vec3 rayCol;varying vec2 vUv;
        vec3 RRT(vec3 v){vec3 a=v*(v+0.0245786)-0.000090537;vec3 b=v*(0.983729*v+0.4329510)+0.238081;return a/b;}
        void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
          if(spd>0.05){vec2 d2=vUv-0.5;float eg=smoothstep(0.12,0.7,length(d2));vec3 ab=c;for(int k=1;k<=4;k++)ab+=texture2D(tDiffuse,vUv-d2*spd*0.075*eg*float(k)).rgb;c=mix(c,ab/5.0,smoothstep(0.0,0.25,eg));}   // Tempo: Rand verwischt, Mitte bleibt scharf
          if(ray>0.001){vec2 dv=sunUV-vUv;vec3 ac=vec3(0.0);float w=1.0;for(int i=0;i<10;i++){vec2 q=vUv+dv*(float(i)+0.5)/10.0*0.9;vec3 sm=texture2D(tDiffuse,q).rgb;float L=dot(sm,vec3(0.33,0.5,0.17));ac+=vec3(smoothstep(0.62,1.0,L))*w;w*=0.9;}c+=rayCol*ac*ray*(1.0-clamp(length(dv),0.0,1.0)*0.5)*0.15;}
          if(glr>0.001){float gd=length(vUv-sunUV);c+=rayCol*glr*(0.16*exp(-gd*5.5)+0.012);c=mix(c,vec3(dot(c,vec3(0.33,0.5,0.17))),glr*0.05);}   // Gegenlicht: Blendung, heller Schleier, weniger Kontrast
          c*=exposure*1.03/0.6;
          c=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777))*c;c=RRT(c);
          c=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602))*c;c=clamp(c,0.0,1.0);
          float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,1.06);c=pow(c,vec3(0.9))+0.01;   // leichte Saettigung und Kontrast
          vec2 d=vUv-0.5;c*=1.0-(vig+spd*0.3)*dot(d,d)*2.2;
          c=mix(pow(clamp(c,0.0,1.0),vec3(0.41666))*1.055-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));
          gl_FragColor=vec4(c,1.0);}`});
    composer.addPass(FXP);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);
  }
  FXon=true;
}
fxSetup();

// ================= Himmel =================
const sky=new THREE.Mesh(new THREE.SphereGeometry((RT&&(RT.alp||RT.mad||RT.sco))?16000:4500,32,16),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{sunDir:{value:SUN},time:{value:0},zenCol:{value:new THREE.Vector3(0.10,0.27,0.60)},horCol:{value:new THREE.Vector3(0.62,0.74,0.86)},sunCol:{value:new THREE.Vector3(1.0,0.85,0.6)},cloudTint:{value:new THREE.Vector3(1,1,1)},ovc:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:[
  'uniform vec3 sunDir;uniform float time;uniform vec3 zenCol,horCol,sunCol,cloudTint;uniform float ovc;varying vec3 vDir;',
  'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
  'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}',
  'float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*noise(p);p*=2.03;a*=0.5;}return s;}',
  'void main(){',
  ' vec3 d=normalize(vDir);float h=max(d.y,0.0);',
  ' vec3 zen=zenCol,hor=horCol;',
  ' vec3 col=mix(hor,zen,pow(h,0.45));',
  ' float sd=max(dot(d,sunDir),0.0);',
  ' col+=sunCol*(pow(sd,350.0)*6.0+pow(sd,12.0)*0.25+pow(sd,4.0)*0.3*pow(1.0-h,3.0));',
  ' vec2 uv=d.xz/(h+0.12)*0.9+vec2(time*0.004,0.0);',
  ' float c=fbm(uv*1.2);float cov=smoothstep(0.46-0.4*ovc,0.72-0.35*ovc,c);',
  ' float sh=fbm(uv*1.2+sunDir.xz*0.15);',
  ' vec3 cc=mix(vec3(0.50,0.56,0.66),vec3(1.25,1.2,1.15),smoothstep(0.3,0.8,1.0-sh*0.9+sd*0.3));',
  ' cc*=cloudTint;col=mix(col,cc,cov*smoothstep(0.0,0.12,d.y)*0.9);',
  ' float edge=smoothstep(0.46,0.58,c)*(1.0-smoothstep(0.58,0.78,c));col+=sunCol*edge*pow(sd,2.0)*0.45*smoothstep(0.0,0.12,d.y);',   // Wolkenraender hellen zur Sonne hin auf (Silberrand)
  ' vec2 u2=d.xz/(h+0.35)*vec2(0.55,1.5)+vec2(time*0.0025,time*0.0008);',   // zweite, hohe Schicht: duenne Schleierwolken
  ' float ci=fbm(u2*vec2(1.0,4.0)+3.7);float cir=smoothstep(0.52,0.85,ci)*smoothstep(0.02,0.25,d.y)*0.38*(1.0-cov*0.7);',
  ' col=mix(col,cloudTint*mix(vec3(0.85,0.9,1.0),vec3(1.2,1.15,1.05),sd),cir);',
  ' col=mix(hor,col,smoothstep(-0.02,0.06,d.y));',
  ' gl_FragColor=vec4(col,1.0);',
  ' #include <tonemapping_fragment>',
  ' #include <colorspace_fragment>',
  '}'].join('\n')
}));
sky.frustumCulled=false;scene.add(sky);

// ================= Nachtmodus (Bergkamen): Mond, Sterne, Stadtlichter, Kopflampe, leuchtende Fenster und Laternen =================
const radTex=(c0)=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,c0);r.addColorStop(0.35,c0.replace(/[\d.]+\)$/,'0.35)'));r.addColorStop(1,c0.replace(/[\d.]+\)$/,'0)'));g.fillStyle=r;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;};
NT.poolTex=MW?radTex('rgba(255,214,150,1)'):null;
if(MW){
  const rr=(()=>{let q=424242;return()=>{q=(q*16807)%2147483647;return q/2147483647;};})();
  {const n=1500,P=new Float32Array(n*3),C=new Float32Array(n*3);for(let i=0;i<n;i++){const y=0.03+rr()*0.97,a=rr()*6.2832,r=Math.sqrt(1-y*y),k=4400;P[i*3]=Math.cos(a)*r*k;P[i*3+1]=y*k;P[i*3+2]=Math.sin(a)*r*k;const b=0.35+0.65*Math.pow(rr(),2.2),t=rr();C[i*3]=b*(t<0.3?1:0.85);C[i*3+1]=b*0.9;C[i*3+2]=b*(t<0.3?0.8:1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
    NT.stars=new THREE.Points(g,new THREE.PointsMaterial({size:1.7,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:0.95,depthWrite:false,fog:false}));NT.stars.frustumCulled=false;NT.stars.visible=false;scene.add(NT.stars);}
  {const P=[],C=[];for(let c=0;c<26;c++){const az=rr()*6.2832,sp=0.012+rr()*0.07,cnt=40+(rr()*160|0),warm=rr();for(let i=0;i<cnt;i++){const a=az+(rr()+rr()+rr()-1.5)*sp,el=0.0012+Math.pow(rr(),1.8)*0.014,r=Math.cos(el),k=4300;P.push(Math.sin(a)*r*k,Math.sin(el)*k,Math.cos(a)*r*k);const b=0.5+0.5*rr();C.push(b,b*(0.68+0.25*warm),b*(0.4+0.3*warm));}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    NT.city=new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:1,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));NT.city.frustumCulled=false;NT.city.visible=false;scene.add(NT.city);}
  NT.moon=new THREE.Mesh(new THREE.CircleGeometry(95,40),new THREE.MeshBasicMaterial({color:0xf3f1e4,fog:false,depthWrite:false,depthTest:false}));NT.moon.renderOrder=-20;NT.moon.visible=false;NT.moon.frustumCulled=false;scene.add(NT.moon);
  NT.halo=new THREE.Mesh(new THREE.PlaneGeometry(1100,1100),new THREE.MeshBasicMaterial({map:radTex('rgba(190,205,255,0.5)'),transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));NT.halo.visible=false;NT.halo.frustumCulled=false;scene.add(NT.halo);
  NT.lamp=new THREE.SpotLight(0xfff4e2,7.5,95,0.46,1.0,1);NT.lamp.visible=false;NT.lamp.shadow.mapSize.set(1024,1024);NT.lamp.shadow.camera.near=0.6;NT.lamp.shadow.camera.far=110;NT.lamp.shadow.bias=-0.0006;scene.add(NT.lamp);NT.lampT=new THREE.Object3D();scene.add(NT.lampT);NT.lamp.target=NT.lampT;
  NT.flood=new THREE.SpotLight(0xffecd0,1.3,34,1.0,1.0,1.2);NT.flood.visible=false;scene.add(NT.flood);NT.floodT=new THREE.Object3D();scene.add(NT.floodT);NT.flood.target=NT.floodT;
}
function nightSky(u){   // wird am Ende von applySun aufgerufen: Nacht ueberschreibt Licht, Himmel und Dunst
  if(!MW)return;
  if(scene.environment)NT.env=scene.environment;
  if(!NIGHT&&DARK&&NIGHT_SUP){   // Dunkelheit, Licht per L ausgeschaltet: nur schemenhafte Landschaft (kaum Licht, dunkler Himmel), Hinweis zum Einschalten
    sun.color.setRGB(0.4,0.48,0.8);sun.intensity=0.03;sun.castShadow=false;
    hemi.color.setRGB(0.09,0.115,0.21);hemi.groundColor.setRGB(0.02,0.022,0.032);hemi.intensity=0.2;
    renderer.toneMappingExposure=1.0;
    u.horCol.value.set(0.03,0.045,0.085);u.zenCol.value.set(0.003,0.007,0.026);u.sunCol.value.set(0,0,0);u.cloudTint.value.set(0.03,0.04,0.07);
    scene.fog.color.setRGB(0.028,0.04,0.075);if(scene.background&&scene.background.isColor)scene.background=new THREE.Color(0.028,0.04,0.075);
    scene.environment=null;WXS.day=0.12;return;}
  if(!NIGHT){if(NT.env&&scene.environment!==NT.env)scene.environment=NT.env;return;}
  SUN.set(-0.3,0.78,0.6).normalize();
  if(MOON){   // Mondschein: fahles, bläuliches Licht, die Landschaft ist als kühle Silhouette gut zu erkennen, die Stirnlampe kommt dazu
    sun.color.setRGB(0.68,0.78,1.0);sun.intensity=0.75;
    hemi.color.setRGB(0.26,0.34,0.5);hemi.groundColor.setRGB(0.07,0.085,0.12);hemi.intensity=0.67;
    renderer.toneMappingExposure=1.02;
    u.horCol.value.set(0.11,0.15,0.24);u.zenCol.value.set(0.016,0.032,0.08);u.sunCol.value.set(0.8,0.86,1.0);u.cloudTint.value.set(0.15,0.18,0.27);
    scene.fog.color.setRGB(0.085,0.11,0.17);if(scene.background&&scene.background.isColor)scene.background=new THREE.Color(0.085,0.11,0.17);
    scene.environment=null;WXS.day=0.2;return;}
  sun.color.setRGB(0.5,0.6,0.95);sun.intensity=0.2;
  hemi.color.setRGB(0.08,0.1,0.2);hemi.groundColor.setRGB(0.025,0.03,0.045);hemi.intensity=0.3;
  renderer.toneMappingExposure=1.05;
  u.horCol.value.set(0.035,0.055,0.11);u.zenCol.value.set(0.004,0.009,0.032);u.sunCol.value.set(0.55,0.6,0.8);u.cloudTint.value.set(0.05,0.06,0.1);
  scene.fog.color.setRGB(0.025,0.035,0.07);if(scene.background&&scene.background.isColor)scene.background=new THREE.Color(0.025,0.035,0.07);
  scene.environment=null;WXS.day=0.12;
}
function nightApply(){
  document.body.classList.toggle('night',NIGHT);
  [NT.stars,NT.city,NT.moon,NT.halo].forEach(o=>{if(o)o.visible=NIGHT;});
  if(NT.stars)NT.stars.material.opacity=WX?0.15:0.95;if(NT.city)NT.city.material.opacity=WX?0.45:1;
  if(NT.lamp){NT.lamp.visible=NIGHT;NT.lamp.castShadow=NIGHT&&quality>1;NT.flood.visible=NIGHT;}
  NT.emi.forEach(m=>{m.emissiveIntensity=NIGHT?m.userData.nI*(MOON?1:0.4):m.userData.dI;});
  NT.pools.forEach(p=>{p.visible=NIGHT;});
  if(window.__pudM){const w=window.__pudM;   // Pfuetzen nachts: leicht aufgerauht, damit die Stirnlampe ein breites Glanzlicht erzeugt, und mit schwachem Himmelsschimmer
    w.roughness=NIGHT?0.1:0.015;w.color.setHex(NIGHT?0x2c3340:0x1f1c18);w.emissive.setHex(NIGHT?0x101a2c:0x000000);w.envMapIntensity=NIGHT?4.2:2.4;w.opacity=NIGHT?0.97:0.93;}
  if(NT.bloom){NT.bloom.strength=NIGHT?0.45:0.14;NT.bloom.threshold=NIGHT?0.85:0.93;NT.bloom.radius=NIGHT?0.7:0.55;}
  sun.castShadow=quality>1&&(!NIGHT||MOON);
  document.body.classList.toggle('moon',NIGHT&&MOON&&!NOIR);document.body.classList.toggle('noir',NIGHT&&MOON&&NOIR);   // Cockpit/Lenker im blauen Mondlicht (Stil unten)
  applySun(true);hintHud.k=null;
}
{const st=document.createElement('style');renderer.domElement.classList.add('glcv');st.textContent='body.noir #c.glcv{filter:grayscale(1) contrast(1.28) brightness(.88)!important}body.noir #cockpit,body.noir #cockfork,body.noir #ckwrap,body.noir .ckc,body.noir .ckfx,body.noir img.c2{filter:grayscale(1) brightness(.62) contrast(1.15)!important}body.noir #grain{opacity:.16!important}body.moon #c.glcv{filter:url(#moonf) brightness(.95) contrast(1.12)!important}body.moon #cockpit,body.moon #cockfork,body.moon #ckwrap,body.moon .ckc,body.moon .ckfx,body.moon img.c2{filter:url(#moonf) brightness(.7) contrast(1.08)!important}';document.head.appendChild(st);
 const sv=document.createElementNS('http://www.w3.org/2000/svg','svg');sv.setAttribute('width','0');sv.setAttribute('height','0');sv.style.position='absolute';   // Farbmatrix: Haelfte Originalfarbe, Haelfte Helligkeit als kuehles Blau (Gruen bleibt als dunkles Blaugruen erkennbar)
 sv.innerHTML='<filter id="moonf" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.60 0.23 0.04 0 0  0.13 0.77 0.05 0 0  0.17 0.34 0.58 0 0  0 0 0 1 0"/></filter>';document.body.appendChild(sv);}
function toggleMoon(){if(!MW)return;setMoonAmb(!WXMOON);cycleWXFinish();}
// ---- Schwarzweiss (Mondschein + Noir): Windbett mit Windböen, keine Tiergeräusche ----
const HOR={wind:0,gust:0};
function horrorFrame(now){
  const on=NIGHT&&MOON&&NOIR&&running&&!paused&&typeof st!=='undefined'&&st&&st.pos!==undefined;
  if(!on){if(HOR.wind){HOR.wind=0;AUDIO.horrorWind(0);AUDIO.setNoAnim(false);}return;}
  if(!HOR.wind){HOR.wind=1;AUDIO.horrorWind(0.26);AUDIO.setNoAnim(true);}
  if(now>HOR.gust){HOR.gust=now+(9+Math.random()*14)*1000;AUDIO.horrorWind(0.5);setTimeout(()=>{if(HOR.wind)AUDIO.horrorWind(0.26);},3500+Math.random()*2500);}   // Windboeen: das Heulen schwillt immer wieder an
}
const MISTS=[];let MISTON=false;
function mistFrame(now){
  horrorFrame(now);   // Nebelschwaden im Mondschein: weiche, langsam driftende Schleier knapp ueber dem Boden, nur in Fahrernaehe sichtbar
  if(NIGHT&&MOON&&NOIR&&running&&!paused){   // Schwarzweiss: keine Nebelschwaden, dafuer ab und zu ein leichtes, fernes Wetterleuchten
    if(!mistFrame.nf)mistFrame.nf=now+(100+Math.random()*60)*1000;
    if(now>mistFrame.nf){mistFrame.nf=now+(120+Math.random()*120)*1000;noirFlash();}}
  const on=NIGHT&&MOON&&!NOIR&&quality>0&&typeof st!=='undefined'&&st&&st.pos!==undefined;
  if(!on){if(MISTON){MISTS.forEach(m=>{m.sp.visible=false;});MISTON=false;}return;}
  if(!MISTS.length){
    const tex=radTex('rgba(150,172,222,0.6)'),r=(()=>{let s=77;return()=>(s=(s*16807)%2147483647)/2147483647;})();
    for(let i=4;i<N-4;i+=14){   // etwa alle 28 m ein Schleier
      const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),o=(r()*2-1)*16,x=PX[i]+rx*o,z=PZ[i]+rz*o;
      const mat=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0,color:0x8296be,fog:false,depthTest:false});
      const sp=new THREE.Sprite(mat);const sz=30+r()*48;sp.scale.set(sz,sz*(0.26+r()*0.16),1);sp.position.set(x,gnd(x,z)+0.9+r()*1.8,z);sp.visible=false;sp.renderOrder=4;scene.add(sp);
      MISTS.push({sp:sp,i:i,s:i*SEG,x0:x,z0:z,y0:sp.position.y,ph:r()*6.283,sp2:0.06+r()*0.08,a:0.16+r()*0.16});
    }
    for(let i=20;i<N-20;i+=22+((r()*20)|0)){   // zusaetzlich grosse Nebelschwaden (alle ~60 m, je 3-5 versetzt und verschieden hoch), beim Einfahren sehr weich
      const nb=3+((r()*3)|0),h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),ob=(r()*2-1)*8;
      for(let b=0;b<nb;b++){
        const o=ob+(r()*2-1)*9,x=PX[i+b*3]+rx*o,z=PZ[i+b*3]+rz*o,mat=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0,color:0x8a9cc0,fog:false,depthTest:false});
        const sp=new THREE.Sprite(mat),sz=90+r()*90;sp.scale.set(sz,sz*(0.2+r()*0.16),1);sp.position.set(x,gnd(x,z)+0.6+r()*2.4,z);sp.visible=false;sp.renderOrder=4;scene.add(sp);
        MISTS.push({sp:sp,i:i,s:(i+b*3)*SEG,x0:x,z0:z,y0:sp.position.y,ph:r()*6.283,sp2:0.03+r()*0.04,a:0.3+r()*0.16,nr:26});
      }
    }
  }
  MISTON=true;const t=now/1000,p=st.pos;
  for(let k=0;k<MISTS.length;k++){const m=MISTS[k],d=m.s-p,sp=m.sp;
    if(d<-30||d>300){if(sp.visible)sp.visible=false;continue;}
    sp.visible=true;
    sp.position.x=m.x0+Math.sin(t*m.sp2+m.ph)*5;sp.position.z=m.z0+Math.cos(t*m.sp2*0.8+m.ph)*5;sp.position.y=m.y0+Math.sin(t*0.13+m.ph)*0.25;
    const fade=Math.min(1,(d+30)/40)*(1-Math.min(1,Math.max(0,(d-220)/80)));
    const cd=camera.position.distanceTo(sp.position),nr=m.nr||14,near=Math.min(1,Math.max(0,(cd-nr)/(nr*2.6)));   // nahe an der Kamera ganz weich ausgeblendet (keine harten Flaechen vorm Rad)
    sp.material.opacity=m.a*fade*near*near*(3-2*near)*(0.75+0.25*Math.sin(t*0.2+m.ph*2));}
}
const EYP=[],EYS={x:0,z:0,h:0},EYC=[0xd8ff9a,0xffe08a,0xffb070,0xbfe8ff];let eyNext=0;   // leuchtende Augenpaare im Dickicht (alle dunklen Modi)
function eyeFrame(now,dt){
  const on=NIGHT&&typeof st!=='undefined'&&st&&st.pos!==undefined&&running&&!paused&&quality>0;
  if(!on){EYP.forEach(e=>{if(e.on){e.on=false;e.a.visible=e.b.visible=false;}});return;}
  if(!eyNext)eyNext=now+8000;
  if(now>eyNext&&TOTAL-st.pos>80){eyNext=now+(9+Math.random()*16)*1000;
    for(let t=0;t<12;t++){
      const s=st.pos+22+Math.random()*45;if(s>TOTAL-50)break;
      sample(s,EYS);const o=(Math.random()<0.5?-1:1)*(5+Math.random()*9),x=EYS.x-Math.cos(EYS.h)*o,z=EYS.z+Math.sin(EYS.h)*o;
      if(forestD(x,z)<0.4||inBuilding(x,z))continue;
      let e=EYP.find(q=>!q.on);
      if(!e){if(EYP.length>=3)break;const mk=()=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:wlEyeTex(),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity:0}));sp.visible=false;scene.add(sp);return sp;};e={a:mk(),b:mk(),on:false};EYP.push(e);}
      const col=EYC[(Math.random()*EYC.length)|0],gap=0.05+Math.random()*0.05,y=gnd(x,z)+0.18+Math.random()*1.0,px=-Math.sin(EYS.h)*0,sz=0.1+Math.random()*0.06;
      const ca=camera.position,dx=x-ca.x,dz=z-ca.z,dl=Math.hypot(dx,dz)||1;   // Paar steht quer zur Blickrichtung
      e.a.position.set(x-dz/dl*gap,y,z+dx/dl*gap);e.b.position.set(x+dz/dl*gap,y,z-dx/dl*gap);
      e.a.material.color.setHex(col);e.b.material.color.setHex(col);e.a.scale.setScalar(sz);e.b.scale.setScalar(sz);
      e.x=x;e.z=z;e.t=0;e.life=3+Math.random()*4;e.bl=0.8+Math.random()*1.6;e.on=true;e.a.visible=e.b.visible=true;break;}
  }
  EYP.forEach(e=>{if(!e.on)return;
    e.t+=dt;const cd=Math.hypot(camera.position.x-e.x,camera.position.z-e.z);
    let o=Math.min(1,e.t/0.7)*Math.min(1,Math.max(0,(e.life-e.t)/0.8))*Math.min(1,Math.max(0,(cd-3)/4));   // weich ein-/ausblenden, beim Herankommen verloeschen sie
    const bt=e.t%(e.bl+2.2);if(bt>e.bl+2.0)o*=Math.max(0,1-Math.min(1,(bt-e.bl-2.0)/0.1))*0;   // kurzes Blinzeln
    const fl=0.85+0.15*Math.sin(e.t*7+e.x);
    e.a.material.opacity=e.b.material.opacity=o*fl;
    if(e.t>e.life||cd<2.5){e.on=false;e.a.visible=e.b.visible=false;}});
}
const _nd=new THREE.Vector3();
function nightFrame(){
  mistFrame(performance.now());eyeFrame(performance.now(),Math.min(0.1,(nightFrame.pt?performance.now()-nightFrame.pt:16)/1000));nightFrame.pt=performance.now();
  if(!NT.lamp)return;
  const cp=camera.position;
  if(NIGHT){   // im Wald deutlich dunkler (Kronendach), in der Stadt heller (Streulicht von Laternen und Fenstern)
    const fd=forestD(cp.x,cp.z),ur=NT.houseNear&&NT.houseNear(cp.x,cp.z,50)?1:0;NT.fd=(NT.fd===undefined?fd:NT.fd+(fd-NT.fd)*0.04);NT.ur=(NT.ur===undefined?ur:NT.ur+(ur-NT.ur)*0.04);
    if(MOON){const nk=NOIR?0.72:0.74;hemi.intensity=(0.5+0.4*(1-NT.fd)+0.2*NT.ur*(1-0.6*NT.fd))*nk;sun.intensity=(0.25+0.5*(1-NT.fd))*nk;renderer.toneMappingExposure=(NOIR?1.25:1.02)+0.08*NT.ur;}   // Mondschein: Wald etwas dunkler, Lichtungen und Wege blau beleuchtet
    else{hemi.intensity=0.07+0.2*(1-NT.fd)+0.2*NT.ur*(1-0.6*NT.fd);sun.intensity=0.025+0.09*(1-NT.fd);   // Nacht: deutlich dunkler, der Wald erscheint nur noch im Lampenkegel
    renderer.toneMappingExposure=1.05+0.1*NT.ur;}
    NT.lamp.intensity=7.5*(1+0.15*NT.fd);NT.flood.intensity=1.3;}
  NT.stars.position.copy(cp);NT.city.position.copy(cp);
  NT.moon.position.copy(cp).addScaledVector(SUN,4200);NT.moon.lookAt(cp);NT.halo.position.copy(cp).addScaledVector(SUN,4150);NT.halo.lookAt(cp);
  if(!NIGHT&&DARK&&NIGHT_SUP){NT.lamp.visible=false;NT.flood.visible=false;return;}   // Licht per L aus: stockdunkel
  if(!NIGHT){   // Daemmerung/Dunkelheit ohne Nightride (z.B. Ambiente Live): Licht geht mit abnehmender Sonne automatisch an, Nightride-Look bleibt unberuehrt
    const al=window.__sun?window.__sun.alt:90,dl=BK?1-sstep(1,9,al):0;
    if(dl>0.02){NT.lamp.visible=true;NT.flood.visible=true;NT.lamp.castShadow=false;NT.lamp.intensity=7.5*dl;NT.flood.intensity=1.3*dl;}
    else{NT.lamp.visible=false;NT.flood.visible=false;return;}}
  camera.getWorldDirection(_nd);
  NT.lamp.position.copy(cp);NT.lamp.position.y+=0.05;NT.lampT.position.copy(cp).addScaledVector(_nd,30);NT.lampT.updateMatrixWorld();
  NT.flood.position.copy(NT.lamp.position);NT.floodT.position.copy(cp).addScaledVector(_nd,8);NT.floodT.position.y-=1.2;NT.floodT.updateMatrixWorld();
}
function toggleNight(){if(!MW)return;const want=!NIGHT;   // manuell an/aus; bei Auto-Nacht (Tageszeit Live) schaltet L die Nacht bis zum Tag ab
  if(want){NIGHT_MAN=true;NIGHT_SUP=false;}else{NIGHT_MAN=false;if(NIGHT_AUTO){NIGHT_AUTO=false;NIGHT_SUP=true;}}
  NIGHT=want;try{localStorage.setItem('miworu_night',NIGHT_MAN?'1':'0');}catch(_){}nightApply();toastEl.textContent='Nightride: '+(NIGHT?'an':'aus');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1200);}

// Sonnenstand nach Uhrzeit (nur Bergkamen). Nie dunkler als leichte Daemmerung: unter ~5 Grad Sonnenhoehe bleibt das Licht auf diesem Niveau.
// Test: ?zeit=7.5 (Uhrzeit in Stunden, lokale Zeit)
var DARK=false;const AMB_SUNNY_ON=()=>AMB_SUNNY&&TODM===0;   // Sonnig: nie dunkel
let _sunMin=-1,TODM=0,TODUTC=null,NIGHT_MAN=NIGHT,NIGHT_AUTO=false,NIGHT_SUP=false;const TODN=['Live','Morgen','Mittag','Abend','Dämmerung','Nacht'];
function applySun(force){
  if(!BK)return;
  const d=new Date(),mn=Math.floor(d.getTime()/60000);if(!force&&mn===_sunMin)return;_sunMin=mn;
  let utc=d.getUTCHours()+d.getUTCMinutes()/60;
  const zp=new URLSearchParams(location.search).get('zeit');if(zp!==null&&!isNaN(+zp))utc=+zp+d.getTimezoneOffset()/60;if(TODUTC!==null)utc=TODUTC;
  const doy=Math.floor((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,0))/864e5);
  const phi=51.6*Math.PI/180,dec=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+doy)/365),H=((utc+7.6/15)%24-12)*15*Math.PI/180;
  const sa=Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H),alt=Math.asin(clamp(sa,-1,1));
  let A=Math.acos(clamp((Math.sin(dec)-Math.sin(phi)*sa)/(Math.cos(phi)*Math.cos(alt)+1e-6),-1,1));if(H>0)A=2*Math.PI-A;   // Azimut ab Nord, im Uhrzeigersinn
  const altE=Math.max(alt,((AMB_SUNNY&&TODM===0)?12:2.5)*Math.PI/180),ca=Math.cos(altE);   // Sonnig: Sonne nie unter 12 Grad
  SUN.set(ca*Math.sin(A),Math.sin(altE),-ca*Math.cos(A)).normalize();
  const deg=(AMB_SUNNY&&TODM===0)?Math.max(alt*180/Math.PI,12):alt*180/Math.PI,low=1-sstep(8,40,deg),tw=sstep(-6,9,deg);   // low: tiefe Sonne (warm), tw: 1 = Tag, 0 = Daemmerung
  {   // Tageszeit Live: nach Sonnenuntergang automatisch Nightride-Look (mit Hysterese), morgens zurueck
    DARK=deg<-5&&!AMB_SUNNY_ON();   // draussen ist es dunkel (Sonnenstand), unabhaengig davon ob Nightride schon laeuft
    let a=NIGHT_AUTO;if(TODM===5)a=true;else if(!(TODM===0&&TODUTC===null))a=false;else if(deg>-3){a=false;NIGHT_SUP=false;}else if(deg<-5&&!NIGHT_SUP)a=true;
    if(a!==NIGHT_AUTO){if(NIGHT_AUTO&&!a){NIGHT_MAN=false;try{localStorage.setItem('miworu_night','0');}catch(_){}}   // automatische Nacht endet (hellerer Modus oder Morgen): Nightride geht wieder aus, auch ein altes manuelles "an" bleibt nicht haengen
      NIGHT_AUTO=a;const n=NIGHT_MAN||NIGHT_AUTO;if(n!==NIGHT){NIGHT=n;nightApply();return;}}}
  const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  let sc=mixc([1.0,0.9,0.78],[1.0,0.46,0.2],low);sc=mixc([1.0,0.45,0.2],sc,tw);
  const inten=(0.95+1.55*sstep(4,30,deg))*(0.72+0.28*tw);
  sun.color.setRGB(sc[0],sc[1],sc[2]);sun.intensity=Math.max(0.85+0.5*tw,inten)*(0.2+0.8*tw);   // Daemmerung: Sonne deutlich schwaecher
  let hs=mixc([0.72,0.84,1.0],[0.88,0.72,0.66],low*0.7);hs=mixc([0.46,0.52,0.78],hs,tw);
  hemi.color.setRGB(hs[0],hs[1],hs[2]);hemi.groundColor.setRGB(0.34-0.1*(1-tw),0.31-0.1*(1-tw),0.22-0.02*(1-tw));hemi.intensity=0.8*(0.74+0.26*tw);
  renderer.toneMappingExposure=0.95*(1.0+0.12*(1-tw));
  let hor=mixc([0.62,0.74,0.86],[0.96,0.54,0.36],low*0.95);hor=mixc([0.86,0.40,0.26],hor,tw);   // Daemmerung: Sonnenuntergangs-Horizont (orange-rot)
  let zen=mixc([0.10,0.27,0.60],[0.14,0.25,0.52],low);zen=mixc([0.10,0.12,0.34],zen,tw);
  const u=sky.material.uniforms;u.horCol.value.set(hor[0],hor[1],hor[2]);u.zenCol.value.set(zen[0],zen[1],zen[2]);u.sunCol.value.set(sc[0],sc[1]*0.95,sc[2]*0.85);
  const ct=mixc([1,0.82,0.7],[1,1,1],1-low);u.cloudTint.value.set(ct[0]*(0.75+0.25*tw),ct[1]*(0.78+0.22*tw),ct[2]*(0.85+0.15*tw));
  {const dsF=(RT&&RT.alp)?0.6:0,lh=0.299*hor[0]+0.587*hor[1]+0.114*hor[2];   // Alpen: Dunst vor den Fernbergen entsaettigt (tiefe Sonne, vor allem im Winter: sonst sind alle Berge orange)
    scene.fog.color.setRGB(hor[0]+(lh*0.95-hor[0])*dsF,hor[1]+(lh-hor[1])*dsF,hor[2]+(lh*1.12-hor[2])*dsF);}
  scene.background=scene.background&&scene.background.isColor?new THREE.Color(hor[0],hor[1],hor[2]):scene.background;
  // Wetter: Nebel/Nieselregen nehmen Sonne und Farbe, Himmel und Dunst werden grau
  WXS.day=tw;WXS.rain=WX===2?1:0;wetApply();
  if(WX){const g=WX===1?0.74:(STORM()?0.27:0.5-0.06*clamp(WXR-1,-0.5,0.7)),k=WX===1?0.75:0.85,gr=[g*(0.9+0.1*tw),g*(0.92+0.08*tw),g*(0.96+0.04*tw)];
    const gm=(c)=>[c[0]+(gr[0]-c[0])*k,c[1]+(gr[1]-c[1])*k,c[2]+(gr[2]-c[2])*k];
    const h2=gm(hor),z2=gm(WX===1?[gr[0]*0.95,gr[1]*0.97,gr[2]]:[gr[0]*0.7,gr[1]*0.72,gr[2]*0.78]);
    u.horCol.value.set(h2[0],h2[1],h2[2]);u.zenCol.value.set(z2[0],z2[1],z2[2]);u.cloudTint.value.set(gr[0],gr[1],gr[2]);if(WX===2)u.sunCol.value.set(0,0,0);else u.sunCol.value.set(gr[0],gr[1],gr[2]);   // Regen: keine Sonnenscheibe, kein Himmelsglimmen
    scene.fog.color.setRGB(h2[0],h2[1],h2[2]);scene.background=new THREE.Color(h2[0],h2[1],h2[2]);
    if(WX===2){sun.color.setRGB(gr[0],gr[1],gr[2]);sun.intensity=0.1;hemi.intensity=STORM()?hemi.intensity*0.92+0.04:hemi.intensity*1.18+0.1;sun.castShadow=false;}   // Regen: keine Sonne, keine Schatten, nur diffuses Licht
    else{sun.intensity*=0.42;hemi.intensity*=1.15;}
  }
  if(WX!==2&&!NIGHT)sun.castShadow=quality>1;
  if(SEA.win.value&&WX===0){   // Winter/Schneefall: gedaempftes, weissgraues Licht, Himmel verwaschen
    const wk=SEA.win.value*0.55,wh=mixc(hor,[0.80,0.84,0.90],wk),wz=mixc(zen,[0.52,0.58,0.70],wk*0.9);
    u.horCol.value.set(wh[0],wh[1],wh[2]);u.zenCol.value.set(wz[0],wz[1],wz[2]);u.sunCol.value.multiplyScalar(0.5);u.cloudTint.value.set(0.92,0.94,0.98);
    scene.fog.color.setRGB(wh[0],wh[1],wh[2]);scene.background=scene.background&&scene.background.isColor?new THREE.Color(wh[0],wh[1],wh[2]):scene.background;
    sun.intensity*=0.62;hemi.intensity*=1.12;
  }
  {const ow=(WX===0&&!SEA.win.value)?clamp((WXC-0.2)/0.75,0,1):0;u.ovc.value=ow;   // Live-Bewoelkung: mehr Wolken im Himmel; ab ~50 % dichte Decke = gedaempftes, graues Licht, weiche Schatten
   const oc=(WX===0)?clamp((WXC-0.5)/0.45,0,1):0;
   if(oc>0&&!NIGHT){const g=0.64,gr=[g*(0.9+0.1*tw),g*(0.92+0.08*tw),g*(0.96+0.04*tw)],k=0.72*oc,hv=u.horCol.value,zv=u.zenCol.value;
     const h3=[hv.x+(gr[0]-hv.x)*k,hv.y+(gr[1]-hv.y)*k,hv.z+(gr[2]-hv.z)*k],z3=[zv.x+(gr[0]*0.78-zv.x)*k,zv.y+(gr[1]*0.8-zv.y)*k,zv.z+(gr[2]*0.86-zv.z)*k];
     u.horCol.value.set(h3[0],h3[1],h3[2]);u.zenCol.value.set(z3[0],z3[1],z3[2]);u.cloudTint.value.set(gr[0]*(0.8+0.2*(1-oc)),gr[1]*(0.8+0.2*(1-oc)),gr[2]*(0.8+0.2*(1-oc)));u.sunCol.value.multiplyScalar(1-0.85*oc);
     scene.fog.color.setRGB(h3[0],h3[1],h3[2]);scene.background=scene.background&&scene.background.isColor?new THREE.Color(h3[0],h3[1],h3[2]):scene.background;
     sun.intensity*=1-0.62*oc;hemi.intensity*=1+0.16*oc;if(oc>0.6)sun.castShadow=false;}}
  if(MW)nightSky(u);
  scene.fog.density=[0,0.0009,0.00055,0.0004][QE()]*[1,5,2.2][WX]*(STORM()?1.5:1)*(NIGHT?(MOON?1.35:1.7):1)*((RT&&RT.alp)?0.32:(RT&&RT.mad)?1.5:1)*(1+SEA.win.value*0.7);
  {let mn=1e9,mx=-1e9;for(let i=0;i<=N;i+=4){mn=Math.min(mn,PY[i]);mx=Math.max(mx,PY[i]);}GF.value.y=mn+(mx-mn)*0.35+5;GF.value.z=20;
   GF.value.x=((NIGHT?(MOON?(NOIR?0.25:0.6):0.2):(H<0?0.85:0.3)*(1-sstep(2,22,deg))*((RT&&RT.alp&&H>=0)?(TODM===1||TODM===4?1:TODM===3?0.3:0.35):1))*(TODM===2?0:1))*(WX===1?0.4:1)+SEA.win.value*0.12;}   // Alpen: Talnebel nur Morgen/Daemmerung/Nacht voll, Abend schwach, Live/Sonnig nur leicht
  window.__sun={alt:deg,az:A*180/Math.PI,utc:utc};
  {let h=document.getElementById('lampHint');
   if(!h){h=document.createElement('div');h.id='lampHint';h.style.cssText='position:absolute;left:50%;bottom:18%;transform:translateX(-50%);z-index:5;padding:10px 18px;border-radius:10px;background:rgba(10,14,28,.78);color:#dfe6ff;font:600 15px system-ui,sans-serif;letter-spacing:.3px;text-align:center;cursor:pointer;display:none;pointer-events:auto;border:1px solid rgba(160,180,255,.35)';
     h.textContent='Es ist dunkel – Licht einschalten: Taste L (oder hier tippen)';h.onclick=()=>{if(!NIGHT)toggleNight();};document.getElementById('wrap').appendChild(h);}
   h.style.display=(DARK&&NIGHT_SUP&&!NIGHT)?'block':'none';}
}
if(BK)applySun(true);

// ================= Foto-Assets (optional; ohne Dateien bleibt alles prozedural) =================
const ASSETS=import.meta.env.BASE_URL+'assets/';
const TL=new THREE.TextureLoader();
const PCACHE={};   // jede Textur wird nur einmal geladen/hochgeladen; weitere Nutzer bekommen Klone, die sich dieselben Bilddaten (und den Grafikspeicher) teilen
function photo(id,karte,srgb,cb){
  const k=id+'/'+karte;let e=PCACHE[k];
  if(e){if(e.q)e.q.push(cb);else{const c=e.t.clone();c.needsUpdate=true;cb(c);}return;}
  e=PCACHE[k]={t:null,q:[cb]};
  TL.load(ASSETS+'textures/'+id+'/'+karte+'.jpg',t=>{
    if(IOSX&&t.image&&t.image.width>1024){try{const c=document.createElement('canvas');c.width=c.height=1024;c.getContext('2d').drawImage(t.image,0,0,1024,1024);t.image=c;}catch(e){}}   // iPad: Texturen auf 1024 verkleinern (spart rund drei Viertel des Speichers)
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=IOSX?2:8;if(srgb)t.encoding=THREE.sRGBEncoding;
    e.t=t;const q=e.q;e.q=null;const cl=q.map((f,i)=>{if(!i)return t;const c=t.clone();c.needsUpdate=true;return c;});
    q.forEach((f,i)=>f(cl[i]));},undefined,()=>{e.q=null;});
}
function applyPhoto(mat,id,rx,ry,o){
  o=o||{};
  photo(id,'Diffuse',true,t=>{t.repeat.set(rx,ry);mat.map=t;if(o.color)mat.color.copy(o.color);mat.needsUpdate=true;if(o.onDiffuse)o.onDiffuse();});
  if(o.normal!==false)photo(id,'nor_gl',false,t=>{t.repeat.set(rx,ry);mat.normalMap=t;if(o.normalScale)mat.normalScale.set(o.normalScale,o.normalScale);mat.needsUpdate=true;});
  if(o.arm)photo(id,'arm',false,t=>{t.repeat.set(rx,ry);mat.roughnessMap=t;mat.roughness=1;if(o.ao){mat.aoMap=t;}mat.needsUpdate=true;});
}
// Himmelspanorama: Hintergrund, Umgebungslicht, Sonnenrichtung und Dunstfarbe kommen aus dem HDR
new RGBELoader().load(ASSETS+'hdri/kloofendal_48d_partly_cloudy_puresky.hdr',tex=>{
  const d=tex.image.data,w=tex.image.width,h=tex.image.height;
  let best=-1,bx=0,by=0;
  const rd=i=>THREE.DataUtils.fromHalfFloat(d[i]);   // r160: RGBELoader liefert Half-Float statt RGBE-Bytes
  for(let y=0;y<h/2;y+=2)for(let x=0;x<w;x+=2){const k=(y*w+x)*4,l=Math.max(rd(k),rd(k+1),rd(k+2));if(l>best){best=l;bx=x;by=y;}}
  const v=1-(by+0.5)/h,u=(bx+0.5)/w,lat=(v-0.5)*Math.PI,lon=(u-0.5)*2*Math.PI;
  if(!BK)SUN.set(Math.cos(lon)*Math.cos(lat),Math.max(0.35,Math.sin(lat)),Math.sin(lon)*Math.cos(lat)).normalize();
  let r=0,g=0,b=0,n=0;const yy=Math.floor(h*0.485);
  for(let x=0;x<w;x+=8){const k=(yy*w+x)*4;r+=rd(k);g+=rd(k+1);b+=rd(k+2);n++;}
  const hc=new THREE.Color(Math.min(1.2,r/n),Math.min(1.2,g/n),Math.min(1.2,b/n));
  {const Lh=0.299*hc.r+0.587*hc.g+0.114*hc.b;hc.r+=(Lh*0.95-hc.r)*0.55;hc.g+=(Lh*1.0-hc.g)*0.55;hc.b+=(Lh*1.08-hc.b)*0.55;hc.r=Math.min(1,hc.r);hc.g=Math.min(1,hc.g);hc.b=Math.min(1,hc.b);}   // Dunstfarbe: Mittel ueber den ganzen Horizont (auch die Sonnenseite) war zu orange -> Fernberge leuchteten orange; jetzt zur Haelfte entsaettigt, leicht kuehl
  if(!BK)scene.fog.color.copy(hc);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  const pm=new THREE.PMREMGenerator(renderer);
  scene.environment=pm.fromEquirectangular(tex).texture;pm.dispose();
  if(!BK){HDRTEX=tex;scene.background=tex;sky.visible=false;}
  hemi.intensity=0.5;if(BK)applySun(true);else{WXB.sun=undefined;applyWXOther();}
  scene.traverse(o=>{const m=o.material;if(m&&m.isMeshStandardMaterial&&!(m.userData&&m.userData.keepEnv))m.envMapIntensity=0.28;});
  window.__hdr={sun:SUN.toArray(),fog:hc.toArray(),best:best};
},undefined,()=>{});

// ================= Texturen (prozedural) =================
function canvasTex(w,h,draw,rep){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;}
  return t;
}
function speckle(g,w,h,n,cols,smin,smax){
  for(let i=0;i<n;i++){g.fillStyle=cols[(rnd()*cols.length)|0];const s=smin+rnd()*(smax-smin);g.fillRect(rnd()*w,rnd()*h,s,s);}
}
const texGround=canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#d2d2d2';g.fillRect(0,0,w,h);
  for(let i=0;i<260;i++){g.fillStyle='rgba('+(rnd()<0.5?'255,255,255':'90,90,90')+','+(0.05+rnd()*0.08)+')';g.beginPath();g.arc(rnd()*w,rnd()*h,10+rnd()*40,0,7);g.fill();}
  speckle(g,w,h,26000,['#f2f2f2','#b4b4b4','#9a9a9a','#e4e4e4','#c0c0c0'],1,3);
  g.lineWidth=1;
  for(let i=0;i<5000;i++){g.strokeStyle=rnd()<0.5?'rgba(255,255,255,0.35)':'rgba(70,70,70,0.3)';const x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-0.5)*5,y-3-rnd()*6);g.stroke();}
},true);
const texAsphalt=canvasTex(256,512,(g,w,h)=>{
  g.fillStyle='#4b4b4d';g.fillRect(0,0,w,h);
  speckle(g,w,h,16000,['#3b3b3d','#59595b','#666668','#303032','#505052'],1,2.6);
  g.fillStyle='rgba(135,135,130,0.10)';g.fillRect(w*0.2,0,w*0.2,h);g.fillRect(w*0.6,0,w*0.2,h);
  g.fillStyle='rgba(120,108,84,0.45)';g.fillRect(0,0,9,h);g.fillRect(w-9,0,9,h);
  speckle(g,18,h,900,['#7a7260','#8c846e','#5c5648'],1,3);
  g.save();g.translate(w-18,0);speckle(g,18,h,900,['#7a7260','#8c846e','#5c5648'],1,3);g.restore();
  g.strokeStyle='rgba(20,20,20,0.6)';g.lineWidth=1.2;
  for(let i=0;i<7;i++){let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<9;k++){x+=(rnd()-0.5)*26;y+=rnd()*22;g.lineTo(x,y);}g.stroke();}
},true);
const texDirt=canvasTex(256,512,(g,w,h)=>{
  g.fillStyle='#6a5136';g.fillRect(0,0,w,h);
  const cg=g.createLinearGradient(0,0,w,0);cg.addColorStop(0.2,'rgba(40,28,18,0)');cg.addColorStop(0.5,'rgba(40,28,18,0.55)');cg.addColorStop(0.8,'rgba(40,28,18,0)');
  g.fillStyle=cg;g.fillRect(0,0,w,h);
  speckle(g,w,h,22000,['#735a3e','#59432c','#80684c','#4a3723','#8a7860'],1,2.5);
  g.globalCompositeOperation='destination-in';
  const ag=g.createLinearGradient(0,0,w,0);ag.addColorStop(0,'rgba(0,0,0,0)');ag.addColorStop(0.28,'rgba(0,0,0,1)');ag.addColorStop(0.72,'rgba(0,0,0,1)');ag.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=ag;g.fillRect(0,0,w,h);
},true);
const texLeaf=canvasTex(512,512,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  const clumps=[];
  for(let i=0;i<95;i++){const an=rnd()*6.283,rr=Math.sqrt(rnd())*178;clumps.push([256+Math.cos(an)*rr,262+Math.sin(an)*rr*0.92]);}
  clumps.sort((a,b)=>b[1]-a[1]);
  clumps.forEach((c,ci)=>{
    for(let i=0;i<85;i++){
      const an=rnd()*6.283,rr=Math.sqrt(rnd())*34,x=c[0]+Math.cos(an)*rr,y=c[1]+Math.sin(an)*rr*0.8;
      const up=1-(y-(c[1]-28))/56;
      const lt=9+rnd()*9+up*13+(1-c[1]/512)*7;
      g.fillStyle='hsl('+(82+rnd()*30)+','+(30+rnd()*18)+'%,'+lt+'%)';
      g.save();g.translate(x,y);g.rotate(rnd()*6.283);g.beginPath();g.ellipse(0,0,4+rnd()*4,2+rnd()*2,0,0,6.283);g.fill();g.restore();
    }
  });
},false);
const texGrass=canvasTex(128,128,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  for(let i=0;i<110;i++){
    const x=6+rnd()*116,hh=34+rnd()*86,dx=(rnd()-0.5)*(18+hh*0.45),bw=0.9+rnd()*1.5,dry=rnd()<0.18;
    const gr=g.createLinearGradient(0,128,0,128-hh);
    if(dry){gr.addColorStop(0,'hsl(48,28%,28%)');gr.addColorStop(1,'hsl(46,38%,52%)');}
    else{const hu=70+rnd()*28;gr.addColorStop(0,'hsl('+hu+',38%,13%)');gr.addColorStop(1,'hsl('+(hu-6)+',44%,'+(30+rnd()*14)+'%)');}
    g.fillStyle=gr;g.beginPath();g.moveTo(x-bw,128);
    g.quadraticCurveTo(x-bw*0.6+dx*0.15,128-hh*0.55,x+dx,128-hh);
    g.quadraticCurveTo(x+bw*0.6+dx*0.15,128-hh*0.55,x+bw,128);g.closePath();g.fill();
  }
},false);
const texFields=canvasTex(1024,1024,(g,w,h)=>{
  g.fillStyle='#62803a';g.fillRect(0,0,w,h);
  const pal=['#6f8a3c','#8a9a4a','#b8a85a','#7a6a44','#4f7030','#9aa860','#c2b46a','#577a36','#a39a58'];
  for(let i=0;i<170;i++){g.save();g.translate(rnd()*w,rnd()*h);g.rotate((rnd()-0.5)*0.5);g.fillStyle=pal[(rnd()*pal.length)|0];g.fillRect(-60,-40,50+rnd()*130,30+rnd()*90);g.restore();}
  for(let i=0;i<90;i++){g.fillStyle='rgba(38,62,28,0.9)';g.beginPath();g.ellipse(rnd()*w,rnd()*h,8+rnd()*40,6+rnd()*22,rnd()*3,0,6.283);g.fill();}
  speckle(g,w,h,20000,['rgba(255,255,255,0.05)','rgba(0,0,0,0.06)'],2,5);
},true);

await BOOT('Gelände wird gebaut',25);
// ================= Gelände =================
const FC_HAY=L3(0x9a9052),FC_BRN=L3(0x5e4a30),FC_DK=L3(0x4a6628),FC_LT=L3(0x7f9a3e),FC_WD=L3(0x6c7a38);
function fieldCol(x,z){   // Felder/Wiesen: Flickenteppich aus Gruen, Heu, gepfluegt, Brache; unregelmaessige Raender, Verwilderung (keine einheitliche Plantage)
  const q=fbm(x/48+11,z/48+5),w=fbm(x/9+3,z/9+8),f=fbm(x/2.3+1,z/2.3+4);
  let c=mix3(FC_DK,FC_LT,sstep(0.38,0.62,fbm(x/31+2,z/31+9)));
  c=mix3(c,FC_HAY,sstep(0.56,0.7,q)*0.8);c=mix3(c,FC_BRN,sstep(0.62,0.74,fbm(x/70+20,z/70+3))*0.75);
  c=mix3(c,FC_WD,sstep(0.5,0.7,w)*0.55);
  const k=0.86+0.28*f;return [c[0]*k,c[1]*k,c[2]*k];}
const cNeedle=L3(0x4d3b27),cLeaf=L3(0x5e4a2e),cMoss=L3(0x4a5a2a),cGrassA=L3(0x5f7d34),cGrassB=L3(0x84903f),cDry=L3(0xa39a5c),cGravel=L3(0x837c6d),cDirt=L3(0x5c4730),cLitter=L3(0x4b3a22),cSoil=L3(0x6a4f33),cStoneG=L3(0x77726a),cField=L3(0x6d8a3e),cUrban=L3(0x8f9180),cWater=L3(0x2f4a48);
function lightF(x,z){return sstep(0.5,0.66,fbm(x/13+3,z/13+8));}   // Lichtflecken im Wald: wo es hell ist, waechst mehr (Farn, Gras, Brombeere), im Schatten liegen nur Laub und Nadeln
function forestD(x,z){
  if(RT&&RT.isl)return 0;   // Island: kein Wald
  {
    let f=sstep(0.05,0.2,routePresence(x,z))*(sstep(0.26,0.42,fbm(x/90+3,z/90+9))*0.7+0.3);
    if(LU)f=lerp(f,Math.min(1,lu(LU.FD,x,z)*(0.92+0.2*sstep(0.25,0.55,fbm(x/30+2,z/30+6)))),lu(LU.K,x,z));
    if(RT&&RT.mad){const el=NHN0+baseH(x,z),lau=sstep(150,450,el)*(1-sstep(780,950,el))*(0.5+0.45*fbm(x/60+1,z/60+5)),hea=sstep(850,1000,el)*(1-sstep(1550,1750,el))*0.2*sstep(0.5,0.68,fbm(x/40+7,z/40+3));if(RT.dem==='lombo'&&el<1010)return Math.max(f*0.85,(1-sstep(930,1010,el))*(0.55+0.4*fbm(x/45+3,z/45+9)));return 0.08*Math.max(f*(1-0.88*sstep(850,1050,el)),lau,hea);}   // Lombo da Velha: unten (Prazeres) Eukalyptus-Waldstrecke mit Wurzeln, oben offenes Weideland   // Madeira: Lorbeerwald am Hang (ca. 350-1500 m), darueber Baumheide-Inseln, nicht nach Hoehe ausgeduennt
    if(RT&&RT.sco)return f;   // Tweed Valley: Forst reicht bis in die Hoehe
    if(STW)return f*(1-sstep(2200,2450,NHN0+baseH(x,z)));   // Steinwueste: ueber der Baumgrenze kein Waldboden mehr
    return f*(1-0.6*sstep(40,66,baseH(x,z)));      // hoch gelegene Stellen offener
  }
}
function woodF(i){   // Wurzeln, Aeste und Wurzelnetz gibt es nur im Wald (am Waldweg), mit der Hoehe immer weniger und oberhalb der Baumgrenze gar nicht
  let f=0.08+0.92*sstep(0.2,0.55,forestD(PX[i],PZ[i]));
  if(RT&&RT.alp)f*=1-sstep(1450,1950,NHN0+PY[i]);
  return f;
}
(function buildTerrain(){
  const V4=(FG.nx-1)*FG.G/4*((FG.nz-1)*FG.G/4),G=IOSX?4*Math.max(1,Math.ceil(Math.sqrt(V4/2.7e6))):4,X0=FG.ox,Z0=FG.oz;   // iPhone: grosse Gelaendeflaechen (Davos, Madeira, Wales: 8-19 Mio. Netzpunkte bei 4 m) gröber vernetzen, sonst sprengt der Speicher; Sölden (2,6 Mio.) bleibt bei 4 m
  const nx=Math.floor((FG.nx-1)*FG.G/G),nz=Math.floor((FG.nz-1)*FG.G/G),VX=nx+1,VZ=nz+1;
  const dopM=new Float32Array(VX*VZ).fill(1),pos=new Float32Array(VX*VZ*3),col=new Float32Array(VX*VZ*3),col2=new Float32Array(VX*VZ*3),uv=new Float32Array(VX*VZ*2);
  const put=(x,z,P,C,C2,U,M,vi)=>{
      const h=gnd(x,z);
      const found=nI>=0&&nD<OUTR[nI]+4,d=nD,i=nI;
      P[vi*3]=x;P[vi*3+1]=h;P[vi*3+2]=z;
      U[vi*2]=x/7;U[vi*2+1]=z/7;
      if(found&&d<HW[i]+3)M[vi]=d<HW[i]+1.2?0.15:0.42;   // Wegnaehe: Luftbild nur schwach (Wegfarbe/Randbewuchs)
      let c=mix3(cGrassA,cGrassB,fbm(x/22+1,z/22+4));
      {
        c=mix3(c,cDry,0.3*fbm(x/40+8,z/40)+0.35*sstep(38,64,h));
        {const q1=fbm(x/9+31,z/9+17),q2=fbm(x/13+5,z/13+9),q3=fbm(x/21+2,z/21+40),q4=fbm(x/8+50,z/8+3);   // Boden neben dem Weg: grosse Flecken aus Erde, Laub, trockenem Gras und Moos statt einheitlichem Gruen
          c=mix3(c,cSoil,sstep(0.5,0.68,q1)*0.85);c=mix3(c,cLeaf,sstep(0.5,0.66,q2)*0.7);c=mix3(c,cDry,sstep(0.48,0.64,q3)*0.8);c=mix3(c,cMoss,sstep(0.52,0.7,q4)*0.6);
          const br=0.74+0.5*fbm(x/7+70,z/7+11);c=[c[0]*br,c[1]*br,c[2]*br];if(M[vi]>0.5)M[vi]*=0.6;}
        {const fd=forestD(x,z);   // Waldboden: Laub bzw. Nadelstreu, dazwischen etwas Moos, nur selten Gras
          const n1=fbm(x/3.2+4,z/3.2),n2=fbm(x/11+9,z/11+2),conif=(RT&&['wuppertal','hagen','iserlohn','hemer','hagen2','iserlohn2','dyfi','davos2','tibet','goldsee','hacklberg'].indexOf(RT.dem)>=0)?0.85:0.35;
          let lit=mix3(cLeaf,cNeedle,clamp(conif+(n2-0.5)*0.8,0,1));lit=mix3(lit,cMoss,sstep(0.6,0.75,n1)*0.55);const kk=0.8+0.4*fbm(x/0.9,z/0.9);lit=[lit[0]*kk,lit[1]*kk,lit[2]*kk];
          const lt=lightF(x,z),n3=fbm(x/1.6+2,z/1.6+7);   // Schatten: dunkle, dicke Streu (Laub/Nadeln in Schichten, dazwischen nackte Erde); Licht: Moos und Gras
          lit=mix3(lit,cSoil,sstep(0.55,0.75,n3)*0.5*(1-lt));
          if(RT&&RT.mad){lit=mix3(lit,L3(0x2c2a1f),0.45);lit=mix3(lit,L3(0x3f6b2a),sstep(0.45,0.7,n1)*0.6);}   // Lorbeerwald: dunkler Boden, leuchtend gruenes Moos und Farn
          const dk=0.6+0.4*lt;lit=[lit[0]*dk,lit[1]*dk,lit[2]*dk];
          lit=mix3(lit,mix3(cMoss,cGrassA,fbm(x/5+1,z/5+3)),lt*0.3);
          c=mix3(c,lit,Math.min(1,fd*1.05));M[vi]=Math.min(M[vi],1-0.7*fd);}
        if(DVL){const el=NHN0+h,q=fbm(x/12+4,z/12+9),q2=fbm(x/5+8,z/5+1);   // Davos: oberhalb der Baumgrenze Geroell und Fels zwischen den Alpwiesen
          const k=sstep(1750,2250,el);c=mix3(c,L3(0x8a8378),sstep(0.38,0.56,q)*0.9*k);c=mix3(c,L3(0x6f695f),sstep(0.48,0.66,q2)*0.7*k);c=mix3(c,L3(0x9a9184),0.4*k);
          if(STW){const kd=sstep(2350,2700,el),q3=fbm(x/3+5,z/3+7);c=mix3(c,L3(0x77746f),0.88*kd);c=mix3(c,L3(0x55524e),sstep(0.45,0.65,q2)*0.55*kd);c=mix3(c,L3(0x9a9790),sstep(0.55,0.75,q3)*0.4*kd);}}   // Steinwueste: oben fast durchgehend grauer Schutt
        if(RT&&RT.sco){const el=NHN0+h,q=fbm(x/19+6,z/19+2);   // Tweed Valley: oben Heide (braun-violett) und Adlerfarn, unten saftige Weide
          c=mix3(c,L3(0x5b4a46),sstep(430,560,el)*0.7);c=mix3(c,L3(0x7a6a3c),sstep(0.55,0.75,q)*0.45*sstep(300,500,el));c=mix3(c,L3(0x4a7a2c),0.4*(1-sstep(200,330,el)));}
        if(RT&&RT.mad){const el=NHN0+h,q=fbm(x/17+3,z/17+8),q5=fbm(x/6+12,z/6+4);   // Madeira: dunkle Vulkanerde, satte Feuchtvegetation, oben Heide und Farn
          c=mix3(c,L3(0x2f5a24),0.55*(1-sstep(1450,1750,el)));c=mix3(c,L3(0x4a3326),sstep(0.5,0.7,q)*0.6);c=mix3(c,L3(0x6b6a3a),sstep(1400,1800,el)*0.65);c=mix3(c,L3(0x2c4a1f),sstep(0.55,0.75,q5)*0.4*(1-sstep(1500,1800,el)));{const kS=sstep(1350,1550,el),qs=fbm(x/11+2,z/11+6);c=mix3(c,L3(0x8d8578),sstep(0.45,0.62,qs)*0.7*kS);c=mix3(c,L3(0x6a6459),sstep(0.58,0.74,fbm(x/4+9,z/4+3))*0.5*kS);}}
        const cF=fieldCol(x,z);
        c=mix3(c,cF,(1-sstep(0.04,0.22,routePresence(x,z)))*(1-(LU?lu(LU.K,x,z):0)));
        if(LU){c=mix3(c,cF,lu(LU.OP,x,z)*0.75);c=mix3(c,cUrban,lu(LU.UR,x,z)*0.85);c=mix3(c,cWater,Math.min(1,lu(LU.WA,x,z)*1.5)*0.7);}
        if(STW){const el=NHN0+h,kd=sstep(2350,2700,el),q2=fbm(x/5+8,z/5+1);c=mix3(c,L3(0x77746f),0.92*kd);c=mix3(c,L3(0x55524e),sstep(0.45,0.65,q2)*0.5*kd);}   // Steinwueste nach Feldern/Landnutzung noch einmal: oben grauer Schutt statt Wiese oder Erde
        if(RT&&RT.isl){const sl=Math.hypot(gnd(x+2,z)-gnd(x-2,z),gnd(x,z+2)-gnd(x,z-2))/4;c=islColor(x,z,NHN0+h,sl);M[vi]=1;}   // Island-Landschaft (siehe islColor)
      }
      const cTr=STW?mix3(cDirt,L3(0x908c84),sstep(2350,2700,NHN0+h)):cDirt;   // Tibet/Goldsee: Weg oben heller grauer Feinschotter
      if(found){
        if(SURF[i]===2)c=mix3(c,cTr,(1-sstep(HW[i]*0.9,HW[i]+0.9,d))*0.9);   // Trail: schmale Spur (rund 1,5 m)
        else if(SURF[i]===1)c=mix3(c,cTr,(1-sstep(HW[i],HW[i]+2.2,d))*0.8);
        else c=mix3(c,cGravel,(1-sstep(HW[i]+0.4,HW[i]+2.8,d))*0.9);
      }
      if(found&&GR[i]<-12){c=mix3(c,cTr,(1-sstep(SURF[i]===2?HW[i]*0.9:HW[i]+0.5,SURF[i]===2?HW[i]+0.9:HW[i]+3.4,d))*0.9);M[vi]=Math.min(M[vi],0.12);}   // steile Abfahrt: Weg/Boeschung immer als Erde, nie als gruene Flaeche
      if(found&&STEEP[i]>0.02){   // steile Abfahrt: Laubstreu, nackte Erde, Steinflecken statt einheitlich dunkel
        const wR=STEEP[i]*(1-sstep(HW[i]*(SURF[i]===2?0.8:0.9),HW[i]+(SURF[i]===2?1.0:3.4),d));
        const n1=fbm(x/0.8+5,z/0.8),n2=fbm(x/2.4,z/2.4+7),n3=fbm(x/0.35,z/0.35);
        let b=mix3(cLitter,cSoil,sstep(0.35,0.62,n2));
        b=mix3(b,cStoneG,sstep(0.52,0.68,n1)*0.85);
        const k=0.78+0.5*n3;b=[b[0]*k,b[1]*k,b[2]*k];
        c=mix3(c,b,Math.min(1,wR*(0.8+0.3*n2)));
      }
      if(STW){const kd=sstep(2350,2700,NHN0+h);if(kd>0){const gq=fbm(x/1.7+9,z/1.7+2);c=mix3(c,mix3(L3(0x6a6762),L3(0x86837d),sstep(0.4,0.65,gq)),0.9*kd);}}   // Steinwueste: auch Wegraender und Boeschungen grau statt Erde
      C2[vi*3]=Math.min(1.6,c[0]/0.50);C2[vi*3+1]=Math.min(1.6,c[1]/0.42);C2[vi*3+2]=Math.min(1.6,c[2]/0.20);
      C[vi*3]=c[0];C[vi*3+1]=c[1];C[vi*3+2]=c[2];
  };
  for(let iz=0;iz<VZ;iz++)for(let ix=0;ix<VX;ix++)put(X0+ix*G,Z0+iz*G,pos,col,col2,uv,dopM,iz*VX+ix);
  const idx=new Uint32Array(nx*nz*6);let k=0;
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const a=iz*VX+ix,b=a+1,c2=a+VX,d2=c2+1;
    idx[k++]=a;idx[k++]=c2;idx[k++]=b;idx[k++]=b;idx[k++]=c2;idx[k++]=d2;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.setIndex(new THREE.BufferAttribute(idx,1));
  g.computeVertexNormals();
  const slopeDirt=(g,pos,col,col2,dopM,cnt)=>{   // steile Hänge: Erde/Geröll statt Rasen (Böschungen wirken gewachsen statt tapeziert)
    const nr=g.attributes.normal.array;
    for(let v=0;v<cnt;v++){
      const ny=nr[v*3+1],t=sstep(0.93,0.8,ny)*0.7*(0.6+0.8*fbm(pos[v*3]/3,pos[v*3+2]/3));
      dopM[v]=Math.min(dopM[v],1-Math.min(1,t*2));
      if(t<=0.01)continue;
      const e=mix3([col[v*3],col[v*3+1],col[v*3+2]],STW?mix3(cDirt,L3(0x726f6a),sstep(2350,2700,NHN0+pos[v*3+1])):cDirt,Math.min(1,t));
      col[v*3]=e[0];col[v*3+1]=e[1];col[v*3+2]=e[2];
      col2[v*3]=Math.min(1.6,e[0]/0.50);col2[v*3+1]=Math.min(1.6,e[1]/0.42);col2[v*3+2]=Math.min(1.6,e[2]/0.20);
    }
    g.attributes.color.needsUpdate=true;
  };
  slopeDirt(g,pos,col,col2,dopM,VX*VZ);
  const tm=new THREE.MeshStandardMaterial({map:texGround,vertexColors:true,roughness:1,metalness:0});seaPatch(tm,'gnd',false);
  // In Kacheln zerlegt (je 40x40 Zellen = 160 m), damit nur sichtbare Gelaendestuecke gezeichnet werden (Frustum-Culling)
  const CH=40,chunks=[],col2A=new THREE.BufferAttribute(col2,3),FINES=[];
  const dopApply=(pos,col,col2,M,cnt)=>{   // Luftbild: Farbton vom Foto, Helligkeit/Struktur bleiben vom Spiel
    for(let v=0;v<cnt;v++){
      if(M[v]<=0.02)continue;
      const s=dopAt(pos[v*3],pos[v*3+2],M[v]<0.9?1:2);if(!s)continue;
      const lt=0.3*col[v*3]+0.59*col[v*3+1]+0.11*col[v*3+2],ld=0.3*s[0]+0.59*s[1]+0.11*s[2]+1e-3,k=Math.max(0.6,Math.min(1.6,lt/ld));
      const wD=sstep(0.05,0.17,ld),e=mix3([col[v*3],col[v*3+1],col[v*3+2]],[s[0]*k,s[1]*k,s[2]*k],0.55*M[v]*wD);   // tiefschwarze Schlagschatten im Luftbild (Wald, Haeuser) nicht uebernehmen: sonst dunkle Flecken im Gelaende
      col[v*3]=e[0];col[v*3+1]=e[1];col[v*3+2]=e[2];
      col2[v*3]=Math.min(1.6,e[0]/0.50);col2[v*3+1]=Math.min(1.6,e[1]/0.42);col2[v*3+2]=Math.min(1.6,e[2]/0.20);
    }
  };
  DOPHOOK.push(()=>{
    dopApply(pos,col,col2,dopM,VX*VZ);g.attributes.color.needsUpdate=true;col2A.needsUpdate=true;
    FINES.forEach(f=>{dopApply(f.P,f.C,f.C2,f.M,f.cnt);f.ca.needsUpdate=true;f.c2a.needsUpdate=true;});
  });
  // Feines Netz (2 m statt 4 m) in Streckennaehe (nur Bergkamen): Wegraender, Boeschungen, Rinnen werden schaerfer
  const GF=2,SUB=10,FINE=!CUS&&useDem,fineMemo=new Map();
  const isFine=(sx,sz)=>{      // Teilkachel (10x10 Zellen = 40 m) liegt nahe der Strecke?
    const key=sx+','+sz;if(fineMemo.has(key))return fineMemo.get(key);
    let f=false;
    if(FINE&&sx>=0&&sz>=0&&sx*SUB<nx&&sz*SUB<nz){
      for(let a=0;a<=2&&!f;a++)for(let b=0;b<=2&&!f;b++){const x=X0+(sx*SUB+a*SUB/2)*G,z=Z0+(sz*SUB+b*SUB/2)*G;if(nearest(allHash,x,z)&&nD<30)f=true;}
    }
    fineMemo.set(key,f);return f;
  };
  const addChunk=(cg,c2a)=>{chunks.push({g:cg,c2:c2a});const m=new THREE.Mesh(cg,tm);m.receiveShadow=true;scene.add(m);TERR.push(m);};
  const coarseChunk=(cx,cz,ex,ez)=>{
    const ia=new Uint32Array((ex-cx)*(ez-cz)*6);let kk=0,y0=1e9,y1=-1e9;
    for(let iz=cz;iz<ez;iz++)for(let ix=cx;ix<ex;ix++){const a=iz*VX+ix,b=a+1,c2=a+VX,d2=c2+1;ia[kk++]=a;ia[kk++]=c2;ia[kk++]=b;ia[kk++]=b;ia[kk++]=c2;ia[kk++]=d2;}
    for(let iz=cz;iz<=ez;iz+=4)for(let ix=cx;ix<=ex;ix+=4){const y=pos[(iz*VX+ix)*3+1];if(y<y0)y0=y;if(y>y1)y1=y;}
    const cg=new THREE.BufferGeometry();cg.setAttribute('position',g.attributes.position);cg.setAttribute('normal',g.attributes.normal);cg.setAttribute('color',g.attributes.color);cg.setAttribute('uv',g.attributes.uv);
    cg.setIndex(new THREE.BufferAttribute(ia,1));
    const mx=X0+(cx+ex)/2*G,mz=Z0+(cz+ez)/2*G,my=(y0+y1)/2,rad=Math.hypot((ex-cx)*G/2,(ez-cz)*G/2,(y1-y0)/2+4);
    cg.boundingSphere=new THREE.Sphere(new THREE.Vector3(mx,my,mz),rad);cg.boundingBox=new THREE.Box3(new THREE.Vector3(X0+cx*G,y0-2,Z0+cz*G),new THREE.Vector3(X0+ex*G,y1+2,Z0+ez*G));
    addChunk(cg,col2A);
  };
  const fineChunk=(sx,sz,cx,cz,ex,ez)=>{
    const n=(ex-cx)*G/GF,m=(ez-cz)*G/GF,V=(n+1)*(m+1),P=new Float32Array(V*3),C=new Float32Array(V*3),C2=new Float32Array(V*3),U=new Float32Array(V*2),M=new Float32Array(V).fill(1);
    const wx=X0+cx*G,wz=Z0+cz*G;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)put(wx+i*GF,wz+j*GF,P,C,C2,U,M,j*(n+1)+i);
    // Rand zu groeberen Nachbarn: Mittelpunkte auf die gerade Linie zwischen den Grobpunkten legen (keine Risse)
    const sm=(vi,va,vb)=>{P[vi*3+1]=(P[va*3+1]+P[vb*3+1])/2;};
    if(!isFine(sx-1,sz))for(let j=1;j<m;j+=2)sm(j*(n+1),(j-1)*(n+1),(j+1)*(n+1));
    if(!isFine(sx+1,sz))for(let j=1;j<m;j+=2)sm(j*(n+1)+n,(j-1)*(n+1)+n,(j+1)*(n+1)+n);
    if(!isFine(sx,sz-1))for(let i=1;i<n;i+=2)sm(i,i-1,i+1);
    if(!isFine(sx,sz+1))for(let i=1;i<n;i+=2)sm(m*(n+1)+i,m*(n+1)+i-1,m*(n+1)+i+1);
    const ia=new Uint32Array(n*m*6);let kk=0,y0=1e9,y1=-1e9;
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c2=a+n+1,d2=c2+1;ia[kk++]=a;ia[kk++]=c2;ia[kk++]=b;ia[kk++]=b;ia[kk++]=c2;ia[kk++]=d2;}
    for(let v=0;v<V;v++){const y=P[v*3+1];if(y<y0)y0=y;if(y>y1)y1=y;}
    const fg=new THREE.BufferGeometry(),ca=new THREE.BufferAttribute(C,3),c2a=new THREE.BufferAttribute(C2,3);
    fg.setAttribute('position',new THREE.BufferAttribute(P,3));fg.setAttribute('color',ca);fg.setAttribute('uv',new THREE.BufferAttribute(U,2));fg.setIndex(new THREE.BufferAttribute(ia,1));
    fg.computeVertexNormals();slopeDirt(fg,P,C,C2,M,V);
    fg.boundingSphere=new THREE.Sphere(new THREE.Vector3(wx+n*GF/2,(y0+y1)/2,wz+m*GF/2),Math.hypot(n*GF/2,m*GF/2,(y1-y0)/2+2));
    fg.boundingBox=new THREE.Box3(new THREE.Vector3(wx,y0-1,wz),new THREE.Vector3(wx+n*GF,y1+1,wz+m*GF));
    FINES.push({P:P,C:C,C2:C2,M:M,cnt:V,ca:ca,c2a:c2a,g:fg});
    addChunk(fg,c2a);
  };
  for(let cz=0;cz<nz;cz+=CH)for(let cx=0;cx<nx;cx+=CH){
    const ex=Math.min(nx,cx+CH),ez=Math.min(nz,cz+CH);
    let any=false;
    if(FINE)for(let sz=cz/SUB;sz<ez/SUB&&!any;sz++)for(let sx=cx/SUB;sx<ex/SUB;sx++)if(isFine(sx,sz)){any=true;break;}
    if(!any){coarseChunk(cx,cz,ex,ez);continue;}
    for(let sz=cz/SUB;sz<Math.ceil(ez/SUB);sz++)for(let sx=cx/SUB;sx<Math.ceil(ex/SUB);sx++){
      const x0=sx*SUB,z0=sz*SUB,x1=Math.min(ex,x0+SUB),z1=Math.min(ez,z0+SUB);
      if(isFine(sx,sz))fineChunk(sx,sz,x0,z0,x1,z1);else coarseChunk(x0,z0,x1,z1);
    }
  }
  window.__fineChunks=FINES.length;
  window.__terrainChunks=chunks.length;
  if(RT&&RT.isl){   // Island: neutrale, helle Kiesstruktur (Foto wuerde alles braun faerben, Asphalt-Foto wirkte wie Teer)
    const T=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#d2ccc2';g.fillRect(0,0,w,h);
      for(let i=0;i<220;i++){const x=rnd()*w,y=rnd()*h,r=12+rnd()*36,gr=g.createRadialGradient(x,y,0,x,y,r),a=0.06+rnd()*0.1,d=rnd()<0.5;gr.addColorStop(0,d?'rgba(60,54,48,'+a+')':'rgba(255,250,240,'+a+')');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}
      speckle(g,w,h,9000,['#aaa396','#e4ded2','#948d80','#c4bdb0'],1,3);speckle(g,w,h,350,['#6e675c','#f2ece0'],2,4);},true);
    T.repeat.set(2.4,2.4);tm.map=T;tm.roughness=1;tm.needsUpdate=true;chunks.forEach(c=>c.g.setAttribute('color',c.c2));}
  else applyPhoto(tm,'forrest_ground_01',1.75,1.75,{arm:true,normalScale:1.2,onDiffuse:()=>{chunks.forEach(c=>c.g.setAttribute('color',c.c2));}});
})();
// Alpen: grobes Fern-Gelaende (Bergpanorama), nach Hoehe und Neigung gefaerbt: Wald, Alm, Fels, Schnee
if(FERN_RAW&&(RT.alp||RT.mad||RT.sco)){(function(){
  const g=FERN_RAW,bin=atob(g.dm),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const H=new Int16Array(u.buffer),nx=g.nx,nz=g.nz,C=g.cell,NH=g.nhn0;
  const mx0=FG.ox-20,mx1=FG.ox+(FG.nx-1)*FG.G+20,mz0=FG.oz-20,mz1=FG.oz+(FG.nz-1)*FG.G+20;   // Bereich des feinen Netzes: dort kein Fernnetz
  const hy=(i,j)=>H[Math.max(0,Math.min(nz-1,j))*nx+Math.max(0,Math.min(nx-1,i))]/10;   // Meter ueber nhn0 (= Spiel-y)
  const pos=new Float32Array(nx*nz*3),col=new Float32Array(nx*nz*3);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i,x=g.x0+i*C,z=g.z0+j*C,y=hy(i,j),el=y+NH;
    pos[k*3]=x;{const di=Math.min(x-(mx0+20),(mx1-20)-x,z-(mz0+20),(mz1-20)-z);pos[k*3+1]=y-(7+23*Math.max(0,Math.min(1,di/60)));}pos[k*3+2]=z;
    const sl=Math.hypot(hy(i+1,j)-hy(i-1,j),hy(i,j+1)-hy(i,j-1))/(2*C);   // Neigung (Steigung)
    const n=(Math.sin(x*0.011+z*0.007)+Math.sin(x*0.023-z*0.019)*0.6)*0.5;
    let r,gc,b;
    if(RT.isl){const cc=islColor(x,z,el,sl);r=cc[0];gc=cc[1];b=cc[2];}   // Island: gleiche Farbwelt wie nah
    else if(RT.sco){   // Schottland (Tweed Valley): Talboden mit Wiesen, dunkle Nadelforste (Fichte/Kiefer/Douglasie), oben Heide- und Grasmoor
      if(sl>0.8){r=0.30+n*0.03;gc=0.27+n*0.02;b=0.22;}
      else if(el<230){r=0.22+n*0.03;gc=0.33+n*0.03;b=0.13;}
      else if(el<520){r=0.07+n*0.02;gc=0.15+n*0.03;b=0.08;}
      else{r=0.34+n*0.04;gc=0.28+n*0.03;b=0.2;}
    }
    else if(RT.mad){   // Madeira: Meer, Kueste mit Terrassen, Lorbeer-/Eukalyptuswald, Baumheide und Wiesen oben, steile Flanken aus dunklem Vulkangestein
      if(el<=1.5){r=0.05;gc=0.16;b=0.24;}
      else if(sl>0.85){r=0.27+n*0.03;gc=0.22+n*0.02;b=0.19;}
      else if(el<120){r=0.34+n*0.03;gc=0.36+n*0.03;b=0.22;}
      else if(el<1500){r=0.10+n*0.02;gc=0.21+n*0.03;b=0.09;}
      else if(el<1750){r=0.26+n*0.03;gc=0.28+n*0.03;b=0.14;}
      else{r=0.33+n*0.03;gc=0.31+n*0.03;b=0.2;}
    }
    else if(el<2050&&sl<0.75){r=0.12+n*0.02;gc=0.2+n*0.03;b=0.1;}                           // Bergwald (Zirben/Fichten)
    else if(el<2450){const t=Math.min(1,sl/0.8);r=0.30+t*0.06+n*0.03;gc=0.34-t*0.02+n*0.03;b=0.17+t*0.15;}   // Almwiese -> Geroell
    else {const t=Math.min(1,sl/0.9);r=0.36+t*0.01+n*0.03;gc=0.37+n*0.03;b=0.39+n*0.02;}     // Fels: neutral bis kuehl grau (vorher rotstichig)
    const sn=Math.max(0,Math.min(1,(el-2750+n*120)/260))*Math.max(0,1-sl/1.1)*(RT.alp?0:1);   // Schnee ausserhalb der Alpen (in den Alpen: Gletscher im Shader unten)
    r+=(0.93-r)*sn;gc+=(0.95-gc)*sn;b+=(0.98-b)*sn;
    col[k*3]=r;col[k*3+1]=gc;col[k*3+2]=b;
  }
  const idx=[];
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const cx=g.x0+(i+0.5)*C,cz=g.z0+(j+0.5)*C;
    const a=j*nx+i,b2=a+1,c=a+nx,d=c+1;idx.push(a,c,b2,b2,c,d);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  const fm=new THREE.MeshLambertMaterial({vertexColors:true});
  fm.onBeforeCompile=sh=>{if(RT.alp){   // Gletscher: unregelmaessige Schneegrenze, Felsrippen in steilen Flanken, blaues Eis mit Querspalten, Firn darueber
      sh.uniforms.uNH={value:NH};
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGP,vGN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGP=position;vGN=normal;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uNH;varying vec3 vGP,vGN;
float gH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float gV(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+1.),f.x),f.y);}
float gF(vec2 p){return .5*gV(p)+.3*gV(p*2.13+7.)+.2*gV(p*4.7+19.);}`).replace('#include <color_fragment>',`#include <color_fragment>
{vec3 n=normalize(vGN);vec2 P=vGP.xz;float el=vGP.y+uNH,sl=length(n.xz)/max(n.y,.15);
 float big=gF(P/420.),mid=gF(P/110.),fine=gF(P/26.);
 float line=el+(big-.5)*330.+(mid-.5)*150.;                       // ausgefranste Schneegrenze
 float snow=smoothstep(2740.,2900.,line);
 float rib=gF(P/75.+vec2(big,mid)*2.);                             // Felsrippen und Rinnen
 float rock=smoothstep(.0,.16,(sl-.78)*.55+(rib-.56)+(fine-.5)*.3)*smoothstep(.34,.62,sl);
 snow*=1.-rock*.92;
 vec3 rockC=vec3(.17,.155,.15)*(.7+.65*fine)*(.85+.3*gV(vec2(P.x/300.,vGP.y/17.)));   // Schichtung im Fels
 diffuseColor.rgb=mix(diffuseColor.rgb,rockC,smoothstep(2650.,2850.,line));
 float ice=snow*(1.-smoothstep(.55,.95,sl))*(1.-smoothstep(3300.,3550.,el+(mid-.5)*260.));    // Gletscherzunge: flach und nicht zu hoch
 ice*=smoothstep(.30,.50,gF(P/620.+31.));
 vec3 firn=mix(vec3(.60,.69,.84),vec3(.90,.92,.95),smoothstep(.25,.72,big*.6+mid*.4));
 vec3 iceC=mix(vec3(.20,.43,.64),vec3(.55,.73,.87),smoothstep(.3,.7,mid*.5+fine*.5));
 float band=abs(fract((vGP.y+(mid-.5)*85.+(fine-.5)*40.)/31.)-.5);
 float crev=(1.-smoothstep(.05,.13,band))*smoothstep(.52,.68,gF(P/120.+5.))*smoothstep(.12,.3,sl);   // Querspalten
 iceC=mix(iceC,vec3(.06,.17,.29),crev);
 float mor=(1.-smoothstep(.02,.055,abs(gF(P/380.+11.)-.5)))*(1.-smoothstep(2850.,3100.,el));   // Moraenenstreifen
 iceC=mix(iceC,vec3(.16,.14,.12),mor*.75);
 vec3 top=mix(firn,iceC,ice);
 top=mix(top,vec3(.08,.2,.32),crev*snow*(1.-ice)*.35);
 diffuseColor.rgb=mix(diffuseColor.rgb,top*(.94+.1*fine),snow);
}`);
    }
    sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>','{float Lf=dot(gl_FragColor.rgb,vec3(.299,.587,.114));gl_FragColor.rgb=mix(vec3(Lf),gl_FragColor.rgb,0.2)*vec3(0.94,0.99,1.1);}   // Fernberge: tiefe Sonne faerbt sie nicht mehr satt orange (Dunst entsaettigt)\n#include <tonemapping_fragment>');};
  const m=new THREE.Mesh(geo,fm);m.frustumCulled=false;scene.add(m);
})();}
// Umland: Felder, Kanal
(function(){
  texFields.repeat.set(5,5);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(10000,10000),new THREE.MeshLambertMaterial({map:texFields}));
  f.rotation.x=-Math.PI/2;f.position.y=-1.5;scene.add(f);
  {   // Umland-Ebene nie ueber dem Gelaende: sonst schwebt sie als 'gruener See' ueber tiefen Streckenteilen (Halden, Taeler) und man faehrt darunter her
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,mn=1e9;for(let i=0;i<N;i++){x0=Math.min(x0,PX[i]);x1=Math.max(x1,PX[i]);z0=Math.min(z0,PZ[i]);z1=Math.max(z1,PZ[i]);}
    for(let x=x0-1500;x<=x1+1500;x+=40)for(let z=z0-1500;z<=z1+1500;z+=40){const h=gnd(x,z);if(h<mn)mn=h;}
    f.position.y=Math.min(-1.5,mn-1.0);
    if(RT&&RT.mad){f.geometry=new THREE.PlaneGeometry(60000,60000);f.material=new THREE.MeshLambertMaterial({color:0x0a2233,emissive:0x06161f});f.position.y=-NHN0-0.4;}   // Madeira: Atlantik auf Meereshoehe statt Feldflaeche
  }
})();

// ================= Wege =================
function ribbon(i0,i1,wScale,mat,vLen,lift){
  const cnt=i1-i0+1,C5=5,pos=new Float32Array(cnt*C5*3),uv=new Float32Array(cnt*C5*2),cl=new Float32Array(cnt*C5*4),art=new Float32Array(cnt*C5),idx=[];
  for(let k=0;k<cnt;k++){
    const i=i0+k,h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),w=HW[i]*wScale;
    const sh=1-0.55*STEEP[i];
    const sd=i*SEG,irr=mat!==asphaltMat,na=mat===trailMat?0.55:1,nl=irr?1+na*(0.26*Math.sin(sd*0.31+1.7)+0.17*Math.sin(sd*0.83+4.2)+0.1*Math.sin(sd*1.9+0.6)):1,nr=irr?1+na*(0.26*Math.sin(sd*0.27+5.1)+0.17*Math.sin(sd*0.91+2.4)+0.1*Math.sin(sd*2.1+3.3)):1,wob=irr?0.16*w*Math.sin(sd*0.19+2.2)+0.08*w*Math.sin(sd*0.57+0.4):0;   // Wege ausser Asphalt: Raender links/rechts unabhaengig unregelmaessig, Mitte leicht maeandernd
    for(let c=0;c<C5;c++){   // quer in 5 Punkten, jeder liegt auf dem Gelaende (die Mitte sank sonst unter den Boden und schaute als eckiger Fleck durch)
      const t=(c/(C5-1))*2-1,o=k*C5+c,tw=w*(t<0?nl:nr),x=PX[i]+rx*(tw*t+wob),z=PZ[i]+rz*(tw*t+wob);
      pos[o*3]=x;pos[o*3+2]=z;pos[o*3+1]=PY[i]+lift;
      if(useDem){const gg=gnd(x,z)+lift+0.08;pos[o*3+1]=Math.min(PY[i]+lift+0.6,Math.max(PY[i]+lift-0.6,gg));}
      uv[o*2]=(t+1)/2;uv[o*2+1]=i*SEG/vLen;
      {let al=1;if(i0>0&&k<4)al=Math.min(al,(k+0.5)/4);if(i1<N&&cnt-1-k<4)al=Math.min(al,(cnt-1-k+0.5)/4);al=al*al*(3-2*al);   // Uebergang zwischen Untergruenden: Enden blenden ueber die Ueberlappung weich ein/aus
        if(mat===asphaltMat){cl[o*4]=cl[o*4+1]=cl[o*4+2]=1;}else{cl[o*4]=sh;cl[o*4+1]=sh*0.93;cl[o*4+2]=sh*0.86;}cl[o*4+3]=al;}
      art[o]=(mat===trailMat&&!RT.isl)?woodF(i)*Math.max(0,Math.min(1,0.3+0.9*STEEP[i]+0.45*Math.sin(sd*0.043+1.3)*Math.sin(sd*0.0171+0.4)))*Math.min(1,Math.min(c,C5-1-c)*0.9+0.15):0;   // Wurzelnetz im Wegbelag: steile Abschnitte dicht, flache lockerer, am Wegrand ausgeblendet
    }
    if(k<cnt-1)for(let c=0;c<C5-1;c++){const a=k*C5+c,b=a+1,d=a+C5,e=d+1;idx.push(a,b,d,b,e,d);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(cl,4));if(mat===trailMat)g.setAttribute('aRt',new THREE.BufferAttribute(art,1));
  g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;
}
const asphaltMat=new THREE.MeshStandardMaterial({map:texAsphalt,vertexColors:true,transparent:true,depthWrite:false,roughness:0.85,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});seaPatch(asphaltMat,'asp',false);
if(SURF.includes(0))applyPhoto(asphaltMat,'asphalt_02',1,2,{arm:true,color:new THREE.Color(1.1,1.1,1.1)});   // Asphalt-Fotos nur laden, wenn die Strecke Asphalt hat
const trailMat=new THREE.MeshStandardMaterial({vertexColors:true,map:texDirt,roughness:1,side:THREE.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});if(RT&&RT.sco)trailMat.color=new THREE.Color(0xa7adb3);   // Wales: Schieferwege (blaugrauer Schiefersplitt)
if(RT&&RT.mad)trailMat.color=new THREE.Color(0xd9a58a);   // Madeira: Trails aus terrakottafarbenem Lehm und dunkler Vulkanerde
seaPatch(trailMat,'trl',false);wetReg(trailMat);
if(RT&&RT.isl){   // Island: kein Foto, sondern ungleichmaessiger grauer Basaltkies; Spur wirkt wie ein ausgetretener Pfad, nicht wie eine Strasse
  const T=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#4f4a44';g.fillRect(0,0,w,h);speckle(g,w,h,5200,['#3a3631','#5d574f','#6b645a','#2f2c28','#7a7266','#4a443d','#5a4a3c'],1,4);speckle(g,w,h,260,['#8a8174','#262320','#6c5a48'],3,7);},true);
  T.repeat.set(1,2.4);trailMat.map=T;trailMat.color.setRGB(1.1,1.08,1.05);trailMat.roughness=1;
  trailMat.alphaMap=canvasTex(64,4,(g,w,h)=>{const ag=g.createLinearGradient(0,0,w,0);ag.addColorStop(0,'#000');ag.addColorStop(0.3,'#bbb');ag.addColorStop(0.5,'#fff');ag.addColorStop(0.7,'#bbb');ag.addColorStop(1,'#000');g.fillStyle=ag;g.fillRect(0,0,w,h);},true);
  trailMat.alphaMap.encoding=THREE.LinearEncoding;trailMat.needsUpdate=true;}
else applyPhoto(trailMat,'forest_ground_04',1,1.6,{arm:true,color:new THREE.Color(1.25,1.2,1.15),onDiffuse:()=>{
  trailMat.alphaMap=canvasTex(64,4,(g,w,h)=>{const ag=g.createLinearGradient(0,0,w,0);ag.addColorStop(0,'#000');ag.addColorStop(0.2,'#fff');ag.addColorStop(0.8,'#fff');ag.addColorStop(1,'#000');g.fillStyle=ag;g.fillRect(0,0,w,h);},true);
  trailMat.alphaMap.encoding=THREE.LinearEncoding;trailMat.needsUpdate=true;}});
if(!RT.isl){   // Wurzelnetz (aus dem Foto-Scan roots_path_1, in Spielfarben) flach in den Wegbelag der Trails gemischt
  const rnT=TL.load(ASSETS+'models/rootnet.webp');rnT.wrapS=rnT.wrapT=THREE.MirroredRepeatWrapping;rnT.anisotropy=8;const rnU={value:rnT};
  const ob=trailMat.onBeforeCompile,ck=trailMat.customProgramCacheKey;
  trailMat.onBeforeCompile=function(sh,rr){if(ob)ob.call(trailMat,sh,rr);sh.uniforms.uRoot=rnU;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aRt;varying float vRt;varying vec3 vRWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRt=aRt;vRWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uRoot;varying float vRt;varying vec3 vRWp;').replace('#include <map_fragment>','#include <map_fragment>\n{vec4 rt=texture2D(uRoot,vRWp.xz/1.9);vec3 rc=pow(rt.rgb,vec3(2.2));diffuseColor.rgb=mix(diffuseColor.rgb,rc*1.7,clamp(rt.a*vRt*1.1,0.0,1.0));}');};
  trailMat.customProgramCacheKey=function(){return (ck?ck.call(trailMat):'')+'rn';};trailMat.needsUpdate=true;
}
{
  const gravelMat=new THREE.MeshStandardMaterial({vertexColors:true,map:texDirt,roughness:1,side:THREE.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});seaPatch(gravelMat,'gvl',false);wetReg(gravelMat);
  if(SURF.includes(1))applyPhoto(gravelMat,'forest_ground_04',1,1.6,{arm:true,color:new THREE.Color(1.65,1.58,1.45),onDiffuse:()=>{
    gravelMat.alphaMap=canvasTex(64,4,(g,w,h)=>{const ag=g.createLinearGradient(0,0,w,0);ag.addColorStop(0,'#000');ag.addColorStop(0.25,'#fff');ag.addColorStop(0.75,'#fff');ag.addColorStop(1,'#000');g.fillStyle=ag;g.fillRect(0,0,w,h);},true);
    gravelMat.alphaMap.encoding=THREE.LinearEncoding;gravelMat.needsUpdate=true;}});
  surfRuns((sf,a,b)=>{ribbon(Math.max(0,a-2),Math.min(N,b+2),sf===0?1:(sf===1?1.5:((RT&&RT.isl)?0.9:1.3)),sf===0?asphaltMat:(sf===1?gravelMat:trailMat),sf===0?8:5,sf===0?0.05:0.07);});
  // Asphalt: schmaler, flacher Bordstein (2 cm hoch, 18 cm breit, feine Steinstruktur, Fugen nur alle 2 m) nur an normalen Strassen: nicht in Kurven, nicht auf Parkplaetzen/Plaetzen (breit oder viele Wegstuecke dicht nebeneinander)
  const kerbTex=canvasTex(64,128,(g,w,h)=>{g.fillStyle='#8d8a84';g.fillRect(0,0,w,h);for(let i=0;i<420;i++){const v=rnd();g.fillStyle='rgba('+(v<0.5?'70,68,64':'215,212,205')+','+(0.10+rnd()*0.16)+')';g.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,1+rnd()*2);}g.fillStyle='rgba(60,58,54,0.45)';g.fillRect(0,h-2,w,2);},true);
  const kerbMat=new THREE.MeshLambertMaterial({map:kerbTex,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  const KP=[[0,0,0],[0.004,0.02,0.02],[0.18,0.02,0.9],[0.185,0,1]];   // [Abstand vom Fahrbahnrand, Hoehe rel. Fahrbahn, u]
  const kOK=new Uint8Array(N+1),kCell=new Map();
  for(let i=0;i<=N;i++){const k=Math.floor(PX[i]/8)+','+Math.floor(PZ[i]/8);let a=kCell.get(k);if(!a)kCell.set(k,a=[]);a.push(i);}
  for(let i=0;i<N;i++){
    let ok=SURF[i]===0&&Math.abs(KV[i])<0.035&&HW[i]<5;
    if(ok){const cx=Math.floor(PX[i]/8),cz=Math.floor(PZ[i]/8);
      for(let dx=-1;dx<=1&&ok;dx++)for(let dz=-1;dz<=1&&ok;dz++){const a=kCell.get((cx+dx)+','+(cz+dz));if(a)for(let q=0;q<a.length;q++){const j=a[q];if(Math.abs(j-i)>30&&Math.hypot(PX[j]-PX[i],PZ[j]-PZ[i])<10){ok=false;break;}}}}
    kOK[i]=ok?1:0;}
  for(let i=1;i<N-1;i++)if(kOK[i]&&!kOK[i-1]&&!kOK[i+1])kOK[i]=0;
  function kerbStrip(i0,i1){
    const cnt=i1-i0+1,P=KP.length;
    for(let sd=-1;sd<=1;sd+=2){
      const pos=[],uv=[],idx=[];let vc=0;
      for(let i=i0;i<i1;i++){
        if(!(kOK[i]&&kOK[i+1])){continue;}
        for(let e=0;e<2;e++){const ii=i+e,h=HS[ii],rx=-Math.cos(h),rz=Math.sin(h),w=HW[ii]*sd;
          const ex=PX[ii]+rx*w,ez=PZ[ii]+rz*w;let yR=PY[ii]+0.05;if(useDem)yR=Math.min(PY[ii]+0.65,Math.max(PY[ii]-0.55,gnd(ex,ez)+0.13));
          for(let c=0;c<P;c++){const d=KP[c][0];pos.push(PX[ii]+rx*(w+sd*d),yR+KP[c][1]+0.004,PZ[ii]+rz*(w+sd*d));uv.push(KP[c][2],ii*SEG/2);}}
        for(let c=0;c<P-1;c++){const a=vc+c,b=a+1,d2=a+P,e2=d2+1;if(sd>0)idx.push(a,b,d2,b,e2,d2);else idx.push(a,d2,b,b,d2,e2);}
        vc+=2*P;}
      if(!idx.length)continue;
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const m=new THREE.Mesh(g,kerbMat);m.receiveShadow=true;scene.add(m);
    }
  }
  surfRuns((sf,a,b)=>{if(sf===0)kerbStrip(Math.max(0,a-2),Math.min(N,b+2));});
}

await BOOT('Bäume und Büsche werden gepflanzt',40);
// ================= Vegetation =================
function cardGeo(quads,nrmFn){
  const pos=[],uv=[],nrm=[],idx=[];
  quads.forEach((qd,qi)=>{
    const UVS=[[0,0],[1,0],[1,1],[0,1]];
    for(let k=0;k<4;k++){const p=qd[k];pos.push(p[0],p[1],p[2]);uv.push(UVS[k][0],UVS[k][1]);const nn=nrmFn(p);nrm.push(nn[0],nn[1],nn[2]);}
    const a=qi*4;idx.push(a,a+1,a+2,a,a+2,a+3,a,a+2,a+1,a,a+3,a+2);
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  g.setIndex(idx);return g;
}
const foliageGeo=(function(){
  const q=[];
  for(let k=0;k<4;k++){const an=k*Math.PI/4+0.2,cx=Math.cos(an)*0.5,cz=Math.sin(an)*0.5;q.push([[-cx,0,-cz],[cx,0,cz],[cx,1,cz],[-cx,1,-cz]]);}
  for(let k=0;k<3;k++){
    const an=k*2.094+0.5,ux=Math.cos(an),uz=Math.sin(an),vx=-uz,vz=ux;
    // geneigte Karte (ca. 50 Grad), Mitte bei y=0.55
    const c=[[-0.5,-0.32],[0.5,-0.32],[0.5,0.32],[-0.5,0.32]].map(p=>[ux*p[0]*0.95+vx*p[1]*0.75,0.55+p[1]*0.9,uz*p[0]*0.95+vz*p[1]*0.75]);
    q.push(c);
  }
  return cardGeo(q,p=>{const v=new THREE.Vector3(p[0],(p[1]-0.4)*0.8,p[2]).normalize();v.y+=0.55;v.normalize();return [v.x,v.y,v.z];});
})();
const grassGeo=cardGeo([0,1,2].map(k=>{const a=k*Math.PI/3,cx=Math.cos(a)*0.5,cz=Math.sin(a)*0.5;return [[-cx,0,-cz],[cx,0,cz],[cx,1,cz],[-cx,1,-cz]];}),()=>[0,1,0]);
const leafMat=new THREE.MeshLambertMaterial({map:texLeaf,alphaTest:0.35});
leafMat.emissive=new THREE.Color(0.2,0.3,0.26);leafMat.emissiveMap=texLeaf;leafMat.emissiveIntensity=0;leafMat.userData={nI:0.6,dI:0};NT.emi.push(leafMat);   // Nightride: Kronen bleiben als dunkle Silhouette mit Laub sichtbar, statt im Dunkel zu verschwinden
const leafDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:texLeaf,alphaTest:0.35});seaPatch(leafMat,'leaf',true);seaPatch(leafDepth,'dep',true);
const grassMat=new THREE.MeshLambertMaterial({map:texGrass,alphaTest:0.3});seaPatch(grassMat,'grs',true);
const trunkGeo=new THREE.CylinderGeometry(0.6,1,1,6,1,true);trunkGeo.translate(0,0.5,0);
const UHN={value:0},UFAR={value:0};   // Radius (m) um die Kamera, in dem die einfachen Baeume ausgeblendet sind, weil dort Foto-Tannen stehen
// Foto-Tannen (nah) und einfache Tannen (fern) tauschen sich nicht mehr hart bei einem Radius, sondern loesen sich ueber ca. 20 m per Raster (Dither) ineinander auf: kein Aufploppen/Heller-Werden Baum fuer Baum
function hdPatch(m,far,tag){const ob=m.onBeforeCompile,ck=m.customProgramCacheKey;
  m.onBeforeCompile=function(sh,r){if(ob)ob.call(m,sh,r);sh.uniforms.uHN=UHN;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uHN;varying float vHd;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHd=0.;\n#ifdef USE_INSTANCING\n{vec3 ipH_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float dH_=distance(ipH_.xz,cameraPosition.xz);vHd=dH_;float bH_=uHN>0.5?10.:0.;'+(far?'if(uHN>0.5&&dH_>=uHN+bH_)transformed*=0.0;':'if(uHN>0.5&&dH_<uHN-bH_)transformed*=0.0;')+'}\n#endif');
    sh.uniforms.uFar=UFAR;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHN,uFar;varying float vHd;').replace('void main() {','void main() {\n{float tH_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));if(uHN>0.5){float sH_=smoothstep(uHN-10.,uHN+10.,vHd);if('+(far?'tH_<sH_':'tH_>=sH_')+')discard;}'+(far?'':'if(uFar>1.&&tH_<smoothstep(uFar-80.,uFar,vHd))discard;')+'}');};
  m.customProgramCacheKey=function(){return (ck?ck.call(m):'')+tag;};}
function hideFar(m){hdPatch(m,true,'hf2');}
function hideNear(m){hdPatch(m,false,'hn2');}
const trunkMat=new THREE.MeshLambertMaterial({color:C(0x6a5f52)});
applyPhoto(trunkMat,'tree_bark_03',2,7,{normal:false,color:new THREE.Color(0.75,0.72,0.7)});hideNear(trunkMat);
const DUM=new THREE.Object3D(),TC=new THREE.Color();
// Baumart je Strecke: Wuppertal/Hagen/Iserlohn dichte Fichten (Nadelwald), Bergkamen Birken; andere Strecken wie bisher
const SPEC=(RT&&['wuppertal','hagen','iserlohn','hemer','hagen2','iserlohn2','dyfi','davos2','tibet','goldsee','hacklberg'].indexOf(RT.dem)>=0)?'fir':(RT===ROUTES.tour2?'birch':null);
// Foto-Tannen (CC-BY 4.0, "Realistic fir trees pack" von LOLIPOP, Sketchfab): LOD1/LOD2 je Baum, Geometrie fest in Meter, Fuss bei y=0, Mitte bei x/z=0
const MIXF=!!(CAN&&RT&&!RT.isl&&SPEC!=='fir'&&SPEC!=='birch');   // Mischwald-Strecken (z. B. Dorbach): Nadelbaeume aus dem Laserscan nah als Foto-Tannen, Laubbaeume wie bisher
const FGL=await (async()=>{
  if(SPEC!=='fir'&&!MIXF)return null;
  try{
    await BOOT('Tannen werden geladen');
    const gl=await new GLTFLoader().loadAsync(ASSETS+'models/tannen.glb');
    gl.scene.updateMatrixWorld(true);
    const M={};
    gl.scene.children.forEach(n=>{
      const mt=/^t(\d)_L([123])$/.exec(n.name);if(!mt||mt[2]==='3')return;
      const id=+mt[1],lod=+mt[2];if(id>6)return;   // nur die 6 grossen/mittleren Tannen
      const parts=[];let ymax=0,wmax=0;
      n.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.computeBoundingBox();ymax=Math.max(ymax,g.boundingBox.max.y);wmax=Math.max(wmax,g.boundingBox.max.x-g.boundingBox.min.x,g.boundingBox.max.z-g.boundingBox.min.z);
        const src=o.material,br=/Brunches/.test(src.name||'');
        const mat=new THREE.MeshLambertMaterial({map:src.map,side:THREE.DoubleSide,alphaTest:br?0.45:0,color:0xffffff});   // Lambert statt PBR: deutlich guenstiger je Pixel (iPad)
        if(mat.map){mat.map.anisotropy=IOSX?1:2;}
        seaPatch(mat,'fir',true);hideFar(mat);parts.push({g,mat,br});});
      (M[id]=M[id]||{})[lod]={parts,h:ymax,w:wmax};
    });
    return Object.keys(M).length?M:null;
  }catch(e){console.warn('Tannen-Modelle nicht geladen',e);return null;}
})();
// Realistische Untergruende (Scans, CC-BY 4.0): Wurzelboden "Roots_path" von Maxim.O, Schotter/Felsmodule "Rock Gravel Ground Modules Scan" von Per's Scan Collection; hier verkleinert, Raender weich ausgeblendet
const UGL=await (async()=>{
  try{
    await BOOT('Untergrund wird geladen');
    const gl=await new GLTFLoader().loadAsync(ASSETS+'models/untergrund.glb');
    const R={root:[],gp:[],gs:[]},MS={};
    gl.scene.children.forEach(n=>{
      const mt=/^(root|gp|gs)(\d+)$/.exec(n.name);if(!mt)return;
      const o=n.isMesh?n:n.children.find(c=>c.isMesh);if(!o)return;
      if(mt[1]==='root'){const P=o.geometry.attributes.position,Nn=o.geometry.attributes.normal;for(let q=0;q<P.count;q++){P.setY(q,P.getY(q)*0.16);Nn.setXYZ(q,0,1,0);}P.needsUpdate=true;Nn.needsUpdate=true;}   // Wurzelboden nur als flaches Overlay: Struktur kommt aus Textur und Normal-Map
      o.geometry.computeBoundingBox();
      if(!MS[mt[1]]){
        const src=o.material,m=new THREE.MeshStandardMaterial({map:src.map,normalMap:src.normalMap,roughness:0.96,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
        if(m.map)m.map.anisotropy=IOSX?1:2;if(mt[1]==='root')m.normalScale.set(1.6,1.6);
        seaPatch(m,'fir',true);const base=m.onBeforeCompile;
        m.onBeforeCompile=sh=>{base(sh);   // Rand: Raster-Ausblendung statt Transparenz (keine Sortierprobleme)
          sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float _fade;varying float vUgF;').replace('#include <begin_vertex>','#include <begin_vertex>\nvUgF=_fade;');
          sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vUgF;').replace('#include <color_fragment>','if(vUgF>0.3&&fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)<(vUgF-0.3)/0.7)discard;\n#include <color_fragment>');};
        m.customProgramCacheKey=()=>'ugm';
        MS[mt[1]]=m;
      }
      R[mt[1]].push({g:o.geometry,m:MS[mt[1]],k:+mt[2]});
    });
    return R;
  }catch(e){console.warn('Untergrund-Modelle nicht geladen',e);return null;}
})();
const firGeo=(function(){   // dichte Tanne: 8 ueberlappende, unten ausgefranste Aststockwerke plus geschlossener Kern, keine Luecken zwischen den Stockwerken
  const pos=[],nrm=[],uv=[],S=12,T=7,jt=(k,i)=>{const v=Math.sin(k*12.9898+i*78.233)*43758.5453;return 0.7+0.3*(v-Math.floor(v));};   // feiner unterteilt und unregelmaessig ausgefranst: keine grossen, geraden Dreiecke mehr
  const tri=(P,U,N)=>{for(let q=0;q<3;q++){pos.push(P[q][0],P[q][1],P[q][2]);uv.push(U[q][0],U[q][1]);const l=Math.hypot(N[q][0],N[q][1],N[q][2]);nrm.push(N[q][0]/l,N[q][1]/l,N[q][2]/l);}};
  for(let i=0;i<T;i++){
    const yb=i*0.1,hh=0.3,r=0.54*(1-i*0.105),ph=i*0.7;
    for(let k=0;k<S;k++){
      const a0=ph+k/S*6.2832,a1=ph+(k+1)/S*6.2832,am=(a0+a1)/2,j0=jt(k%S,i),j1=jt((k+1)%S,i);
      const P=[[Math.cos(a0)*r*j0,yb-(k%2?0.03:0),Math.sin(a0)*r*j0],[Math.cos(a1)*r*j1,yb-((k+1)%2?0.03:0),Math.sin(a1)*r*j1],[Math.cos(am)*r*0.05,yb+hh,Math.sin(am)*r*0.05]];
      tri(P,[[k/S*2,i*0.12],[(k+1)/S*2,i*0.12],[(k+0.5)/S*2,i*0.12+0.35]],[[Math.cos(a0),0.55,Math.sin(a0)],[Math.cos(a1),0.55,Math.sin(a1)],[Math.cos(am),0.9,Math.sin(am)]]);
    }
  }
  for(let k=0;k<6;k++){const a0=k/6*6.2832,a1=(k+1)/6*6.2832,am=(a0+a1)/2;   // Kern
    tri([[Math.cos(a0)*0.2,0.05,Math.sin(a0)*0.2],[Math.cos(a1)*0.2,0.05,Math.sin(a1)*0.2],[0,1,0]],[[k/6,0.2],[(k+1)/6,0.2],[(k+0.5)/6,0.6]],[[Math.cos(a0),0.4,Math.sin(a0)],[Math.cos(a1),0.4,Math.sin(a1)],[Math.cos(am),0.9,Math.sin(am)]]);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g;
})();
const texFir=canvasTex(128,128,(g,w,h)=>{
  g.fillStyle='#2b3b25';g.fillRect(0,0,w,h);
  for(let i=0;i<520;i++){const x=rnd()*w,y=rnd()*h,l=6+rnd()*14,an=Math.PI/2+(rnd()-0.5)*1.6;
    g.strokeStyle='hsl('+(78+rnd()*34)+','+(14+rnd()*14)+'%,'+(9+rnd()*16)+'%)';g.lineWidth=1+rnd()*1.5;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(an)*l,y+Math.sin(an)*l);g.stroke();}
},true);
const texBirch=canvasTex(64,128,(g,w,h)=>{
  g.fillStyle='#e4e1d8';g.fillRect(0,0,w,h);
  for(let i=0;i<34;i++){const y=rnd()*h,x=rnd()*w,ww=5+rnd()*22;g.fillStyle='rgba(28,26,24,'+(0.5+rnd()*0.4)+')';g.fillRect(x,y,ww,1.5+rnd()*3.5);}
  for(let i=0;i<40;i++){g.fillStyle='rgba(120,115,105,0.22)';g.fillRect(rnd()*w,rnd()*h,2+rnd()*8,1+rnd()*2);}
},true);
texBirch.repeat.set(1,3);
const firMat=new THREE.MeshLambertMaterial({map:texFir,side:THREE.DoubleSide});seaPatch(firMat,'fir',true);hideNear(firMat);
// Nah-Tanne (LOD): einzelne haengende Zweige als Alpha-Karten (Mittelrippe, Seitentriebe, Nadelbesatz), nach Fotovorlage; Krone 12 m hoch, Radius ca. 3,6 m (Nennmass)
const firN=(function(){
  let sd=7;const fr=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
  const cv=document.createElement('canvas');cv.width=128;cv.height=256;const g=cv.getContext('2d');
  const rib=(x0,y0,x1,y1,col,lw)=>{g.strokeStyle=col;g.lineWidth=lw;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();};
  rib(64,254,64,6,'#4a3a2a',2.2);
  for(let k=0;k<26;k++){const t=k/25,y=244-t*226,len=(56*(1-0.82*Math.pow(t,1.15)))+3;
    for(const sg of[-1,1]){const ex=64+sg*len*0.92,ey=y-len*0.55;rib(64,y,ex,ey,'#34502a',1.4);
      const nn=Math.max(3,Math.round(len/4.5));
      for(let n=1;n<=nn;n++){const u=n/nn,px=64+(ex-64)*u,py=y+(ey-y)*u,nl=8+6*(1-t*0.5)+fr()*3;
        for(const q of[-1,1]){const an=Math.atan2(ey-y,ex-64)+q*(0.95+fr()*0.3);
          g.strokeStyle='hsl('+(104+fr()*20)+','+(38+fr()*22)+'%,'+(20+fr()*14+(t>0.8?10:0)+(u>0.85?9:0))+'%)';g.lineWidth=2.3;
          g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(an)*nl,py+Math.sin(an)*nl);g.stroke();}}}}
  for(let n=0;n<14;n++){const y=6+n*3.2;for(const q of[-1,1]){g.strokeStyle='hsl(112,48%,36%)';g.lineWidth=1.7;g.beginPath();g.moveTo(64,y);g.lineTo(64+q*7,y-5);g.stroke();}}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const mat=new THREE.MeshLambertMaterial({map:tex,alphaTest:0.45,side:THREE.DoubleSide});
  function geo(seed){
    sd=seed;const pos=[],uv=[],ix=[];let vc=0;const crown=12,N=15,Rmax=3.3+fr()*0.5;
    for(let i=0;i<N;i++){
      const f=i/(N-1),y0=f*crown*0.93,R=Rmax*Math.pow(1-f,0.92)+0.3,B=i<3?8:(i<9?7:6),off=fr()*6.28;
      for(let b=0;b<B;b++){
        const a=off+(b+fr()*0.5-0.25)/B*6.2832,L=R*(0.8+0.3*fr()),w=Math.max(0.7,L*0.62),ca=Math.cos(a),sa=Math.sin(a);
        for(const rho of[-0.36,0.36]){
          const b0=vc;
          for(let k=0;k<=3;k++){const t=k/3,d=0.12+t*L,y=y0+L*(0.07*t-0.30*t*t)+(fr()-0.5)*0.03;
            for(const side of[-1,1]){const o=side*w*0.5*(0.35+0.65*Math.min(1,t*3));
              pos.push(ca*d-sa*o*Math.cos(rho),y+Math.abs(o)*Math.sin(rho)*side,sa*d+ca*o*Math.cos(rho));uv.push(side<0?0:1,t);vc++;}}
          for(let k=0;k<3;k++){const q=b0+k*2;ix.push(q,q+1,q+2,q+1,q+3,q+2);}
        }
      }
    }
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));G.setIndex(ix);G.computeVertexNormals();return G;
  }
  const coreG=new THREE.ConeGeometry(0.72,12,10,1,true);coreG.translate(0,6,0);
  return {mat:mat,geos:[geo(11),geo(23),geo(37)],coreG:coreG,coreMat:new THREE.MeshLambertMaterial({color:0x1d3a1b,side:THREE.DoubleSide})};
})();
const birchTrunkMat=new THREE.MeshLambertMaterial({map:texBirch});

// Strassen aus OpenStreetMap (nicht nur die Strecke): auf Fahrbahnen, Wegen und im Wasser stehen keine Baeume, Struempfe oder Steine
const RDG=new Map();let RDN=0;
if(typeof OBJ_RAW!=='undefined'&&OBJ_RAW&&OBJ_RAW.lines&&!CUS)OBJ_RAW.lines.forEach(l=>{
  if(l[0]!=='road')return;const q=l[1],m=l[2]||{},w=m.w||3;if(w<2.4||m.br)return;   // schmale Pfade und Bruecken nicht
  const r=w/2+0.9;
  for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(len/4));
    for(let t=0;t<=n;t++){const x=ax+(bx-ax)*t/n,z=az+(bz-az)*t/n,k=Math.floor(x/6)*100003+Math.floor(z/6);let L=RDG.get(k);if(!L)RDG.set(k,L=[]);L.push(x,z,r);RDN++;}}
});
function roadNear(x,z){
  if(!RDN)return false;const cx=Math.floor(x/6),cz=Math.floor(z/6);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=RDG.get((cx+a)*100003+cz+b);if(!L)continue;
    for(let i=0;i<L.length;i+=3){const dx=x-L[i],dz=z-L[i+1];if(dx*dx+dz*dz<L[i+2]*L[i+2])return true;}}
  return false;
}
window.__roadPts=RDN;
(function plant(){
  const trees=[],bushes=[],tufts=[];
  function clearOf(x,z,extra){
    if(inBuilding(x,z))return false;
    if(roadNear(x,z))return false;
    if(LU&&lu(LU.WA,x,z)>0.4)return false;
    if(!nearest(allHash,x,z))return true;
    const lim=SURF[nI]===2?HW[nI]+0.9+extra:FLAT[nI]+1+extra;
    return nD>lim;
  }
  function addTree(x,z,scale){
    if(RT&&RT.isl)return;   // Island (Hengill): baumlose Vulkanlandschaft, nur Moos, Geroell und Lavafelder
    let alpK=1;if(RT&&RT.alp){const el=NHN0+gnd(x,z);if(el>2260)return;alpK=1-0.55*sstep(1750,2250,el);}   // Alpen: Baumgrenze bei rund 2250 m, darunter werden die Nadelbaeume (Fichte/Zirbe) mit der Hoehe kleiner
    if(RT&&RT.mad){const el=NHN0+gnd(x,z);const LOW=RT.dem==='lombo'&&el<1010;if(el>1800)return;if(!LOW&&nearest(allHash,x,z)&&nD<60&&rnd()<0.96)return;alpK=LOW?1:0.62-0.27*sstep(1000,1450,el);}   // Madeira: oberhalb des Lorbeerwalds nur noch niedrige Baumheide, Baumgrenze bei rund 1800 m
    if(RT&&RT.sco){const el=NHN0+gnd(x,z);if(el>570)return;alpK=1-0.35*sstep(450,570,el);}   // Tweed Valley: Forst reicht bis rund 570 m, darueber offenes Heidemoor
    let H=(7+rnd()*7)*scale,cw=(3.6+rnd()*3.4)*scale,ch=H*(0.5+rnd()*0.18);
    if(SPEC==='fir'){H=(15+rnd()*11)*scale;cw=(3.2+rnd()*2.0)*scale;ch=Math.max(H*0.25,Math.min(H*(0.84+rnd()*0.08),H-8.3));}   // Nadeln erst ab ca. 8 m Hoehe: man faehrt weit unter den Aesten durch
    else if(SPEC==='birch'){H=(9+rnd()*6)*scale;cw=(2.8+rnd()*2.2)*scale;ch=H*(0.5+rnd()*0.15);}
    if(alpK<1){H*=alpK;cw*=0.65+0.35*alpK;ch=Math.max(H*0.25,Math.min(ch,H-Math.min(8.3,H*0.6)));}
    if(SPEC==='fir'&&nearest(allHash,x,z)&&nD<10)cw*=0.7;
    if(nearest(allHash,x,z)&&SURF[nI]===2&&nD<8){H=Math.max(H,9+rnd()*3);ch=Math.min(ch,H-(SPEC==='fir'?8.8:4.8));}
    trees.push({x:x,y:gndM(x,z)-0.2,z:z,H:H,cw:cw,ch:ch,rad:(SPEC==='birch'?0.07+rnd()*0.07:SPEC==='fir'?0.16+rnd()*0.12:0.11+rnd()*0.14),rot:rnd()*6.283});
  }
  if(CAN){      // echte Baeume (DOM-DGM): Position, Hoehe, Kronenradius wie im Laserscan; Baumart aus Kronenform (+ Infrarot)
    const nv=[];if(CANK>=5)for(let i=4;i<CAN.length;i+=CANK)if(CAN[i]>0)nv.push(CAN[i]);nv.sort((a,b)=>a-b);
    const nMed=nv.length?nv[nv.length>>1]:0;
    for(let i=0;i<CAN.length;i+=CANK){
      const x=CAN[i]/10,z=CAN[i+1]/10,h=CAN[i+2]/10,r=CAN[i+3]/10,nir=CANK>=5?CAN[i+4]:0;
      if(!clearOf(x,z,h<6?0.6:0.3))continue;
      if(h<5.5){if(rnd()<0.85)bushes.push({x:x,y:gndM(x,z)-0.1,z:z,w:Math.max(0.9,r*1.7),h:Math.max(0.7,h*0.75)});continue;}
      const ratio=h/Math.max(1,r),dark=nMed>0&&nir>0&&nir<nMed*0.8;
      const bright=nMed>0&&nir>nMed*1.12,fir=SPEC==='fir'?!(bright&&ratio<5.5):(h>9&&((ratio>6.5)||(dark&&ratio>3.6)));   // schmal und hoch (und im Infrarot dunkel) = Nadelbaum
      if(fir){trees.push({sp:'f',x:x,y:gndM(x,z)-0.2,z:z,H:h,cw:Math.max(2,r*2.1),ch:Math.max(h*0.3,Math.min(h*(0.82+rnd()*0.08),h-4.3)),rad:0.16+rnd()*0.1,rot:rnd()*6.283});continue;}
      const ch=h*(0.5+rnd()*0.15);
      trees.push({sp:'b',x:x,y:gndM(x,z)-0.2,z:z,H:h,cw:Math.max(1.6,r*1.55),ch:Math.min(ch,h-2.2),rad:0.07+rnd()*0.07,rot:rnd()*6.283});
    }
  }
  const thin=new Map(),tk=(x,z)=>Math.floor(x/6)+','+Math.floor(z/6);   // Laserscan-Baeume sind duenn gesaet: Luecken im OSM-Wald auffuellen
  if(CAN)trees.forEach(t=>{thin.set(tk(t.x,t.z),1);});
  if(LU){       // Wälder aus OpenStreetMap auch abseits der Strecke
    const NEARTR=(IOSX&&((FG.nx-1)*FG.G/4)*((FG.nz-1)*FG.G/4)>2.7e6)?(()=>{const q=new Set();for(let i=0;i<=N;i+=8){const cx=Math.floor(PX[i]/100),cz=Math.floor(PZ[i]/100);for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++)q.add((cx+a)*100000+(cz+b));}return q;})():null;   // iPhone: bei Riesenstrecken Waldbaeume nur im 700-m-Streifen um die Strecke erzeugen (sonst Millionen Objekte -> Speicher)
    for(let gx=FG.ox+20;gx<FG.ox+(FG.nx-1)*FG.G-20;gx+=7)for(let gz=FG.oz+20;gz<FG.oz+(FG.nz-1)*FG.G-20;gz+=7){
      if(NEARTR&&!NEARTR.has(Math.floor(gx/100)*100000+Math.floor(gz/100)))continue;
      const x=gx+(rnd()-0.5)*6,z=gz+(rnd()-0.5)*6,f=lu(LU.FD,x,z);
      if(f<0.15||rnd()>Math.min(1,f*1.1))continue;
      if(nearest(allHash,x,z)&&nD<(CAN?14:70))continue;
      if(CAN){const kx=Math.floor(x/6),kz=Math.floor(z/6);let near=false;if(thin.has(kx+','+kz))near=true;if(near||f<0.5)continue;}
      if(!clearOf(x,z,0))continue;
      addTree(x,z,0.85+rnd()*0.35);if(CAN)thin.set(tk(x,z),1);
      if(rnd()<0.1){const bx=x+(rnd()-0.5)*4,bz=z+(rnd()-0.5)*4;if(clearOf(bx,bz,0.4))bushes.push({x:bx,y:gndM(bx,bz)-0.1,z:bz,w:0.9+rnd()*1.5,h:0.5+rnd()*1.0});}
    }
  }
  // Bergkamen: Unterwuchs entlang der Strecke (Farn, Brombeeren, Gras), im Wald dichter
  if(MW){for(let i=2;i<N-2;i++){
    const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),fd=forestD(PX[i],PZ[i]),open=SURF[i]===0?0.35:1;
    const nt=Math.round((fd*3.2+0.5)*open*(1+rnd()*0.6));
    for(let k=0;k<nt;k++){
      const o=(HW[i]+0.2+rnd()*(1.2+fd*3.2))*(rnd()<0.5?-1:1),x=PX[i]+rx*o+(rnd()-0.5),z=PZ[i]+rz*o+(rnd()-0.5);
      if(clearOf(x,z,0.1))tufts.push({x:x,y:gndM(x,z)-0.05,z:z,w:0.45+rnd()*0.55,h:0.25+rnd()*0.5+fd*0.25,dry:0.15+rnd()*0.55});   // Farn/Gras, im Herbst teils verbraunt
    }
    if(fd>0.45&&SURF[i]!==0&&rnd()<0.42){const ny=1+(rnd()<0.35?1:0);for(let q=0;q<ny;q++){   // Jungwuchs: kleine Baeume zwischen den grossen, in Gruppen und ungleichmaessig (Wald nicht wie gepflanzt)
      const o=(HW[i]+2.5+Math.pow(rnd(),1.4)*22)*(rnd()<0.5?-1:1),x=PX[i]+rx*o+(rnd()-0.5)*3,z=PZ[i]+rz*o+(rnd()-0.5)*3;
      if(clearOf(x,z,1.2)){addTree(x,z,SPEC==='fir'?0.22+rnd()*0.22:0.3+rnd()*0.25);if(rnd()<0.5){const x2=x+(rnd()-0.5)*3.5,z2=z+(rnd()-0.5)*3.5;if(clearOf(x2,z2,1.2))addTree(x2,z2,SPEC==='fir'?0.2+rnd()*0.18:0.28+rnd()*0.2);}}}}
    if(fd<0.5&&i%4===0){for(let c=0;c<2;c++){   // offenes Gelaende: unregelmaessige Bewuchs-Inseln (Gras, Disteln, Strauch) mit Luecken statt gleichmaessigem Rasen
      const oc=(HW[i]+2+rnd()*38)*(rnd()<0.5?-1:1),cx=PX[i]+rx*oc,cz=PZ[i]+rz*oc;if(fbm(cx/9+7,cz/9+3)<0.46||!clearOf(cx,cz,0.5))continue;
      const nf=5+Math.floor(rnd()*11),rad=1.2+rnd()*2.8;
      for(let k=0;k<nf;k++){const an=rnd()*6.283,rr=Math.sqrt(rnd())*rad,x=cx+Math.cos(an)*rr,z=cz+Math.sin(an)*rr;if(clearOf(x,z,0.1))tufts.push({x:x,y:gndM(x,z)-0.05,z:z,w:0.4+rnd()*0.9,h:0.2+rnd()*rnd()*1.1,dry:0.2+rnd()*0.7});}
      if(rnd()<0.45&&clearOf(cx,cz,0.5))bushes.push({x:cx,y:gndM(cx,cz)-0.1,z:cz,w:0.8+rnd()*1.6,h:0.5+rnd()*1.2});}}
    if(fd>0.3&&i%3===0){for(let c=0;c<2;c++){const oc=(HW[i]+3+rnd()*24)*(rnd()<0.5?-1:1),cx=PX[i]+rx*oc,cz=PZ[i]+rz*oc,lt=lightF(cx,cz);   // Lichtfleck: Farn-/Grasteppich mit Brombeere, im Schatten nichts
      if(lt<0.35)continue;const nf=Math.round(5+lt*10*rnd());
      for(let k=0;k<nf;k++){const a=rnd()*6.283,rr=Math.sqrt(rnd())*2.4,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr;if(clearOf(x,z,0.1))tufts.push({x:x,y:gndM(x,z)-0.05,z:z,w:0.55+rnd()*0.8,h:0.35+rnd()*0.7,dry:0.1+rnd()*0.5});}
      if(rnd()<0.5*lt){const x=cx+(rnd()-0.5)*2,z=cz+(rnd()-0.5)*2;if(clearOf(x,z,0.4))bushes.push({x:x,y:gndM(x,z)-0.1,z:z,w:0.9+rnd()*1.2,h:0.5+rnd()*0.8});}}}
    if(SURF[i]===0&&i%11===0&&[-9,9,-16,16].some(q=>inBuilding(PX[i]+rx*q,PZ[i]+rz*q))){const o=(HW[i]+2.7)*((i/11|0)%2?1:-1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,0.6))addTree(x,z,0.8);}   // Strassenbaeume in bebauten Abschnitten
    if(fd>0.3&&rnd()<0.1*open){const o=(HW[i]+1.4+rnd()*4.5)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,0.4))bushes.push({x:x,y:gndM(x,z)-0.1,z:z,w:0.9+rnd()*1.4,h:0.6+rnd()*1.0});}   // Brombeere/Hasel
  }}
  // OSM-Einzelbaeume (natural=tree, tree_row) auf allen Strecken
  if(typeof OBJ_RAW!=='undefined'&&OBJ_RAW&&!CUS)OBJ_RAW.nodes.forEach(n=>{if(n[0]!=='tree')return;const x=n[1],z=n[2];if(clearOf(x,z,0.3))addTree(x,z,0.8+rnd()*0.35);});
  {          // Bewuchs entlang der Strecke
    for(let i=4;i<N-2;i++){
      const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h);
      for(let k=0;k<5;k++){
        if(rnd()<0.2)continue;
        const o=(HW[i]+1.8+Math.pow(rnd(),1.5)*75)*(rnd()<0.5?-1:1),x=PX[i]+rx*o+(rnd()-0.5)*3,z=PZ[i]+rz*o+(rnd()-0.5)*3;
        if(!CAN&&!(rnd()>forestD(x,z)*(SPEC==='fir'?2.1:1.5)||!clearOf(x,z,SPEC==='fir'?1.4:0.3)))addTree(x,z,0.85+rnd()*0.3);
      }
      if(rnd()<0.4){
        const o=(HW[i]+1.3+rnd()*7)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;
        if(clearOf(x,z,0.4))bushes.push({x:x,y:gndM(x,z)-0.1,z:z,w:0.9+rnd()*1.4,h:0.5+rnd()*1.0});
      }
      for(let k=0;k<10;k++){
        const o=(HW[i]+0.2+Math.pow(rnd(),1.6)*6)*(rnd()<0.5?-1:1),x=PX[i]+rx*o+(rnd()-0.5),z=PZ[i]+rz*o+(rnd()-0.5);
        if(!clearOf(x,z,0.1))continue;
        tufts.push({x:x,y:gndM(x,z)-0.06,z:z,w:0.3+rnd()*0.5,h:0.14+rnd()*0.3+(k<2?0.25:0),dry:SURF[i]===2?0.1:rnd()*0.7});
      }
    }
  }
  // Instanzen in Kacheln (150 m) aufteilen: pro Kachel ein Mesh mit eigener Hüllkugel, damit nur Sichtbares gezeichnet wird
  function tiled(items,geo,mat,fill,shadow,depthMat){
    const T=150,map=new Map();
    items.forEach(it=>{const k=Math.floor(it.x/T)+','+Math.floor(it.z/T);let a=map.get(k);if(!a)map.set(k,a=[]);a.push(it);});
    map.forEach((arr,k)=>{
      const kk=k.split(',').map(Number),cx=(kk[0]+0.5)*T,cz=(kk[1]+0.5)*T;
      const g=new THREE.BufferGeometry();g.setIndex(geo.index);for(const n in geo.attributes)g.setAttribute(n,geo.attributes[n]);
      let y0=1e9,y1=-1e9;arr.forEach(it=>{const y=it.y===undefined?0:it.y;if(y<y0)y0=y;if(y>y1)y1=y;});if(y0>y1){y0=0;y1=0;}   // Huellkugel an die echte Hoehe der Baeume anpassen (Alpen: Haenge bis +/-1000 m, sonst werden Baeume beim Annaehern weggeschnitten)
      g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,(y0+y1)/2+15,0),Math.hypot(T*0.75+50,(y1-y0)/2+30));
      const m=new THREE.InstancedMesh(g,mat,arr.length);m.position.set(cx,0,cz);
      arr.forEach((it,i)=>fill(it,i,m,cx,cz));
      m.boundingSphere=g.boundingSphere.clone();   // Kachel-Huellkugel fuer die Instanzen selbst (neuere three-Versionen leiten sie sonst aus der Geometriekugel je Instanz ab -> Staemme/duenne Baeume in Hoehenlagen fehlerhaft weggeschnitten)
      m.castShadow=shadow;m.receiveShadow=true;if(depthMat)m.customDepthMaterial=depthMat;m.frustumCulled=true;scene.add(m);
      TILES.push({m:m,x:cx,z:cz,sh:shadow});
    });
  }
  trees.forEach(t=>{t.rad=Math.max(t.rad,0.05+t.H*0.0075);});   // hohe Baeume bekommen kraeftigere Staemme (keine Stangen)
  {   // Kopffreiheit: Kronen ueber dem Fahrbereich beginnen erst hoch ueber dem Boden, Baeume im Fahrbereich entfallen
    for(let i=trees.length-1;i>=0;i--){const t=trees[i];
      if(!nearest(allHash,t.x,t.z))continue;
      const reach=t.cw*0.62+(HW[nI]||2)+1.3,base=nD<reach?5.0:(nD<reach+3?4.0:3.2);
      if(nD<(HW[nI]||2)+0.6){trees.splice(i,1);continue;}
      if(t.H-t.ch<base){if(t.H<base+2.5&&nD<reach){trees.splice(i,1);continue;}t.ch=Math.max(2,t.H-base);}
    }
  }
  if(RT&&RT.isl){bushes.length=0;const keep=[];for(let i=0;i<tufts.length;i+=5)keep.push(tufts[i]);tufts.length=0;for(let i=0;i<keep.length;i++)tufts.push(keep[i]);}   // Island: keine Struepper, nur wenige Grasbuescheln
  trees.forEach(t=>{t.ch=Math.max(1,Math.min(t.ch,t.H-3));});   // Kronen beginnen ueberall mindestens 3 m ueber dem Boden
const FQ=(typeof quality!=='undefined'?quality:3),FR1=IOSX?0:(FQ>=3?16:(FQ===2?10:0)),FR2=IOSX?Math.min(32,FQ>=3?32:(FQ===2?26:20)):(FQ>=3?95:(FQ===2?70:40)),FMAX=(IOSX?60:(FQ>=3?520:FQ===2?340:170))*((RT&&(RT.sco||/^davos/.test(RT.dem||'')))?1.6:1);   // iPad/iPhone: nur LOD2, kuerzere Reichweite, hoechstens FMAX Foto-Tannen   // Reichweiten der Foto-Tannen (LOD1 / LOD2) je Grafikstufe
UHN.value=(FGL&&SPEC==='fir')?FR2-2:0;
if(SPEC==='fir'||MIXF)trees.forEach(t=>{const hit=nearest(allHash,t.x,t.z);t.nd=hit?nD:1e9;t.pi=hit?nI:0;t.nr=!!(hit&&nD<(FGL?FR2:36));if(FGL&&t.nr)t.fg=t.nd<FR1?1:2;});
   // nur die naechsten Baeume als Foto-Tannen, der Rest bleibt einfach   // Nadelbaeume nahe der Strecke: detaillierte Nah-Tanne
  const trF=trees.filter(t=>t.sp==='f'),trB=trees.filter(t=>t.sp!=='f');
  if(trF.length){
    tiled((FGL&&!MIXF)?trF:trF.filter(t=>!t.nr),firGeo,firMat,(t,i,m,cx,cz)=>{DUM.rotation.set(0,t.rot,0);DUM.position.set(t.x-cx,t.y+t.H-t.ch,t.z-cz);DUM.scale.set(t.cw,t.ch,t.cw);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
      const tb=1.1+rnd()*0.6;m.setColorAt(i,TC.setRGB(tb*(0.85+rnd()*0.2),tb,tb*(0.8+rnd()*0.2)));},!FGL,null);
    tiled((MIXF&&FGL)?trF.filter(t=>!t.nr):trF,trunkGeo,trunkMat,(t,i,m,cx,cz)=>{DUM.rotation.set(0,t.rot,0);DUM.position.set(t.x-cx,t.y,t.z-cz);DUM.scale.set(t.rad,t.H-t.ch*0.45,t.rad);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
      const tg=0.65+rnd()*0.6;m.setColorAt(i,TC.setRGB(tg,tg*0.97,tg*0.92));},!FGL,null);
  }
  const SPB=SPEC;   // Laubbaeume in Nadelwald-Strecken: normale Laubdarstellung
  tiled(SPB==='fir'?(FGL?trB:trB.filter(t=>!t.nr)):trB,SPB==='fir'?firGeo:foliageGeo,SPB==='fir'?firMat:leafMat,(t,i,m,cx,cz)=>{
    DUM.rotation.set(0,t.rot,0);DUM.position.set(t.x-cx,t.y+t.H-t.ch,t.z-cz);DUM.scale.set(t.cw,t.ch,t.cw);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
    if(SPB==='fir'){const tb=1.1+rnd()*0.6;m.setColorAt(i,TC.setRGB(tb*(0.85+rnd()*0.2),tb,tb*(0.8+rnd()*0.2)));}
    else if(SPB==='birch'){const tb=0.95+rnd()*0.4;m.setColorAt(i,TC.setRGB(tb*1.08,tb*1.12,tb*0.6));}
    else{const tb=0.8+rnd()*0.45;m.setColorAt(i,TC.setRGB(tb*(0.85+rnd()*0.35),tb,tb*(0.7+rnd()*0.25)));}
  },!(FGL&&SPB==='fir'),SPB==='fir'?null:leafDepth);
  tiled(trB,trunkGeo,SPB==='birch'?birchTrunkMat:trunkMat,(t,i,m,cx,cz)=>{
    DUM.rotation.set(0,t.rot,0);DUM.position.set(t.x-cx,t.y,t.z-cz);DUM.scale.set(t.rad,t.H-t.ch*0.45,t.rad);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
    const tg=SPB==='birch'?0.85+rnd()*0.25:0.65+rnd()*0.6;m.setColorAt(i,TC.setRGB(tg,tg*0.97,tg*0.92));
  },true,null);
  const nearT=trees.filter(t=>t.nr&&(!MIXF||t.sp==='f'));
  if(FGL&&nearT.length){
    const ids=Object.keys(FGL).map(Number);
    const pf0=TILES.length;
    ids.forEach(id=>{[1,2].forEach(lod=>{
      const L=FGL[id][lod]||FGL[id][2];if(!L)return;
      const list=nearT.filter(t=>t.fg===lod&&ids[Math.floor((Math.abs(Math.sin(t.x*12.9898+t.z*78.233))*43758.5453)%1*ids.length)]===id);
      if(!list.length)return;
      L.parts.forEach(pt=>{tiled(list,pt.g,pt.mat,(t,i,m,cx,cz)=>{
        const sy=t.H/L.h*(0.86+((t.rot*7.1)%1)*0.28),sx=Math.max(sy*0.62,Math.min(sy*1.1,t.cw*2.1/L.w));   // Hoehe nach Baumhoehe, Breite nach Kronenbreite
        DUM.rotation.set(((t.rot*3.7)%1-0.5)*0.08,t.rot,((t.rot*9.1)%1-0.5)*0.08);DUM.position.set(t.x-cx,t.y,t.z-cz);DUM.scale.set(sx,sy,sx);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
        const tb=pt.br?0.66+((t.rot*13.7)%1)*0.26:0.8+((t.rot*5.3)%1)*0.4;m.setColorAt(i,TC.setRGB(tb*(0.95+((t.rot*3.1)%1)*0.1),tb,tb*(0.92+((t.rot*9.7)%1)*0.12)));},false,null);});
    });});
    for(let i=pf0;i<TILES.length;i++)TILES[i].pf=FR2+120;
  }else if(nearT.length){
    firN.geos.forEach((G,v)=>{tiled(nearT.filter((t,i)=>i%3===v),G,firN.mat,(t,i,m,cx,cz)=>{
      DUM.rotation.set(0,t.rot,0);const ce=Math.max(4,Math.min(t.ch,t.H-7.5));DUM.position.set(t.x-cx,t.y+t.H-ce,t.z-cz);DUM.scale.set(t.cw/4.2,ce/12,t.cw/4.2);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
      const tb=0.62+rnd()*0.16;m.setColorAt(i,TC.setRGB(tb*(0.98+rnd()*0.1),tb*0.93,tb*(0.95+rnd()*0.1)));},false,null);});
    tiled(nearT,firN.coreG,firN.coreMat,(t,i,m,cx,cz)=>{DUM.rotation.set(0,t.rot,0);const ce=Math.max(4,Math.min(t.ch,t.H-7.5));DUM.position.set(t.x-cx,t.y+t.H-ce,t.z-cz);DUM.scale.set(t.cw/4.2,ce/12,t.cw/4.2);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);},false,null);
  }
  for(const b of bushes){   // am Hang nicht schweben: Busch auf die tiefste Bodenhoehe in seinem Umkreis setzen (max. bis zur halben Buschhoehe versenkt)
    const g0=b.y+0.1,rr=b.w*0.65;let mn=g0;
    for(let q=0;q<8;q++){const a=q*0.7854;mn=Math.min(mn,gndM(b.x+Math.cos(a)*rr,b.z+Math.sin(a)*rr));}
    b.y=Math.max(mn-0.15,g0-0.1-b.h*0.5);
  }
  tiled(bushes,foliageGeo,leafMat,(b,i,m,cx,cz)=>{
    DUM.rotation.set(0,rnd()*6.283,0);DUM.position.set(b.x-cx,b.y,b.z-cz);DUM.scale.set(b.w,b.h,b.w);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);
    const bb=0.75+rnd()*0.4;m.setColorAt(i,TC.setRGB(bb,bb*1.05,bb*0.7));
  },true,leafDepth);
  const grs=new THREE.InstancedMesh(grassGeo,grassMat,tufts.length);
  tufts.forEach((t,i)=>{
    DUM.rotation.set(0,rnd()*6.283,0);DUM.position.set(t.x,t.y,t.z);DUM.scale.set(t.w,t.h,t.w);DUM.updateMatrix();grs.setMatrixAt(i,DUM.matrix);
    grs.setColorAt(i,TC.setRGB(0.5+t.dry*0.4,0.55+t.dry*0.25,0.4+t.dry*0.08));
  });
  grs.receiveShadow=true;grs.frustumCulled=false;scene.add(grs);GRS=grs;grs.visible=quality>1;
  // Bergab: Untergrund wird wurzelig und steinig (je steiler, desto mehr), Wurzeln queren den Weg, Steine liegen drauf und daneben
  {
    const rootG=(function(){   // Wurzelstock wie im Wald: langer, geschwungener Hauptstrang, der zu den Enden duenner wird und im Boden verschwindet, mit 3-4 abzweigenden Seitenwurzeln (Laenge 1 = Hauptstrang, Radius am Ansatz 0,035)
      const pos=[],uv=[],idx=[],RD=7;
      const tube=(P,R)=>{const base=pos.length/3;let len=0;
        for(let k=0;k<P.length;k++){
          const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)];let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2];const tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl;
          let nx=ty*0-tz*1,ny=tz*0-tx*0,nz=tx*1-ty*0;{const q=Math.hypot(nx,ny,nz);if(q<1e-4){nx=0;ny=0;nz=1;}else{nx/=q;ny/=q;nz/=q;}}   // N = T x up
          const bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx;
          if(k)len+=Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1],P[k][2]-P[k-1][2]);
          for(let j=0;j<=RD;j++){const an=j/RD*6.2832,c=Math.cos(an)*R[k],sn=Math.sin(an)*R[k]*0.82;
            pos.push(P[k][0]+nx*c+bx*sn,P[k][1]+ny*c+by*sn,P[k][2]+nz*c+bz*sn);uv.push(len*5,j/RD);}
        }
        for(let k=0;k<P.length-1;k++)for(let j=0;j<RD;j++){const i0=base+k*(RD+1)+j,i1=i0+RD+1;idx.push(i0,i1,i0+1,i1,i1+1,i0+1);}
      };
      const main=[],mr=[],NS=14,my=t=>-0.045+0.07*Math.pow(Math.sin(Math.PI*t),0.7),mz=t=>0.05*Math.sin(t*4.1+0.6)+0.03*Math.sin(t*9.3);
      for(let k=0;k<=NS;k++){const t=k/NS;main.push([t-0.5,my(t),mz(t)]);mr.push(0.035*(1.15-0.7*t)*(0.55+0.45*Math.pow(Math.sin(Math.PI*Math.min(0.97,Math.max(0.03,t))),0.5))*(1+0.07*Math.sin(t*23)));}
      tube(main,mr);
      const nb=4;for(let q=0;q<nb;q++){
        const t0=0.12+q*0.2+rnd()*0.08,side=q%2?1:-1,ph=0.6+rnd()*0.5,ln=0.22+rnd()*0.22,px=t0-0.5,py=my(t0),pz=mz(t0),r0=0.035*(1.15-0.7*t0)*0.6;
        const P=[],R=[],BS=6;
        for(let k=0;k<=BS;k++){const u=k/BS;
          P.push([px+Math.cos(ph)*ln*u+0.04*Math.sin(u*4+q),py*(1-u)-0.05*u*u+0.012,pz+side*Math.sin(ph)*ln*u+0.05*Math.sin(u*3.1+q*2)*u]);
          R.push(r0*(1-0.82*u));}
        tube(P,R);
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
    })();
    const barkTex=canvasTex(256,128,(g,w,h)=>{g.fillStyle='#766a58';g.fillRect(0,0,w,h);
      for(let i=0;i<700;i++){const x=rnd()*w,y=rnd()*h,l=10+rnd()*40;g.strokeStyle='hsl('+(26+rnd()*12)+','+(8+rnd()*10)+'%,'+(26+rnd()*24)+'%)';g.lineWidth=1+rnd()*2.2;g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+(rnd()-0.5)*4);g.stroke();}   // Laengsrisse der Rinde
      for(let i=0;i<8;i++){g.fillStyle='rgba(70,95,45,'+(0.06+rnd()*0.1)+')';g.fillRect(rnd()*w,rnd()*h,3+rnd()*7,2+rnd()*3);}   // Moos
    },true);
    // Steine: gerundeter, unregelmaessiger Brocken (glatte Normalen, Beulen, abgeflachte Unterseite) mit Gesteinstextur (Koernung, Flecken, Risse, etwas Flechte)
    const mkRock=(ws,hs)=>{const g=new THREE.SphereGeometry(1,ws,hs),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const n1=Math.sin(x*2.9+y*1.7+0.5)*Math.sin(z*2.3+x*1.3+1.1),n2=Math.sin(y*5.3+z*4.1+2.0)*Math.sin(x*4.7-z*3.3),n3=Math.sin(x*9.1+z*8.3+y*7.7);
        let f=1+0.20*n1+0.09*n2+0.035*n3;const fy=y<-0.35?0.72+0.28*(y+1)/0.65:1;
        p.setXYZ(i,x*f*(1+0.10*n2),y*f*fy*0.9,z*f*(1-0.08*n1));}
      g.computeVertexNormals();return g;};
    const stoneG=mkRock(14,10),pebG=mkRock(7,5);
    if(!window.__rockTex){const rt=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#d6d2cb';g.fillRect(0,0,w,h);
        for(let i=0;i<70;i++){const x=rnd()*w,y=rnd()*h,r=14+rnd()*40,l=rnd()<0.5?-1:1,a=0.05+rnd()*0.11,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+(l>0?255:70)+','+(l>0?252:66)+','+(l>0?245:62)+','+a+')');gr.addColorStop(1,'rgba(128,128,128,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}   // grosse Flecken, Schichtung
        for(let i=0;i<2600;i++){const k=rnd(),v=k<0.5?170+rnd()*70:90+rnd()*60;g.fillStyle='rgba('+v+','+(v-2)+','+(v-6)+','+(0.25+rnd()*0.4)+')';const s=0.8+rnd()*2.2;g.fillRect(rnd()*w,rnd()*h,s,s);}   // Koernung
        g.lineCap='round';for(let i=0;i<9;i++){let x=rnd()*w,y=rnd()*h,a=rnd()*6.28;g.strokeStyle='rgba(40,38,35,'+(0.35+rnd()*0.3)+')';g.lineWidth=0.7+rnd()*1.1;g.beginPath();g.moveTo(x,y);for(let s=0;s<6;s++){a+=(rnd()-0.5)*1.0;x+=Math.cos(a)*(6+rnd()*12);y+=Math.sin(a)*(6+rnd()*12);g.lineTo(x,y);}g.stroke();}   // Risse
        for(let i=0;i<7;i++){const x=rnd()*w,y=rnd()*h,r=5+rnd()*13,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(120,140,80,0.32)');gr.addColorStop(1,'rgba(120,140,80,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}},true);   // vereinzelt Flechte
      window.__rockTex=rt;}
    // Kleinteile (Wurzeln, Steine) wachsen mit der Entfernung leicht an: sonst sind sie unter einem Pixel gross und tauchen erst kurz vor dem Rad auf
    const farGrow=(m,full)=>{m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float k_=1.0+clamp((distance(ip_,cameraPosition)-22.0)/60.0,0.0,1.0)*'+(full?'0.9':'0.5')+';\n'+(full?'transformed*=k_;':'transformed.yz*=k_;')+'\n#endif');};m.customProgramCacheKey=()=>'fg'+(full?1:0);return m;};
    const rockMat=()=>farGrow(new THREE.MeshStandardMaterial({roughness:0.93,color:(RT&&RT.isl)?0x5c5650:0xa89f94,map:window.__rockTex,bumpMap:window.__rockTex,bumpScale:2.2}),true);
    const roots=[],stones=[],edges=[],hw0=i=>HW[i]*[1,1.5,1.7][SURF[i]];
    let curI=0;{const _rp=roots.push.bind(roots);roots.push=function(o){o.i=curI;return _rp(o);};}   // Wegpunkt je Wurzel merken (fuer verlaessliches Ruetteln)
    for(let i=0;i<N;i++){curI=i;
      if(SURF[i]===0)continue;
      const dn=-GR[i];if(dn<2)continue;
      const stp=STEEP[i],pr=clamp((dn-2)/7,0,1)*(SURF[i]===1?0.85:1)*woodF(i),prS=clamp((dn-2)/7,0,1)*(SURF[i]===1?0.85:1)*Math.max(0.75,woodF(i)),h=HS[i],rx=-Math.cos(h),rz=Math.sin(h);
      if(WILD==='root'&&rnd()<Math.min(1,pr*(0.35+0.5*stp))){   // Laengswurzel: zieht sich ein paar Meter am/auf dem Weg entlang
        const hw=hw0(i),o=(rnd()*2-1)*hw*0.8,x=PX[i]+rx*o,z=PZ[i]+rz*o,rr=0.035+rnd()*0.05+stp*0.03,L=2+rnd()*3.2;
        BUMPS.push({s:i*SEG,o0:o-0.25,o1:o+0.25,a:0.25+rr*2});roots.push({x:x,y:gndM(x,z)+rr*0.4,z:z,L:L,r:rr,a:Math.atan2(-rz,rx)+Math.PI/2+(rnd()-0.5)*0.35,t:rnd()});
      }
      for(let wq=0,nw=1+(stp>0.35&&rnd()<stp*0.9?1:0)+(stp>0.7&&rnd()<0.5?1:0)+(W_ROOT>1.5&&rnd()<0.45?1:0);wq<nw;wq++)if(rnd()<Math.min(1,pr*(0.8+1.0*stp)*W_ROOT)){
        const hw=HW[i]*[1,1.5,1.7][SURF[i]]*0.9,o0=-hw*(0.7+rnd()*0.3),o1=hw*(0.7+rnd()*0.3),Lf=o1-o0,L=Lf*(0.45+rnd()*0.5),oc=rnd()<0.5?o0+L/2:o1-L/2,sk=(rnd()-0.5)*0.9;
        const x=PX[i]+rx*oc,z=PZ[i]+rz*oc;
        const rr=0.04+rnd()*0.05+stp*(0.03+rnd()*0.07);BUMPS.push({s:i*SEG,o0:o0-0.1,o1:o1+0.1,a:0.45+rnd()*0.35+rr*1.5});roots.push({x:x,y:gndM(x,z)+rr*0.4,z:z,L:L/Math.cos(sk),r:rr,a:Math.atan2(-rz,rx)+sk,t:rnd()});
        if(rnd()<0.4+0.4*stp){const x2=x+Math.sin(h)*0.5,z2=z+Math.cos(h)*0.5;roots.push({x:x2,y:gndM(x2,z2)+0.03,z:z2,L:L*0.6,r:0.025+rnd()*0.03+stp*0.05,a:Math.atan2(-rz,rx)+sk+(rnd()-0.5)*0.6,t:rnd()});}
        if(stp>0.4&&rnd()<0.55){   // Wurzelverzweigung: kurzer dicker Ast längs/schräg zum Weg
          const ob=(rnd()*2-1)*hw*0.6,x3=PX[i]+rx*ob,z3=PZ[i]+rz*ob,rb=0.04+rnd()*0.08*stp+0.03;
          roots.push({x:x3,y:gndM(x3,z3)+rb*0.4,z:z3,L:0.5+rnd()*1.1,r:rb,a:Math.atan2(-rz,rx)+Math.PI/2+(rnd()-0.5)*1.1,t:rnd()});
        }
      }
      if(rnd()<pr*(0.55+1.0*stp)*W_ROOT){   // duenne Wurzelstraenge und ab und zu eine dicke Wurzel zusaetzlich zu den Querwurzeln
        const hw=hw0(i);
        for(let q=0,nq=1+(rnd()*3|0)+Math.round(stp*2);q<nq;q++){const o=(rnd()*2-1)*hw*1.15,x=PX[i]+rx*o,z=PZ[i]+rz*o,rr=0.010+rnd()*0.02;roots.push({x:x,y:gndM(x,z)+rr*0.3,z:z,L:0.7+rnd()*1.9,r:rr,a:Math.atan2(-rz,rx)+(rnd()-0.5)*2.6,t:rnd()});}
        if(rnd()<0.2+0.55*stp){const o=(rnd()*2-1)*hw*0.8,x=PX[i]+rx*o,z=PZ[i]+rz*o,rr=0.075+rnd()*0.07+stp*0.07;BUMPS.push({s:i*SEG,o0:o-0.9,o1:o+0.9,a:0.55+rnd()*0.3});roots.push({x:x,y:gndM(x,z)+rr*0.35,z:z,L:1.0+rnd()*1.5,r:rr,a:Math.atan2(-rz,rx)+(rnd()-0.5)*1.0,t:rnd()});}
      }
      if(dn>=3.5&&rnd()<0.012*Math.min(1,dn/10)*(1+2.5*stp)*W_STONE){   // Absprungstein: schraege, halb eingegrabene Felsplatte, die wie eine kleine Rampe nach oben zeigt
        const hw=hw0(i),o=(rnd()*2-1)*hw*0.55,x=PX[i]+rx*o,z=PZ[i]+rz*o,w=0.4+rnd()*0.4+stp*0.25,hh=0.12+rnd()*0.1+stp*0.08;
        BUMPS.push({s:i*SEG,o0:o-w-0.1,o1:o+w+0.1,a:0.6+rnd()*0.3,q:1});
        stones.push({x:x,y:gndM(x,z)+hh*(-0.1+rnd()*0.2),z:z,w:w,hh:hh,zl:0.7+rnd()*0.5,t:0.55+rnd()*0.4,k:{p:Math.atan(dn/100)-(0.28+rnd()*0.2),y:h,r:(rnd()-0.5)*0.2}});
      }
      if(SURF[i]>=1&&dn>=5&&(FEAT.length===0||i*SEG-FEAT[FEAT.length-1].s>(FEAT[FEAT.length-1].k==='j'?120:22))){   // Abfahrten: Kanten, kleine Drops und ab und zu ein Sprung
        const kv=Math.abs(KV[i]),r=rnd(),pd=Math.min(1,dn/12);
        const t1=TABS.length===0&&SURF[i]>=1&&dn>=6&&dn<=22&&kv<0.05;   // erste Table gleich am ersten Downhill (Testpunkt)
        if(((kv<0.03&&SURF[i]>=1&&dn<=18&&dn>=3.5&&r<0.085*pd&&(TABS.length===0||i*SEG-TABS[TABS.length-1].s0>150))||t1)&&i*SEG>40){const K=TABS.length>0&&rnd()<0.45,H=(K?0.5:0.65)+rnd()*0.15,s0=i*SEG;TABS.push({s0:s0,H:H,K:K,L:K?3.8:10.2});FEAT.push({s:s0+(K?3.2:6.0),k:'j',a:1});}   // Table: Anfahrt, Plateau, Landung
        else if(r<(0.012*pd+0.004)*(1+1.2*stp)){const big=rnd()<0.3,a=big?1.5+rnd()*0.8:0.7+rnd()*0.6;FEAT.push({s:i*SEG,k:'e',a:a});   // Kante/Drop: quer liegende Steinplatte oder Absatz
          const hh=HS[i],ox=(rnd()-0.5)*hw0(i)*0.5,x=PX[i]-Math.cos(hh)*ox,z=PZ[i]+Math.sin(hh)*ox;edges.push({x:x,y:gndM(x,z),z:z,h:hh,w:big?1.3:0.8});}
      }
      const ns=Math.round(prS*(3+rnd()*6)*(1+2.4*stp)*W_STONE);   // rote (steile) Abschnitte: deutlich mehr und groessere Steine
      if(stp>0.3&&rnd()<0.45*stp*W_STONE){   // Steinfeld: einzelne grosse Brocken in steilen Abfahrten
        const hw=hw0(i),o=(rnd()*2-1)*hw*0.85,x=PX[i]+rx*o,z=PZ[i]+rz*o,w=0.2+rnd()*0.32,hh=w*(0.45+rnd()*0.35);
        BUMPS.push({s:i*SEG,o0:o-w-0.2,o1:o+w+0.2,a:0.5+w*1.3,q:1});stones.push({x:x,y:gndM(x,z)+hh*(-0.25+rnd()*0.25),z:z,w:w,hh:hh,t:rnd()});
      }
      for(let k=0;k<ns;k++){
        const hw=HW[i]*[1,1.5,1.7][SURF[i]],o=(rnd()*2-1)*hw*(rnd()<0.7?0.95:1.6),x=PX[i]+rx*o+Math.sin(h)*(rnd()-0.5)*SEG,z=PZ[i]+rz*o+Math.cos(h)*(rnd()-0.5)*SEG;
        const w=0.05+Math.pow(rnd(),2.2)*0.17*(1+1.7*stp);
        if(w>0.07)BUMPS.push({s:i*SEG+(rnd()-0.5)*SEG*0.8,o0:o-0.3-w,o1:o+0.3+w,a:Math.min(0.6,0.15+w*3.6),q:w>=0.11?1:0});
        const hh=w*(0.35+rnd()*0.3);stones.push({x:x,y:gndM(x,z)+hh*(-0.4+rnd()*0.38),z:z,w:w*(0.8+rnd()*0.6),hh:hh,t:rnd()});   // etwa zur Haelfte im Boden eingegraben
        if(w>0.11&&rnd()<0.6){for(let q=0;q<1+(rnd()*2|0);q++){const ax=x+(rnd()-0.5)*0.5,az=z+(rnd()-0.5)*0.5,w2=w*(0.3+rnd()*0.4),h2=w2*(0.4+rnd()*0.3);stones.push({x:ax,y:gndM(ax,az)+h2*(-0.4+rnd()*0.3),z:az,w:w2,hh:h2,t:rnd()});}}   // kleine Begleitsteine
      }
    }
    if(DVL){   // Davos (Choerbschhorn, Alps Epic): ueber ca. 1750 m steiniger Hochgebirgsboden, einzelne Felsbloecke neben dem Weg
      for(let i=3;i<N-2;i+=2){const el=NHN0+PY[i];if(el<1750)continue;const k=sstep(1750,2250,el),h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),nb=rnd()<0.97*k?(IOSX?2+(rnd()*3|0):(5+(rnd()*8|0))*(STW&&el>2500?2:1)):0;   // iPhone/iPad: Speichergrenze, deutlich weniger Felsbrocken
        for(let q=0;q<nb;q++){const o=(HW[i]+0.9+Math.pow(rnd(),1.3)*42)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o,w=0.25+Math.pow(rnd(),1.8)*1.7,hh=w*(0.5+rnd()*0.4);
          if(!clearOf(x,z,0.2))continue;stones.push({x:x,y:gndM(x,z)+hh*(-0.3+rnd()*0.25),z:z,w:w,hh:hh,t:rnd()});}}}
    roots.forEach(r=>{if(r.r<0.05||r.i===undefined)return;   // dicke Wurzeln poltern verlaesslich: Stoss an der Stelle der Wurzel, quer zur Fahrtrichtung gemessen
      const i=r.i,h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),o=(r.x-PX[i])*rx+(r.z-PZ[i])*rz,dl=Math.cos(r.a)*rx-Math.sin(r.a)*rz,ex=Math.abs(r.L*0.5*dl)+r.r*1.5+0.1;
      BUMPS.push({s:i*SEG+(Math.random()-0.5)*0.4,o0:o-ex,o1:o+ex,a:Math.min(0.3,0.1+r.r*1.2)});});
    if(RT&&RT.isl)roots.length=0;   // Island: keine Baumwurzeln, nur Steine
    const rm=new THREE.InstancedMesh(rootG,farGrow(new THREE.MeshStandardMaterial({roughness:1,color:0xffffff,map:barkTex,bumpMap:barkTex,bumpScale:2.5,side:THREE.DoubleSide}),false),Math.max(1,roots.length));rm.count=roots.length;
    roots.forEach((r,i)=>{const dxr=Math.cos(r.a)*r.L*0.5,dzr=-Math.sin(r.a)*r.L*0.5,y0=gndM(r.x-dxr,r.z-dzr),y1=gndM(r.x+dxr,r.z+dzr),th=Math.min(r.r,0.095),sw=Math.max(0.7,Math.min(1.5,r.L*0.7+th*3));   // Wurzel folgt dem Hang; Staerke haengt an der Laenge (dick = lang, wie im Wald)
      DUM.rotation.order='YZX';DUM.rotation.set(0,r.a,Math.atan2(y1-y0,Math.max(0.5,r.L))*0.95);DUM.position.set(r.x,(y0+y1)/2-sw*0.02,r.z);DUM.scale.set(sw,sw*0.5,(i&1)?-sw:sw);DUM.updateMatrix();DUM.rotation.order='XYZ';rm.setMatrixAt(i,DUM.matrix);rm.setColorAt(i,TC.setRGB(0.34+r.t*0.13,0.29+r.t*0.11,0.24+r.t*0.09));});   // weniger Rotstich: graubraune Rinde
    rm.castShadow=false;rm.receiveShadow=true;rm.frustumCulled=false;scene.add(rm);
    if(RT&&RT.isl){for(let i=stones.length-1;i>=0;i--){if(i%3)stones.splice(i,1);else{const r=stones[i];r.w*=0.5;r.hh*=0.5;}}}   // Island: wenige, kleine Steine (keine dicken Waldfindlinge)
    const sm=new THREE.InstancedMesh(stoneG,rockMat(),Math.max(1,stones.length));sm.count=stones.length;
    stones.forEach((r,i)=>{if(r.k){DUM.rotation.order='YXZ';DUM.rotation.set(r.k.p,r.k.y,r.k.r);}else{DUM.rotation.order='XYZ';DUM.rotation.set((rnd()-0.5)*0.5,rnd()*6.283,(rnd()-0.5)*0.5);}DUM.position.set(r.x,r.y,r.z);DUM.scale.set(r.w,r.hh,r.zl||r.w*(0.6+rnd()*0.6));DUM.updateMatrix();sm.setMatrixAt(i,DUM.matrix);const q=(r.t*977)%1,c=0.12+Math.pow(r.t,1.3)*0.34;DUM.rotation.order='XYZ';sm.setColorAt(i,r.k?TC.setRGB(0.2+r.t*0.1,0.16+r.t*0.08,0.12+r.t*0.06):q<0.3?TC.setRGB(c*0.97,c*0.98,c*1.04):q<0.55?TC.setRGB(c*1.03,c*1.0,c*0.96):TC.setRGB(c,c,c));});   // Steine grau, jeder in einem anderen Grauton
    sm.castShadow=true;sm.receiveShadow=true;sm.frustumCulled=false;scene.add(sm);
    if(UGL){   // Realistische Untergruende: Wurzelboden auf Trails, Schotter auf Forstwegen und steilen Abfahrten, Felsbrocken daneben (nur in Fahrnaehe sichtbar)
      const UP=new THREE.Vector3(0,1,0),QN=new THREE.Quaternion(),QY=new THREE.Quaternion(),NV=new THREE.Vector3(),ONE=new THREE.Vector3(),UC=new THREE.Color();
      const vars=[];const mk=(list,max)=>list.slice(0,max).map(v=>{const o={g:v.g,m:v.m,k:v.k,pl:[]};vars.push(o);return o;});
      const VR=[],VG=[],VS=mk(UGL.gs,IOSX?5:8);
      const put=(V,x,z,yoff,yaw,sc,col)=>{
        const y0=gndM(x,z),gx=gndM(x+0.5,z)-y0,gz=gndM(x,z+0.5)-y0;NV.set(-gx/0.5,1,-gz/0.5).normalize();
        QN.setFromUnitVectors(UP,NV);QY.setFromAxisAngle(UP,yaw);QN.multiply(QY);
        const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y0+yoff,z),QN.clone(),ONE.set(sc,sc,sc));
        V.pl.push({s:0,m:m,c:col.clone()});return V.pl[V.pl.length-1];
      };
      if(VR.length)rm.visible=false;   // alte Strichwurzeln aus; die Querbuckel (BUMPS) bleiben fuers Ruetteln
      if(VS.length&&!DVL){   // alte weisse Brocken (nicht die Absprungplatten) durch Scan-Felsen ersetzen
        const Z0=new THREE.Matrix4().makeScale(0,0,0);
        stones.forEach((r,q)=>{if(r.k||r.w<0.09)return;sm.setMatrixAt(q,Z0);
          const V=VS[(rnd()*VS.length)|0],bb=V.g.boundingBox,dim=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),b=0.72+rnd()*0.2;
          const e=put(V,r.x,r.z,r.y-gndM(r.x,r.z)-0.01,rnd()*6.283,Math.min(1.5,r.w*2*0.95)/dim,UC.setRGB(b*0.82,b*0.75,b*0.67));e.s=-1;e.x=r.x;e.z=r.z;});
        sm.instanceMatrix.needsUpdate=true;
      }
      let nR=0,nG=0,nS=0,nE=0,nT=60+rnd()*60;
      for(let i=0;i<N;i++){
        if(SURF[i]===0)continue;
        const s=i*SEG,dn=Math.max(0,-GR[i]),stp=STEEP[i],h=HS[i],rx=-Math.cos(h),rz=Math.sin(h);
        if(SURF[i]===2&&!(RT&&RT.isl)&&s>=nR&&VR.length){
          const V=VR[(rnd()*VR.length)|0],o=(rnd()-0.5)*HW[i]*0.7,x=PX[i]+rx*o,z=PZ[i]+rz*o,sc=0.6+rnd()*0.25,b=0.82+rnd()*0.2;
          const e=put(V,x,z,0.02,h+(rnd()<0.5?0:Math.PI)+(rnd()-0.5)*0.5,sc,UC.setRGB(b*0.98,b*0.7,b*0.48));e.s=s;
          nR=s+4.5+rnd()*3.5;
        }
        if(SURF[i]===1&&s>=nG&&VG.length){
          const V=VG[(rnd()*VG.length)|0],o=(rnd()-0.5)*HW[i]*0.5,x=PX[i]+rx*o,z=PZ[i]+rz*o,sc=0.72+rnd()*0.3,b=0.8+rnd()*0.16;
          const e=put(V,x,z,-0.045,rnd()*6.283,sc,UC.setRGB(b*0.95,b*0.88,b*0.8));e.s=s;
          nG=s+(SURF[i]===1?12+rnd()*7:9+rnd()*6)*(PRET[i]?0.85:1);
        }
        if(SURF[i]===1&&s>=nE&&VS.length){   // Schotterweg: dickere Brocken, die halb eingegraben aus dem Schotter ragen (auch auf Flachstuecken)
          for(let q=0,n=1+(rnd()<0.45?1:0);q<n;q++){
            const V=VS[(rnd()*VS.length)|0],bb=V.g.boundingBox,dim=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),tw=0.28+Math.pow(rnd(),1.6)*0.5,sc=tw/dim;
            const o=(rnd()*2-1)*HW[i]*0.9,x=PX[i]+rx*o+Math.sin(h)*(rnd()-0.5)*SEG,z=PZ[i]+rz*o+Math.cos(h)*(rnd()-0.5)*SEG,b=0.74+rnd()*0.2;
            const e=put(V,x,z,-0.2*tw,rnd()*6.283,sc,UC.setRGB(b*0.82,b*0.75,b*0.67));e.s=s;
            if(tw>0.3)BUMPS.push({s:s,o0:o-tw*0.5-0.3,o1:o+tw*0.5+0.3,a:0.2+tw*0.9,q:1});
          }
          nE=s+(7+rnd()*9)*(PRET[i]?0.9:1);
        }
        if(SURF[i]>=1&&dn>=3.5&&s>=nS&&VS.length){
          const n=1+(rnd()<0.4?1:0);
          for(let q=0;q<n;q++){
            const V=VS[(rnd()*VS.length)|0],bb=V.g.boundingBox,dim=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),tw=(0.32+rnd()*0.5)*(1+0.5*stp),sc=tw/dim;
            const o=(rnd()<0.5?-1:1)*HW[i]*(0.45+rnd()*0.9),x=PX[i]+rx*o+Math.sin(h)*(rnd()-0.5)*SEG,z=PZ[i]+rz*o+Math.cos(h)*(rnd()-0.5)*SEG,b=0.75+rnd()*0.2;
            const e=put(V,x,z,-0.03*sc/0.5,rnd()*6.283,sc,UC.setRGB(b*0.82,b*0.75,b*0.67));e.s=s;
            if(tw>0.3)BUMPS.push({s:s,o0:o-tw*0.5-0.3,o1:o+tw*0.5+0.3,a:0.2+tw*0.9,q:1});
          }
          nS=s+(5+rnd()*7)/Math.min(1.6,W_STONE+0.5);
        }
        if(VS.length&&SURF[i]>=1&&stp>=0.55&&dn>=8&&s>=nT){   // Felsstufe: Reihe aus grossen Scan-Felsen quer ueber dem Weg, dazwischen Luecken (Fahrer sucht die Linie)
          const w=HW[i]*(SURF[i]===2?1.9:1.5)+0.6,n=4+((rnd()*3)|0),gap=(rnd()*n)|0;
          for(let q=0;q<n;q++){if(q===gap)continue;
            const V=VS[(rnd()*VS.length)|0],bb=V.g.boundingBox,dim=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),tw=0.55+rnd()*0.4,sc=tw/dim;
            const o=-w/2+(q+0.5)*w/n+(rnd()-0.5)*0.2,x=PX[i]+rx*o+Math.sin(h)*(rnd()-0.5)*0.7,z=PZ[i]+rz*o+Math.cos(h)*(rnd()-0.5)*0.7,b=0.8+rnd()*0.2;
            const e=put(V,x,z,-0.3*tw,rnd()*6.283,sc,UC.setRGB(b*0.68,b*0.62,b*0.55));e.s=s;
            BUMPS.push({s:s,o0:o-tw*0.5-0.3,o1:o+tw*0.5+0.3,a:0.3+tw*0.8,q:1});
          }
          nT=s+110+rnd()*180;
        }
      }
      const IM=vars.map(v=>{const im=new THREE.InstancedMesh(v.g,v.m,Math.max(1,Math.min(v.pl.length,IOSX?90:260)));im.count=0;im.frustumCulled=false;im.receiveShadow=true;im.castShadow=false;im.setColorAt(0,UC.setRGB(1,1,1));scene.add(im);return im;});
      const upd=()=>{
        let p=0;try{p=st.pos||0;}catch(e){return;}
        const s0=p-40,s1=p+(IOSX?110:140),ri=Math.max(0,Math.min(N-1,Math.floor(p/SEG))),cx0=PX[ri],cz0=PZ[ri],D2=IOSX?6400:14400;
        vars.forEach((v,k)=>{const im=IM[k],cap=im.instanceMatrix.count;let c=0;
          for(let q=0;q<v.pl.length&&c<cap;q++){const e=v.pl[q];if(e.s<0){const dx=e.x-cx0,dz=e.z-cz0;if(dx*dx+dz*dz>D2)continue;}else if(e.s<s0||e.s>s1)continue;im.setMatrixAt(c,e.m);im.setColorAt(c,e.c);c++;}
          im.count=c;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;});
      };
      upd();setInterval(upd,350);
    }
    {   // Feingut auf und neben dem Weg: kleine Steine, Tannennadeln, Zweige, Zapfen (ueberall, wo der Untergrund Erde/Waldweg ist)
      const pebs=[],ndl=[],twg=[],cns=[],conifer=(SPEC==='fir'||CAN);
      for(let i=0;i<N;i++){
        if(SURF[i]===0)continue;
        const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),hw=hw0(i),dn=Math.max(0,-GR[i]),fd=forestD(PX[i],PZ[i]),at=()=>{const o=(rnd()*2-1)*hw*(rnd()<0.75?1.1:1.9),al=(rnd()-0.5)*SEG;return [PX[i]+rx*o+Math.sin(h)*al,PZ[i]+rz*o+Math.cos(h)*al];};
        const np=Math.round((2+dn*0.9)*(0.6+rnd()*0.8)*(SURF[i]>=2?1.3:1)*(0.6+0.4*W_STONE));
        for(let k=0;k<np;k++){const q=at(),w=0.012+Math.pow(rnd(),2)*0.03;pebs.push({x:q[0],y:gndM(q[0],q[1])+w*(-0.2+rnd()*0.3),z:q[1],w:w,t:rnd()});}
        if(fd>0.25&&woodF(i)>0.3){
          for(let k=0,n=2+(rnd()*3|0);k<n;k++){const q=at();ndl.push({x:q[0],z:q[1],s:0.25+rnd()*0.5,r:rnd()*6.283,t:rnd()});}
          if(rnd()<0.8)for(let k=0,n=1+(rnd()*2|0);k<n;k++){const q=at();twg.push({x:q[0],z:q[1],L:0.15+Math.pow(rnd(),1.5)*0.7,r:0.005+rnd()*0.01,a:rnd()*6.283,t:rnd()});}
          if(rnd()<(conifer?0.35:0.08)){const q=at();cns.push({x:q[0],z:q[1],s:0.035+rnd()*0.03,a:rnd()*6.283});}
        }
      }
      const pm=new THREE.InstancedMesh(pebG,rockMat(),Math.max(1,pebs.length));pm.count=pebs.length;
      pebs.forEach((r,i)=>{DUM.rotation.set(rnd()*6.283,rnd()*6.283,rnd()*6.283);DUM.position.set(r.x,r.y,r.z);DUM.scale.set(r.w,r.w*(0.55+rnd()*0.3),r.w*(0.8+rnd()*0.4));DUM.updateMatrix();pm.setMatrixAt(i,DUM.matrix);const c=0.13+r.t*0.3,q=(r.t*613)%1;pm.setColorAt(i,q<0.35?TC.setRGB(c*1.03,c*1.0,c*0.96):TC.setRGB(c,c,c*1.02));});
      pm.receiveShadow=true;pm.frustumCulled=false;scene.add(pm);
      const nt=canvasTex(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<150;i++){const x=rnd()*w,y=rnd()*h,a=rnd()*3.14,l=5+rnd()*8;g.strokeStyle='hsl('+(22+rnd()*14)+','+(35+rnd()*25)+'%,'+(22+rnd()*22)+'%)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}},true);
      const ng=new THREE.PlaneGeometry(1,1);ng.rotateX(-Math.PI/2);
      const nm=new THREE.InstancedMesh(ng,growMat(new THREE.MeshLambertMaterial({map:nt,alphaTest:0.35,side:THREE.DoubleSide}),2.4),Math.max(1,ndl.length));nm.count=ndl.length;
      const up=new THREE.Vector3(0,1,0),qn=new THREE.Quaternion(),qy=new THREE.Quaternion(),nv=new THREE.Vector3();
      ndl.forEach((r,i)=>{const y0=gndM(r.x,r.z),gx=gndM(r.x+0.4,r.z)-y0,gz=gndM(r.x,r.z+0.4)-y0;nv.set(-gx/0.4,1,-gz/0.4).normalize();qn.setFromUnitVectors(up,nv);qy.setFromAxisAngle(up,r.r);DUM.quaternion.copy(qn).multiply(qy);DUM.position.set(r.x,y0+0.014,r.z);DUM.scale.set(r.s,1,r.s*(0.7+rnd()*0.5));DUM.updateMatrix();nm.setMatrixAt(i,DUM.matrix);const k=0.7+r.t*0.6;nm.setColorAt(i,TC.setRGB(k,k*0.95,k*0.9));});
      nm.receiveShadow=true;nm.frustumCulled=false;scene.add(nm);
      const tg=new THREE.CylinderGeometry(1,0.7,1,5);tg.rotateZ(Math.PI/2);
      const tw=new THREE.InstancedMesh(tg,new THREE.MeshStandardMaterial({roughness:1,color:0xffffff}),Math.max(1,twg.length));tw.count=twg.length;
      twg.forEach((r,i)=>{DUM.rotation.set(0,r.a,(rnd()-0.5)*0.15);DUM.position.set(r.x,gndM(r.x,r.z)+r.r*0.6,r.z);DUM.scale.set(r.L,r.r,r.r);DUM.updateMatrix();tw.setMatrixAt(i,DUM.matrix);const k=0.18+r.t*0.22;tw.setColorAt(i,TC.setRGB(k*1.2,k*0.9,k*0.65));});
      tw.receiveShadow=true;tw.frustumCulled=false;scene.add(tw);
      const cg=new THREE.SphereGeometry(1,6,5),cm=new THREE.InstancedMesh(cg,new THREE.MeshStandardMaterial({roughness:1,color:0x4a3322,flatShading:true}),Math.max(1,cns.length));cm.count=cns.length;
      cns.forEach((r,i)=>{DUM.rotation.set(0,r.a,(rnd()-0.5)*0.6);DUM.position.set(r.x,gndM(r.x,r.z)+r.s*0.4,r.z);DUM.scale.set(r.s*1.6,r.s,r.s);DUM.updateMatrix();cm.setMatrixAt(i,DUM.matrix);});
      cm.receiveShadow=true;cm.frustumCulled=false;scene.add(cm);
      window.__rs=window.__rs||{};window.__rs.fine={pebbles:pebs.length,needles:ndl.length,twigs:twg.length,cones:cns.length};
    }
    BUMPS.sort((a,b)=>a.s-b.s);FEAT.sort((a,b)=>a.s-b.s);
    {   // Rinnsale: bei Starkregen und Gewitter laeuft Wasser in duennen, schlaengelnden Rinnen den Weg bergab (nur Erde/Schotter, ab ca. 3,5 % Gefaelle)
      const P=[],U=[],I=[];let vi=0,v0=0;
      for(let i=0;i<N-2;){
        if(!(SURF[i]>=1&&-GR[i]>3.5)){i++;continue;}
        let j=i;while(j<N-2&&SURF[j]>=1&&-GR[j]>3.0)j++;
        // selten: nur wenige lange Gefaelleabschnitte bekommen ueberhaupt ein Rinnsal, dort 1-2 kurze, unregelmaessige Stuecke mit Luecken
        if(j-i>=20&&rnd()<0.3&&P.length<7*2*30*3){for(let pc=0,np=1+(rnd()<0.4?1:0);pc<np;pc++){
          const L=10+Math.floor(rnd()*17),i0=i+Math.floor(rnd()*Math.max(1,j-i-L)),i1=Math.min(j-1,i0+L);if(i1-i0<6)continue;
          const ph=rnd()*6.28,ph2=rnd()*6.28,ph3=rnd()*6.28,base=(rnd()<0.5?-1:1)*(0.1+rnd()*0.5)*HW[i0],wd=0.05+rnd()*0.07;v0=rnd()*10;
          for(let k=i0;k<=i1;k++){const h=HS[k],rx=-Math.cos(h),rz=Math.sin(h),t=(k-i0)/(i1-i0),
              o=base+Math.sin(k*0.11+ph)*0.42+Math.sin(k*0.29+ph2)*0.2+Math.sin(k*0.83+ph3)*0.07,   // schlaengelt und sucht sich seinen Weg
              ed=Math.pow(Math.sin(Math.PI*t),0.7),w=wd*ed*(0.45+0.75*Math.abs(Math.sin(k*0.23+ph2))+0.25*Math.sin(k*0.9+ph));   // laeuft duenn aus, mal breiter, mal schmal
            [-1,1].forEach(q=>{const x=PX[k]+rx*(o+q*w),z=PZ[k]+rz*(o+q*w);P.push(x,gndM(x,z)+0.025,z);U.push((q+1)/2,v0/1.5);});
            if(k<i1){const b=vi;I.push(b,b+2,b+1,b+1,b+2,b+3);}
            vi+=2;v0+=SEG;}}}
        i=j;}
      if(P.length){
        // Wasser auf Erde: dunkler, nasser Rand mit weichem Auslaufen, in der Mitte ein schmaler, himmelsgrauer Schimmer mit wandernden Glanzlichtern
        const rt=canvasTex(64,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let y=0;y<h;y++){const n=0.5+0.5*Math.sin(y*0.17)*Math.sin(y*0.071+1.3),gl=Math.pow(Math.max(0,Math.sin(y*0.43)*Math.sin(y*0.19+0.7)),3);for(let x=0;x<w;x++){const u=Math.abs(x/(w-1)*2-1),e=Math.exp(-u*u*3.2),core=Math.exp(-u*u*14)*(0.35+0.65*n);
              const r=64+core*95+gl*core*70,gg=56+core*104+gl*core*70,bb=46+core*112+gl*core*75,al=Math.min(0.85,e*(0.55+0.3*n));g.fillStyle='rgba('+(r|0)+','+(gg|0)+','+(bb|0)+','+al.toFixed(3)+')';g.fillRect(x,y,1,1);}}},true);
        const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));rg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));rg.setIndex(I);rg.computeVertexNormals();
        const rmat=new THREE.MeshStandardMaterial({map:rt,color:0xffffff,roughness:0.06,metalness:0,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5,side:THREE.DoubleSide});
        const rv=new THREE.Mesh(rg,rmat);rv.visible=false;rv.frustumCulled=false;rv.renderOrder=3;rv.receiveShadow=false;scene.add(rv);
        window.__riv={m:rv,mat:rmat,tex:rt,k:0};}
    }
    if(TABS.length){   // Tables als Erdhuegel mit Rampe, Plateau und Landung
      const P=[],U=[],I=[],CT=[],S={};let vi=0;
      TABS.forEach(t=>{const n=Math.round((t.L+0.2)/0.4);
        for(let k=0;k<=n;k++){const ss=t.s0+k*0.4,hh=tabH(ss);sample(ss,S);const ii=Math.min(N-1,Math.floor(ss/SEG)),hw=Math.max(1.1,Math.min(1.5,HW[ii]*0.9))*(1+0.16*Math.sin(ss*1.7+t.s0)+0.1*Math.sin(ss*4.1)),rx=-Math.cos(S.h),rz=Math.sin(S.h),hv=1+0.09*Math.sin(ss*2.3+t.s0*0.7)+0.05*Math.sin(ss*6.1),wl=1.5+0.5*Math.sin(ss*1.3+1.0),wr=1.5+0.5*Math.sin(ss*1.1+4.0);
          [[-(hw+wl),0],[-hw*0.8,0.78],[-hw*0.35,1],[hw*0.35,1],[hw*0.8,0.78],[hw+wr,0]].forEach(q=>{const cw=0.28*Math.sin(ss*0.8+t.s0)+(q[1]?0:0.15*Math.sin(ss*2.9)),x=S.x+rx*(q[0]+cw),z=S.z+rz*(q[0]+cw);const nz2=(Math.sin(x*7.3+z*5.1)*0.5+Math.sin(x*13.7-z*9.3)*0.5)*0.035;P.push(x,gndM(x,z)+(q[1]?hh*hv*q[1]+0.02+nz2:-0.04),z);U.push((q[0]/(2*(hw+1.6))+1)/2,ss/5);const sh2=0.62+0.1*Math.sin(x*3.1+z*2.7);CT.push(sh2,sh2*0.93,sh2*0.86);});
          if(k<n){const b0=vi;for(let c=0;c<5;c++){I.push(b0+c,b0+c+6,b0+c+1,b0+c+1,b0+c+6,b0+c+7);}}
          vi+=6;}
      });
      const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));tg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));tg.setAttribute('color',new THREE.Float32BufferAttribute(CT,3));tg.setIndex(I);tg.computeVertexNormals();
      const tmM=new THREE.MeshStandardMaterial({vertexColors:true,map:texDirt,roughness:1,side:THREE.DoubleSide});applyPhoto(tmM,'forest_ground_04',1,1.6,{arm:true,color:new THREE.Color(1.25,1.2,1.15),onDiffuse:()=>wetApply()});wetReg(tmM,new THREE.Color(1.25,1.2,1.15));   // gleicher Belag wie der Trail
      const tm2=new THREE.Mesh(tg,tmM);tm2.receiveShadow=true;tm2.castShadow=false;tm2.frustumCulled=false;scene.add(tm2);
    }
    if(edges.length){const em=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:1,color:0x6a5642,map:texDirt}),edges.length);   // Steinplatte/Absatz quer zum Weg
      edges.forEach((e,i)=>{DUM.rotation.set((rnd()-0.5)*0.12,e.h+Math.PI/2+(rnd()-0.5)*0.4,(rnd()-0.5)*0.12);DUM.position.set(e.x,e.y+0.02,e.z);DUM.scale.set(0.5+rnd()*0.3,0.09+rnd()*0.07,e.w);DUM.updateMatrix();em.setMatrixAt(i,DUM.matrix);});em.receiveShadow=true;em.castShadow=true;em.frustumCulled=false;scene.add(em);}
    window.__rs=Object.assign(window.__rs||{},{roots:roots.length,stones:stones.length});
  }
  // Pfuetzen (spiegeln den Himmel) und Herbstlaub auf/neben dem Weg
  {
    const hwOf=i=>HW[i]*[1,1.5,1.7][SURF[i]];
    const pud=[],leaves=[],pudW=[];
    const pgH=(x,z)=>Math.max(gnd(x,z),gndM(x,z))+0.05;   // Hoehe wie das 4-m-Bodennetz sie zeigt (sonst steckt die Pfuetze auf gewoelbtem Boden darunter und erscheint erst direkt vor dem Rad)
    for(let i=2;i<N-2;i++){
      const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),hw=hwOf(i),dirt=SURF[i]>0;
      if(dirt&&Math.abs(GR[i])<3&&rnd()<0.06){
        const o=(rnd()*2-1)*hw*0.55,x=PX[i]+rx*o,z=PZ[i]+rz*o,a=0.9+rnd()*1.6;
        pud.push({x:x,y:pgH(x,z),z:z,a:a,b:a*(0.35+rnd()*0.4),r:-h+(rnd()-0.5)*0.5});
      }
      const gaP=Math.abs(GR[i]),stF=gaP<3?1:(gaP<8?(8-gaP)/5*0.5:0);   // je steiler, desto weniger Pfuetzen (am Hang bleibt kein Wasser stehen); steile Abfahrten ganz ohne
      if(rnd()<(dirt?0.24:0.025)*stF){   // Regenpfuetzen: nur bei Regen sichtbar, auf flachen und leicht geneigten Stuecken
        const o=(rnd()*2-1)*hw*0.6,x=PX[i]+rx*o,z=PZ[i]+rz*o,a=(0.8+rnd()*1.8)*(Math.abs(GR[i])>=3?0.75:1);
        pudW.push({x:x,y:pgH(x,z),z:z,a:a,b:a*(0.4+rnd()*0.4),r:-h+(rnd()-0.5)*0.5,m:dirt&&rnd()<0.7?1:0,w:1});
      }
      const nl=(RT&&RT.isl)?0:(dirt?7:3);   // Island: kein Laub
      for(let k=0;k<nl;k++){
        const o=(rnd()<0.6?(rnd()<0.5?-1:1)*(hw*(0.7+rnd()*1.6)):(rnd()*2-1)*hw*1.1),al=(rnd()-0.5)*SEG;
        const x=PX[i]+rx*o+Math.sin(h)*al,z=PZ[i]+rz*o+Math.cos(h)*al;
        leaves.push({x:x,y:0,z:z,s:0.09+Math.pow(rnd(),1.6)*0.28,r:rnd()*6.283,t:rnd()});
      }
    }
    pud.forEach(q=>{const k=Math.floor(q.x/8)+','+Math.floor(q.z/8);(PUDH[k]||(PUDH[k]=[])).push(q);});
    // Pfuetzen: unregelmaessige, weich auslaufende Form; dunkel, Spiegelung entsteht durch den Fresnel-Effekt (flacher Blick = mehr Himmel)
    const blob=(soft)=>canvasTex(128,128,(g,w,h)=>{
      g.fillStyle='#000';g.fillRect(0,0,w,h);
      const ph=[rnd()*6.28,rnd()*6.28,rnd()*6.28,rnd()*6.28];
      for(let k=0;k<soft;k++){
        const sc=1-k*(0.42/soft),al=1/soft*(k===0?1.2:1.15);
        g.fillStyle='rgba(255,255,255,'+Math.min(1,al).toFixed(3)+')';g.beginPath();
        for(let q=0;q<=64;q++){const t=q/64*6.2832,r=sc*(0.62+0.09*Math.sin(2*t+ph[0])+0.07*Math.sin(3*t+ph[1])+0.05*Math.sin(5*t+ph[2])+0.03*Math.sin(8*t+ph[3]))*w*0.5;
          const x=w/2+Math.cos(t)*r,y=h/2+Math.sin(t)*r;q?g.lineTo(x,y):g.moveTo(x,y);}
        g.closePath();g.fill();
      }
    });
    const pg2=new THREE.PlaneGeometry(2,2);pg2.rotateX(-Math.PI/2);
    const mudT=blob(7),watT=blob(5);mudT.encoding=watT.encoding=THREE.LinearEncoding;
    const mudM=new THREE.MeshStandardMaterial({color:0x2a2017,roughness:0.6,alphaMap:mudT,transparent:true,opacity:0.7,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
    const watM=new THREE.MeshStandardMaterial({color:0x1f1c18,roughness:0.015,metalness:0.0,alphaMap:watT,transparent:true,opacity:0.93,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-7,polygonOffsetUnits:-7});
    watM.envMapIntensity=2.4;watM.userData.keepEnv=true;window.__pudM=watM;if(typeof NIGHT!=='undefined'&&NIGHT){watM.roughness=0.1;watM.color.setHex(0x2c3340);watM.emissive.setHex(0x101a2c);watM.envMapIntensity=4.2;watM.opacity=0.97;}
    const mud=new THREE.InstancedMesh(pg2,mudM,Math.max(1,pud.length)),wat=new THREE.InstancedMesh(pg2,watM,Math.max(1,pud.length));
    mud.count=wat.count=pud.length;
    pud.forEach((p,i)=>{
      DUM.rotation.set(0,p.r,0);DUM.position.set(p.x,p.y+0.16,p.z);DUM.scale.set(p.a*1.45,1,p.b*1.45);DUM.updateMatrix();mud.setMatrixAt(i,DUM.matrix);
      DUM.position.y=p.y+0.095;DUM.scale.set(p.a,1,p.b);DUM.updateMatrix();wat.setMatrixAt(i,DUM.matrix);
    });
    mud.frustumCulled=wat.frustumCulled=false;mud.renderOrder=2;wat.renderOrder=3;scene.add(mud);scene.add(wat);
    window.__dryM=[{m:mud,mt:mudM,o:mudM.opacity},{m:wat,mt:watM,o:watM.opacity}];   // die Grundpfuetzen gibt es nur bei feuchtem Wetter
    {   // Regenpfuetzen (Wasser) und Matschlachen: zwei weitere Instanzgruppen, werden per Wetter ein- und ausgeblendet
      const mkW=(list,mat,dy,sc)=>{const m=new THREE.InstancedMesh(pg2,mat,Math.max(1,list.length));m.count=list.length;
        list.forEach((p,i)=>{DUM.rotation.set(0,p.r,0);DUM.position.set(p.x,p.y+dy,p.z);DUM.scale.set(p.a*sc,1,p.b*sc);DUM.updateMatrix();m.setMatrixAt(i,DUM.matrix);});
        m.frustumCulled=false;m.renderOrder=3;m.visible=false;scene.add(m);return m;};
      const m1=watM.clone(),m2=mudM.clone();m2.color.setHex(0x33271a);m2.roughness=0.3;m2.opacity=0.9;m2.alphaMap=watT;
      window.__wetM=[{m:mkW(pudW.filter(p=>!p.m),m1,0.175,1),mt:m1,o:0.93},{m:mkW(pudW.filter(p=>p.m),m2,0.17,1.25),mt:m2,o:0.9}];
      window.PUDW={};pudW.forEach(q=>{const k=Math.floor(q.x/8)+','+Math.floor(q.z/8);(window.PUDW[k]||(window.PUDW[k]=[])).push(q);});
    }
    // Laub: kleine flache Blaetter, Herbstfarben
    const lg=new THREE.PlaneGeometry(1,1);lg.rotateX(-Math.PI/2);
    const lt=canvasTex(64,64,(g,w,h)=>{
      g.clearRect(0,0,w,h);g.translate(w/2,h/2);g.fillStyle='#fff';
      g.beginPath();g.moveTo(0,-26);g.bezierCurveTo(22,-14,22,14,0,26);g.bezierCurveTo(-22,14,-22,-14,0,-26);g.fill();
      g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=1.6;g.beginPath();g.moveTo(0,-24);g.lineTo(0,26);for(let k=-16;k<=16;k+=8){g.moveTo(0,k);g.lineTo(9,k-7);g.moveTo(0,k);g.lineTo(-9,k-7);}g.stroke();
    });
    const lm=new THREE.InstancedMesh(lg,growMat(new THREE.MeshLambertMaterial({map:lt,alphaTest:0.5,side:THREE.DoubleSide}),2.4),Math.max(1,leaves.length));lm.count=leaves.length;
    const LUP=new THREE.Vector3(0,1,0),LNV=new THREE.Vector3(),LQN=new THREE.Quaternion(),LQY=new THREE.Quaternion();
    const PAL=[[0.62,0.26,0.07],[0.72,0.40,0.09],[0.55,0.18,0.06],[0.60,0.50,0.14],[0.38,0.22,0.09],[0.45,0.30,0.10]];
    leaves.forEach((l,i)=>{
      {const y0=gndM(l.x,l.z),gx=gndM(l.x+0.4,l.z)-y0,gz=gndM(l.x,l.z+0.4)-y0;LNV.set(-gx/0.4,1,-gz/0.4).normalize();LQN.setFromUnitVectors(LUP,LNV);LQY.setFromAxisAngle(LUP,l.r);DUM.quaternion.copy(LQN).multiply(LQY);DUM.rotateX((rnd()-0.5)*0.12);DUM.position.set(l.x,y0+0.008+rnd()*0.01,l.z);}   // liegt flach auf dem Boden (an der Neigung ausgerichtet), schwebt nicht
      DUM.scale.set(l.s*0.7,1,l.s);DUM.updateMatrix();lm.setMatrixAt(i,DUM.matrix);
      const c=PAL[(l.t*PAL.length)|0],k=0.75+rnd()*0.5;lm.setColorAt(i,TC.setRGB(c[0]*k,c[1]*k,c[2]*k));
    });
    lm.receiveShadow=true;lm.frustumCulled=false;scene.add(lm);
    window.__fx={puddles:pud.length,leaves:leaves.length,at:pud.slice(0,40).map(p=>[p.x,p.z])};
  }
  window.__treeList=trees;   // fuer den Horror-Modus (Gestalt versteckt sich hinter Baeumen)
  window.__counts={trees:trees.length,bushes:bushes.length,tufts:tufts.length};
})();

// ================= Bergkamen: Waldausstattung (Totholz, Baumstuempfe, Holzstapel, Hochsitze) und Spurrillen =================
if(MW){
  const clearOf=(x,z,extra)=>{if(inBuilding(x,z)||roadNear(x,z))return false;if(!nearest(allHash,x,z))return true;return nD>HW[nI]+0.9+extra;};
  const LG=[],ST=[],BRN=[],lc=new THREE.Color(),DM=new THREE.Object3D();
  let lastPile=-1e9,lastHs=-1e9;const piles=[],hochs=[];
  for(let i=6;i<N-6;i+=1){
    const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),fd=forestD(PX[i],PZ[i]);
    if(fd>0.35&&rnd()<0.018*fd){const o=(HW[i]+1.2+rnd()*6)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,0.3))LG.push({x:x,z:z,L:1.8+rnd()*3.2,r:0.07+rnd()*0.13,a:rnd()*6.283,t:rnd()});}   // liegender Stamm
    if(fd>0.4&&rnd()<0.012*fd){const o=(HW[i]+1+rnd()*5)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,0.3))ST.push({x:x,z:z,H:0.25+rnd()*0.6,r:0.12+rnd()*0.18,t:rnd()});}   // Baumstumpf
    if(fd>0.3&&rnd()<0.07*fd){const o=(HW[i]+2+rnd()*20)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;   // umgestuerzter Stamm, oft quer zum Hang, mit abgebrochenen Aesten daneben
      if(clearOf(x,z,0.4)){const a=rnd()*6.283,L=2.5+rnd()*5;LG.push({x:x,z:z,L:L,r:0.1+rnd()*0.17,a:a,t:rnd(),tilt:(rnd()-0.5)*0.3});
        for(let k=0,nb=3+Math.floor(rnd()*5);k<nb;k++){const u=(rnd()-0.5)*L*0.9,w=(rnd()-0.5)*1.6;BRN.push({x:x+Math.cos(a)*u-Math.sin(a)*w,z:z-Math.sin(a)*u-Math.cos(a)*w,L:0.6+rnd()*1.1,r:0.035+rnd()*0.05,a:rnd()*6.283,t:rnd(),tilt:(rnd()-0.5)*0.5});}}}
    if(fd>0.3&&i%2===0){const nb=Math.round(fd*7*rnd()*2);for(let k=0;k<nb;k++){const o=(HW[i]+0.7+Math.pow(rnd(),1.4)*28)*(rnd()<0.5?-1:1),x=PX[i]+rx*o+(rnd()-0.5)*2,z=PZ[i]+rz*o+(rnd()-0.5)*2;   // lose Aeste und Zweige auf dem Waldboden
      if(clearOf(x,z,0.2))BRN.push({x:x,z:z,L:0.5+rnd()*1.3,r:0.03+rnd()*0.05,a:rnd()*6.283,t:rnd(),tilt:(rnd()-0.5)*0.5});}}
    const sa=i*SEG;
    if(SURF[i]>=1&&fd>0.3&&sa-lastPile>650&&rnd()<0.02){const o=(HW[i]+1.6)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,0.8)){piles.push({x:x,z:z,a:h});lastPile=sa;}}   // Holzpolter am Wegrand
    if(fd>0.28&&fd<0.7&&sa-lastHs>900&&rnd()<0.01&&sa>300){const o=(HW[i]+5+rnd()*3)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(clearOf(x,z,1.5)){hochs.push({x:x,z:z,a:h+(o>0?Math.PI/2:-Math.PI/2)});lastHs=sa;}}   // Hochsitz am Waldrand
  }
  const mkI=(geo,arr,mat,fn)=>{if(!arr.length)return;const im=new THREE.InstancedMesh(geo,mat,arr.length);arr.forEach((a,k)=>{fn(a);DM.updateMatrix();im.setMatrixAt(k,DM.matrix);lc.setHex(0x6a5237).offsetHSL(0,0,(a.t||0)*0.12-0.06);im.setColorAt(k,lc);});im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;scene.add(im);};
  // Rindentextur fuer Totholz: Laengsrillen, dunkle Furchen, helle Flecken (Moos/Flechten)
  const barkT=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#8a7a64';g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=1){const v=0.5+0.5*Math.sin(x*1.9)*Math.sin(x*0.53+1.1);g.fillStyle='rgba(30,22,14,'+(0.12+0.4*v*v).toFixed(2)+')';g.fillRect(x,0,1,h);}
    for(let k=0;k<260;k++){const x=Math.random()*w,y=Math.random()*h,l=4+Math.random()*18;g.fillStyle=Math.random()<0.25?'rgba(120,135,80,.45)':'rgba(25,18,10,.45)';g.fillRect(x,y,1+Math.random()*1.4,l);}
    for(let k=0;k<50;k++){g.fillStyle='rgba(190,180,160,.25)';g.fillRect(Math.random()*w,Math.random()*h,2,2+Math.random()*5);}});
  const woodM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,map:barkT,bumpMap:barkT,bumpScale:1.6});
  const hG=(x,z)=>Math.max(gnd(x,z),gndM(x,z));   // Hoehe wie der Boden wirklich gezeichnet wird
  const lay=(a,L,r,sink)=>{const dx=Math.cos(a.a)*L/2,dz=-Math.sin(a.a)*L/2,hA=hG(a.x-dx,a.z-dz),hB=hG(a.x+dx,a.z+dz),hC=hG(a.x,a.z),hm=(hA+hB)/2;   // Stamm/Ast liegt mit beiden Enden auf dem Boden, Neigung folgt dem Hang
    DM.position.set(a.x,Math.max(hm,hC-r*0.5)+r*sink,a.z);DM.rotation.set(0,a.a,Math.atan2(hB-hA,L)+(a.tilt||0)*0.25);DM.scale.set(L,r,r);};
  const lgG=new THREE.CylinderGeometry(1,0.92,1,10);lgG.rotateZ(Math.PI/2);
  mkI(lgG,LG,woodM,a=>lay(a,a.L,a.r,0.45));
  const brG=new THREE.CylinderGeometry(1,0.55,1,7);brG.rotateZ(Math.PI/2);
  mkI(brG,BRN,woodM,a=>lay(a,a.L,a.r,0.4));
  {   // Laub-/Nadelstreu: viele unregelmaessige, dunkle Streuflecken in mehreren Schichten (nur im dichten Wald), damit der Boden nicht wie Wiese wirkt
    const lt=canvasTex(128,128,(g,w,h)=>{g.clearRect(0,0,w,h);for(let k=0;k<420;k++){const a=Math.random()*6.283,r=Math.pow(Math.random(),0.6)*w*0.46,x=w/2+Math.cos(a)*r,y=h/2+Math.sin(a)*r,e=1-r/(w*0.46),L=2+Math.random()*6;
        const c=Math.random();g.fillStyle=c<0.4?'rgba(70,48,26,'+(0.35+0.5*e).toFixed(2)+')':c<0.7?'rgba(104,70,36,'+(0.3+0.5*e).toFixed(2)+')':c<0.9?'rgba(46,34,22,'+(0.4+0.5*e).toFixed(2)+')':'rgba(128,96,52,'+(0.3+0.4*e).toFixed(2)+')';
        g.save();g.translate(x,y);g.rotate(Math.random()*6.283);g.fillRect(-L/2,-0.7,L,1.4+Math.random()*0.8);g.restore();}});
    const LT=[];for(let i=1;i<N-1;i+=2){const fd=forestD(PX[i],PZ[i]);if(fd<0.45)continue;const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h);
      for(let k=0;k<5;k++){const o=(HW[i]+0.6+Math.pow(rnd(),0.8)*24)*(rnd()<0.5?-1:1),x=PX[i]+rx*o,z=PZ[i]+rz*o;if(rnd()<fd&&clearOf(x,z,0.2))LT.push({x:x,z:z,s:0.9+rnd()*2.6,a:rnd()*6.283,t:rnd()});}}
    if(LT.length){const lm=new THREE.MeshLambertMaterial({map:lt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
      const pl=new THREE.PlaneGeometry(1,1);pl.rotateX(-Math.PI/2);const im=new THREE.InstancedMesh(pl,lm,LT.length);
      LT.forEach((a,k)=>{DM.position.set(a.x,hG(a.x,a.z)+0.035,a.z);DM.rotation.set(0,a.a,0);DM.scale.set(a.s,1,a.s*(0.6+a.t*0.6));DM.updateMatrix();im.setMatrixAt(k,DM.matrix);lc.setHex(0xffffff).offsetHSL(0,0,(a.t-0.5)*0.25);im.setColorAt(k,lc);});
      im.frustumCulled=false;im.receiveShadow=false;im.renderOrder=1;scene.add(im);}}
  mkI(new THREE.CylinderGeometry(1,1.22,1,10),ST,woodM,a=>{const q=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>hG(a.x+d[0]*a.r*1.2,a.z+d[1]*a.r*1.2)),lo=Math.min(...q),hi=Math.max(...q),H=a.H+(hi-lo);   // Stumpf reicht bis zur tiefsten Bodenstelle, haengt nie an Kanten in der Luft
    DM.position.set(a.x,lo+H/2-0.1,a.z);DM.rotation.set(0,a.t*6,0);DM.scale.set(a.r,H+0.1,a.r);});
  const mTop=new THREE.MeshStandardMaterial({color:0xc9a26a,roughness:1}),mBar=new THREE.MeshStandardMaterial({color:0x5b4630,roughness:1}),mGr=new THREE.MeshStandardMaterial({color:0x6b5a40,roughness:1}),mRf=new THREE.MeshStandardMaterial({color:0x3f4a3a,roughness:1});
  piles.forEach(p=>{const g=new THREE.Group(),y=gnd(p.x,p.z);   // Holzpolter: Stapel aus Stammenden (hell) mit Stuetzpfosten
    for(let r=0;r<5;r++)for(let c=0;c<9;c++){const rad=0.11+((r*7+c*3)%5)*0.012,m=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,2.6,7),((r+c)%3?mTop:mBar));m.rotation.x=Math.PI/2;m.position.set(-1.7+c*0.42+(r%2)*0.2,0.13+r*0.21,0);g.add(m);}
    [-1.9,1.9].forEach(px=>{const m=new THREE.Mesh(new THREE.BoxGeometry(0.1,1.2,0.1),mGr);m.position.set(px,0.6,1.35);g.add(m);const m2=m.clone();m2.position.z=-1.35;g.add(m2);});
    g.position.set(p.x,y,p.z);g.rotation.y=p.a+Math.PI/2;g.traverse(o=>{if(o.isMesh)o.castShadow=true;});scene.add(g);});
  hochs.forEach(p=>{const g=new THREE.Group(),y=gnd(p.x,p.z),cab=(w,h,d,m,px,py,pz)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(px,py,pz);o.castShadow=true;g.add(o);return o;};
    [[-0.7,-0.7],[0.7,-0.7],[-0.7,0.7],[0.7,0.7]].forEach(q=>cab(0.12,3.4,0.12,mBar,q[0],1.7,q[1]));   // Stuetzen
    cab(1.7,0.1,1.7,mBar,0,3.35,0);                                    // Boden
    cab(1.7,1.0,0.08,mGr,0,3.9,-0.8);cab(0.08,1.0,1.7,mGr,-0.8,3.9,0);cab(0.08,1.0,1.7,mGr,0.8,3.9,0);cab(1.7,0.45,0.08,mGr,0,3.62,0.8);   // Bruestung/Kanzel
    const rf=cab(2.1,0.08,2.1,mRf,0,4.6,0);rf.rotation.x=0.06;
    [[-0.7,0.7],[0.7,0.7]].forEach(q=>{const r=cab(0.07,3.5,0.07,mBar,q[0]*0.5,1.65,q[1]+0.55);r.rotation.x=-0.28;});for(let k=0;k<7;k++)cab(0.9,0.05,0.06,mBar,0,0.4+k*0.45,1.25-k*0.12);   // Leiter
    g.position.set(p.x,y,p.z);g.rotation.y=p.a;scene.add(g);});
  // Strassenlaternen in bebauten Abschnitten (alle ~40 m, wechselseitig), Auslegerkopf zur Fahrbahn
  {const lamps=[];let lastL=-1e9;
    for(let i=4;i<N-4;i++){if(SURF[i]!==0||i*SEG-lastL<38)continue;const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h);
      if(![-9,9,-16,16].some(q=>inBuilding(PX[i]+rx*q,PZ[i]+rz*q)))continue;
      const side=(lamps.length%2?1:-1),o=(HW[i]+1.5)*side,x=PX[i]+rx*o,z=PZ[i]+rz*o;if(!clearOf(x,z,0.4))continue;lamps.push({x:x,z:z,a:h,side:side});lastL=i*SEG;}
    if(lamps.length){const pm=new THREE.MeshStandardMaterial({color:0x4a4d52,roughness:0.7,metalness:0.4}),hm=new THREE.MeshStandardMaterial({color:0xfff2c0,emissive:0xffe9a8,emissiveIntensity:NIGHT?3.2:0.35,roughness:0.6});hm.userData.dI=0.35;hm.userData.nI=3.2;NT.emi.push(hm);
      const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06,0.09,5.6,8),pm,lamps.length),head=new THREE.InstancedMesh(new THREE.BoxGeometry(0.9,0.14,0.32),hm,lamps.length),arm=new THREE.InstancedMesh(new THREE.BoxGeometry(1.2,0.08,0.08),pm,lamps.length);
      lamps.forEach((l,k)=>{const y=gnd(l.x,l.z),ax=Math.cos(l.a)*l.side*0.55,az=-Math.sin(l.a)*l.side*0.55;   // Richtung zur Fahrbahn = -side * rechts
        DM.rotation.set(0,0,0);DM.scale.set(1,1,1);DM.position.set(l.x,y+2.8,l.z);DM.updateMatrix();pole.setMatrixAt(k,DM.matrix);
        DM.rotation.set(0,l.a+Math.PI/2,0);DM.position.set(l.x+ax,y+5.5,l.z+az);DM.updateMatrix();arm.setMatrixAt(k,DM.matrix);
        DM.position.set(l.x+ax*1.9,y+5.45,l.z+az*1.9);DM.updateMatrix();head.setMatrixAt(k,DM.matrix);NT.lampPts.push([l.x+ax*1.9,l.z+az*1.9]);});
      [pole,arm,head].forEach(m=>{m.castShadow=true;m.frustumCulled=false;scene.add(m);});}}
  // Spurrillen: zwei dunkle Streifen in Schotter- und Trailabschnitten, an den Raendern leicht aufgehellt (Gras in der Mitte)
  if(false){const rp=[],ri=[];let vi=0;   // abgeschaltet: wirkte wie Autospuren; zum Reaktivieren auf true
    for(let i=2;i<N-2;i++){if(SURF[i]<1||SURF[i+1]<1){continue;}
      const h=HS[i],rx=-Math.cos(h),rz=Math.sin(h),w=SURF[i]===2?0.14:0.11;
      [-0.62,0.62].forEach(o=>{for(let k=0;k<2;k++){const e=k?1:0,j=i+e,hh=HS[j],rx2=-Math.cos(hh),rz2=Math.sin(hh);const ox=Math.min(0.62,HW[j]*0.5)*Math.sign(o);
        [-w,w].forEach(dw=>{const x=PX[j]+rx2*(ox+dw),z=PZ[j]+rz2*(ox+dw);rp.push(x,gnd(x,z)+0.03,z);});}});
      for(let c=0;c<2;c++){const b=vi+c*4;ri.push(b,b+2,b+1,b+1,b+2,b+3);}vi+=8;}
    if(rp.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));g.setIndex(ri);g.computeVertexNormals();
      const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x24190f,transparent:true,opacity:0.3,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,fog:true,side:THREE.DoubleSide}));m.frustumCulled=false;scene.add(m);}}
}

// ================= Landmarken =================
const UP=new THREE.Vector3(0,1,0),_v=new THREE.Vector3();
const tubeGeo=new THREE.CylinderGeometry(1,1,1,8);
function tube(mat,rad,parent){const m=new THREE.Mesh(tubeGeo,mat);m.scale.set(rad,1,rad);m.castShadow=true;parent.add(m);return m;}
function setTube(m,a,b){_v.subVectors(b,a);const len=_v.length();m.position.copy(a).addScaledVector(_v,0.5);m.quaternion.setFromUnitVectors(UP,_v.normalize());m.scale.y=len;}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
// Start-/Zielbogen, Trail-Schild
function arch(i,img){
  const g=new THREE.Group();g.position.set(PX[i],PY[i],PZ[i]);g.rotation.y=HS[i];
  const w=HW[i]+0.9,mat=new THREE.MeshStandardMaterial({color:C(0x222428),roughness:0.6});
  [-1,1].forEach(s=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,4.4,8),mat);p.position.set(s*w,2.2,0);p.castShadow=true;g.add(p);});
  // Schild im App-Look (dunkle Tafel, gruener Akzent), beidseitig lesbar
  const bw=w*2+0.2,bh=bw*0.2;
  const cv=document.createElement('canvas');cv.width=2048;cv.height=Math.round(2048*0.2);
  {const c=cv.getContext('2d'),W=cv.width,H=cv.height,txt=img==='schild-start'?'SEND IT':'YOU MADE IT';
    c.fillStyle='rgba(11,13,15,0.96)';c.beginPath();c.roundRect?c.roundRect(0,0,W,H,34):c.rect(0,0,W,H);c.fill();
    c.fillStyle='#8cf33c';c.fillRect(0,H-22,W,22);
    c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=4;c.beginPath();c.roundRect?c.roundRect(14,14,W-28,H-28,24):c.rect(14,14,W-28,H-28);c.stroke();
    c.textBaseline='middle';c.textAlign='center';c.fillStyle='#fff';let fs=H*0.74;c.font=fs+"px 'MiwoFont','Barlow Condensed','Arial Narrow',sans-serif";
    while(c.measureText(txt).width>W*0.86&&fs>40){fs-=6;c.font=fs+"px 'MiwoFont','Barlow Condensed','Arial Narrow',sans-serif";}
    c.fillText(txt,W/2,H*0.5);}
  const tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=8;
  const bm=new THREE.MeshLambertMaterial({map:tex,transparent:true});
  [0,Math.PI].forEach(ry=>{const b=new THREE.Mesh(new THREE.PlaneGeometry(bw,bh),bm);b.position.set(0,4.3-bh*0.5,ry?-0.02:0.02);b.rotation.y=ry;b.castShadow=ry===0;g.add(b);});
  scene.add(g);
}
try{await document.fonts.load("100px 'MiwoFont'");}catch(_){}
arch(6,'schild-start');
arch(N-8,'schild-ziel');

await BOOT('Rad wird gebaut',65);
// ================= Bike & Fahrer =================
const SPH=new THREE.SphereGeometry(1,16,12),BOX=new THREE.BoxGeometry(1,1,1),limbGeos={};
function limb(mat,ra,rb,parent){const k=ra+'_'+rb,geo=limbGeos[k]||(limbGeos[k]=new THREE.CylinderGeometry(rb,ra,1,10));const m=new THREE.Mesh(geo,mat);m.castShadow=true;parent.add(m);return m;}
function ball(mat,parent,x,y,z,sx,sy,sz){const m=new THREE.Mesh(SPH,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
function box(mat,parent,x,y,z,sx,sy,sz){const m=new THREE.Mesh(BOX,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
const stdM=(c,r,mt)=>new THREE.MeshStandardMaterial({color:C(c),roughness:r===undefined?0.75:r,metalness:mt||0});
const bike=new THREE.Group();bike.rotation.order='YXZ';scene.add(bike);
const mFrame=stdM(0x1c1f24,0.4,0.5),mAccent=stdM(0x16181c,0.3,0.4),mGold=stdM(0xb8892e,0.3,0.7),mTyre=stdM(0x121212,0.95),mRim=stdM(0x8a8d92,0.4,0.7),mMetal=stdM(0xb8bcc2,0.3,0.8);
const mJersey=stdM(0x3b3f47,0.85),mSleeve=stdM(0x3b3f47,0.85),mShort=stdM(0x4c5058,0.85),mSkin=stdM(0xd9a47c,0.7),mHelmet=stdM(0x141518,0.3),mDark=stdM(0x0e0f11,0.5),mGlove=stdM(0x121315,0.8),mSole=stdM(0xe9e9e6,0.8),mWhite=stdM(0xe6e6e6,0.5),mPad=stdM(0x6e7278,0.6),mShoeR=stdM(0x70757b,0.8);
const wheels=[];
[-0.56,0.6].forEach(z=>{
  const g=new THREE.Group();g.position.set(0,0.36,z);
  const t=new THREE.Mesh(new THREE.TorusGeometry(0.33,0.06,10,30),mTyre);t.rotation.y=Math.PI/2;t.castShadow=true;g.add(t);
  for(let k=0;k<26;k++){const an=k/26*6.283;[-0.03,0,0.03].forEach((ox,oi)=>{const kb=new THREE.Mesh(BOX,mTyre);kb.scale.set(0.022,0.03,0.035);kb.position.set(ox,Math.cos(an+oi*0.12)*0.39,Math.sin(an+oi*0.12)*0.39);kb.rotation.x=an+oi*0.12;g.add(kb);});}
  const r=new THREE.Mesh(new THREE.TorusGeometry(0.282,0.014,6,30),mRim);r.rotation.y=Math.PI/2;g.add(r);
  for(let k=0;k<6;k++){const sp=new THREE.Mesh(BOX,mMetal);sp.scale.set(0.006,0.56,0.006);sp.rotation.x=k*Math.PI/6;g.add(sp);}
  const rot=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.005,18),mMetal);rot.rotation.z=Math.PI/2;rot.position.x=-0.055;g.add(rot);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.12,10),mFrame);hub.rotation.z=Math.PI/2;g.add(hub);
  bike.add(g);wheels.push(g);
});
const bR=V3(0,0.36,-0.56),bBB=V3(0,0.33,-0.08),bS=V3(0,0.96,-0.3),bST=V3(0,0.72,-0.22),bHT=V3(0,0.98,0.4),bHB=V3(0,0.8,0.45);
[[bR,bBB,0.022,mFrame],[bR,bST,0.016,mFrame],[bBB,bS,0.024,mFrame],[bST,bHT,0.028,mAccent],[bBB,bHB,0.036,mAccent],[bHT,bHB,0.032,mFrame],[V3(0,0.62,-0.19),V3(0,0.47,-0.03),0.02,mMetal]]
  .forEach(t=>setTube(tube(t[3],t[2],bike),t[0],t[1]));
[-1,1].forEach(sd=>{setTube(tube(mGold,0.018,bike),V3(sd*0.055,0.78,0.455),V3(sd*0.055,0.58,0.53));setTube(tube(mFrame,0.024,bike),V3(sd*0.055,0.58,0.53),V3(sd*0.055,0.36,0.6));});
box(mFrame,bike,0,0.79,0.455,0.15,0.035,0.05);
setTube(tube(mFrame,0.016,bike),V3(-0.38,1.03,0.38),V3(0.38,1.03,0.38));
setTube(tube(mFrame,0.02,bike),V3(0,0.98,0.4),V3(0,1.03,0.38));
[-1,1].forEach(sd=>setTube(tube(mDark,0.021,bike),V3(sd*0.27,1.03,0.38),V3(sd*0.385,1.03,0.38)));
ball(mShort,bike,0,0.985,-0.3,0.07,0.028,0.14);
const ring=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.008,20),mDark);ring.rotation.z=Math.PI/2;ring.position.set(0.06,0.33,-0.08);bike.add(ring);
// Fahrer
const hipC=V3(0,1.02,-0.26),shC=V3(0,1.42,0.1);
const torso=limb(mJersey,0.135,0.17,bike);setTube(torso,hipC,shC);torso.scale.z=0.72;
ball(mJersey,bike,0,1.42,0.1,0.205,0.075,0.1);
ball(mShort,bike,0,1.0,-0.25,0.165,0.11,0.14);
setTube(limb(mSkin,0.05,0.045,bike),V3(0,1.44,0.12),V3(0,1.53,0.18));
const hd=new THREE.Group();hd.position.set(0,1.59,0.2);hd.rotation.x=0.25;bike.add(hd);
ball(mSkin,hd,0,-0.02,0,0.085,0.1,0.095);
ball(mHelmet,hd,0,0.02,-0.005,0.122,0.125,0.142);
box(mHelmet,hd,0,-0.075,0.085,0.15,0.06,0.09);
box(mHelmet,hd,0,0.09,0.15,0.19,0.012,0.13).rotation.x=0.18;
[-0.05,0.05].forEach(x=>box(mWhite,hd,x,0.135,-0.02,0.022,0.012,0.17));
box(mWhite,hd,0,0.03,-0.143,0.12,0.03,0.012);
box(mDark,hd,0,0.01,0.125,0.15,0.05,0.03);
const backTex=canvasTex(512,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#e8e8e8';g.font='italic bold 58px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('MIWORU',w/2,h/2);},false);
const backTxt=new THREE.Mesh(new THREE.PlaneGeometry(0.27,0.13),new THREE.MeshLambertMaterial({map:backTex,transparent:true,alphaTest:0.4}));
backTxt.position.set(0,0.2,-0.168);backTxt.rotation.y=Math.PI;torso.add(backTxt);
[-1,1].forEach(sd=>{
  setTube(limb(mSleeve,0.055,0.045,bike),V3(sd*0.2,1.4,0.09),V3(sd*0.275,1.2,0.26));
  ball(mDark,bike,sd*0.275,1.2,0.26,0.052,0.052,0.052);ball(mPad,bike,sd*0.29,1.19,0.25,0.035,0.045,0.04);
  setTube(limb(mDark,0.047,0.04,bike),V3(sd*0.275,1.2,0.26),V3(sd*0.292,1.14,0.31));
  setTube(limb(mSkin,0.04,0.03,bike),V3(sd*0.275,1.2,0.26),V3(sd*0.315,1.07,0.37));
  ball(mGlove,bike,sd*0.318,1.05,0.385,0.04,0.035,0.05);
  box(mWhite,bike,sd*0.168,0.99,-0.2,0.008,0.05,0.16);
});
const legs=[-1,1].map(sd=>{
  const sh=new THREE.Group();bike.add(sh);
  ball(mShoeR,sh,0,0.03,0.02,0.05,0.045,0.13);box(mSole,sh,0,-0.012,0.02,0.09,0.022,0.26);
  return {s:sd,thigh:limb(mShort,0.08,0.06,bike),kn:ball(mDark,bike,0,0,0,0.066,0.066,0.066),shin:limb(mSkin,0.052,0.036,bike),sock:limb(mDark,0.04,0.037,bike),pad:limb(mDark,0.064,0.052,bike),shoe:sh,
    crank:tube(mMetal,0.012,bike),pedal:box(mDark,bike,0,0,0,0.1,0.016,0.07),hip:V3(sd*0.1,1.0,-0.24),knee:V3(0,0,0),foot:V3(0,0,0),t:V3(0,0,0)};
});
function poseLegs(crank){
  legs.forEach(l=>{
    const an=crank+(l.s>0?0:Math.PI),py=0.33+0.17*Math.cos(an),pz=-0.08+0.17*Math.sin(an);
    l.t.set(l.s*0.085,0.33,-0.08);l.foot.set(l.s*0.085,py,pz);setTube(l.crank,l.t,l.foot);
    l.pedal.position.set(l.s*0.13,py,pz);l.shoe.position.set(l.s*0.13,py+0.02,pz+0.02);
    l.foot.set(l.s*0.125,py+0.09,pz-0.04);
    const dy=l.foot.y-l.hip.y,dz=l.foot.z-l.hip.z,len=Math.hypot(dy,dz)||1,dist=Math.min(len,0.87),kk=Math.sqrt(Math.max(0,0.44*0.44-dist*dist/4));
    l.knee.set(l.s*0.125,l.hip.y+dy/2+(dz/len)*kk,l.hip.z+dz/2+(-dy/len)*kk);
    setTube(l.thigh,l.hip,l.knee);setTube(l.shin,l.knee,l.foot);l.kn.position.copy(l.knee);
    l.t.copy(l.knee).lerp(l.foot,0.66);setTube(l.sock,l.t,l.foot);
    l.t.copy(l.knee).lerp(l.foot,0.36);setTube(l.pad,l.knee,l.t);
  });
}
poseLegs(0.6);
bike.traverse(o=>{if(o.isMesh)o.castShadow=true;});

// ================= Bildschirm dauerhaft an (iPad: kein Ruhezustand während der Fahrt) =================
const WAKE={lock:null,vid:null};
async function wakeOn(){
  try{if('wakeLock' in navigator&&!WAKE.lock){WAKE.lock=await navigator.wakeLock.request('screen');WAKE.lock.addEventListener('release',()=>{WAKE.lock=null;});}}catch(_){}
  try{   // Fallback (aelteres iOS / Bluefy): winziges stummes Video in Endlosschleife haelt das Display wach
    if(!WAKE.vid){const v=document.createElement('video');v.setAttribute('playsinline','');v.setAttribute('muted','');v.muted=true;v.loop=true;v.setAttribute('loop','');v.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:-1';v.src='data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAN0bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAp50cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAQAAABAAAAAAIWbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABwW1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAYFzdGJsAAAAvXN0c2QAAAAAAAAAAQAAAK1hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAQABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAM2F2Y0MBZAAK/+EAGGdkAAqs2UQmwEQAAAMABAAAAwAoPEiWWAEABGjvj8v9+PgAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAAGEgAABhIAAAAGHN0dHMAAAAAAAAAAQAAAAUAAAgAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAAA4Y3R0cwAAAAAAAAAFAAAAAQAAEAAAAAABAAAoAAAAAAEAABAAAAAAAQAAAAAAAAABAAAIAAAAABxzdHNjAAAAAAAAAAEAAAABAAAABQAAAAEAAAAoc3RzegAAAAAAAAAAAAAABQAAAtcAAAAOAAAADAAAAAwAAAAMAAAAFHN0Y28AAAAAAAAAAQAAA6QAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAADEW1kYXQAAAKqBgX//6bcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9MSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MyBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MiBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTMgYl9weXJhbWlkPTIgYl9hZGFwdD0xIGJfYmlhcz0wIGRpcmVjdD0xIHdlaWdodGI9MSBvcGVuX2dvcD0wIHdlaWdodHA9MSBrZXlpbnQ9MjUwIGtleWludF9taW49NSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTEwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAACVliIQAEv/k/wXg/vQ7X3ez/vvHfmmVQnXZBrTT8RDyYsSIbQHnAAAACkGaJBiH//6pnTQAAAAIQZ5CQgh/AscAAAAIAZ5hRD//BMQAAAAIAZ5jRD//BMU=';document.body.appendChild(v);WAKE.vid=v;}
    if(WAKE.vid.paused)await WAKE.vid.play();
  }catch(_){}
}
['pointerdown','touchend','keydown','click'].forEach(ev=>window.addEventListener(ev,wakeOn,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')wakeOn();});
setInterval(()=>{if(document.visibilityState==='visible'&&(!WAKE.lock||(WAKE.vid&&WAKE.vid.paused)))wakeOn();},15000);

// iPad/iPhone: Safari kennt kein Web Bluetooth -> beim ersten Koppelversuch einmalig auf Bluefy hinweisen (in Bluefy selbst erscheint nichts)
const IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function bleGuard(){
  if(BLE_OK||!IOS)return false;
  let seen=false;try{seen=localStorage.getItem('miworu_bluefy_hint')==='1';}catch(_){}
  if(seen)return false;
  try{localStorage.setItem('miworu_bluefy_hint','1');}catch(_){}
  const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,sans-serif';
  const bx='padding:12px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.08);color:#fff;font:600 15px system-ui;text-decoration:none;text-align:center;cursor:pointer';
  d.innerHTML='<div style="max-width:420px;background:#1b1b1b;color:#fff;border-radius:14px;padding:22px;box-shadow:0 10px 40px #000"><div style="font:700 20px system-ui;margin-bottom:10px">Bluetooth am iPad</div><div style="font-size:15px;line-height:1.45;opacity:.9;margin-bottom:16px">Safari kann am iPad keine Trainer oder Zwift Click koppeln. Installiere dafür einmalig die kostenlose App <b>Bluefy</b> und öffne MIWORU darin: Adresse hier kopieren, in Bluefy einfügen.</div><div style="display:flex;flex-direction:column;gap:8px"><a href="https://apps.apple.com/app/bluefy-web-ble-browser/id1492822055" target="_blank" rel="noopener" style="'+bx+';background:#8cf33c;color:#111;border-color:#8cf33c">Bluefy im App Store</a><button id="bfCopy" style="'+bx+'">Spiel-Adresse kopieren</button><button id="bfOk" style="'+bx+'">Verstanden</button></div></div>';
  document.body.appendChild(d);
  d.querySelector('#bfOk').onclick=()=>d.remove();
  d.querySelector('#bfCopy').onclick=async e=>{try{await navigator.clipboard.writeText(location.href.split('#')[0]);e.target.textContent='Kopiert ✓';}catch(_){e.target.textContent=location.href.split('#')[0];}};
  return true;
}
await BOOT('Häuser und Wasser werden gebaut',72);
// ================= Gebäude und Gewässer (OpenStreetMap) =================
if(OSM){
  // --- Fassaden- und Dachtexturen (im Code erzeugt, Kachel = 5 m breit x 6 m hoch bzw. 1,6 m Ziegelreihen) ---
  const mkTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const tx=new THREE.CanvasTexture(c);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=4;tx.encoding=THREE.sRGBEncoding;return tx;};
  const noise=(x,w,h,n,a)=>{for(let i=0;i<n;i++){const v=Math.random()<0.5?0:255;x.fillStyle='rgba('+v+','+v+','+v+','+(Math.random()*a)+')';x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}};
  const FW=[];   // Fensterrechtecke der Fassadenkachel (fuer die Nacht-Leuchtkarte)
  const facadeTex=mkTex(2048,512,(x,w,h)=>{   // Kachel 24 m x 6 m, acht Fensterachsen, zwei Geschosse; Fenster je Achse verschieden, dazu Rollladen, Vorhaenge, Tuer, Balkon, Putzflecken, Regenspuren
    const R=(a,b)=>a+Math.random()*(b-a),px=85;   // Pixel je Meter
    x.fillStyle='#f3efe6';x.fillRect(0,0,w,h);noise(x,w,h,16000,0.06);
    for(let i=0;i<90;i++){const g=x.createRadialGradient(0,0,0,0,0,1);x.save();x.translate(R(0,w),R(0,h));x.scale(R(20,90),R(15,60));x.fillStyle='rgba('+(Math.random()<0.5?'60,55,45':'255,255,250')+','+R(0.02,0.06)+')';x.beginPath();x.arc(0,0,1,0,7);x.fill();x.restore();}   // Putzflecken
    for(let b=0;b<8;b++){
      for(let f=0;f<2;f++){
        if(Math.random()>(f?0.5:0.55))continue;   // modern: deutlich weniger Fenster je Wand, ueberall grosszuegige Putzflaechen
        const cx=b*256+128+R(-30,30),r0=Math.random(),cy=(f?0.75:0.25)*h;
        let ww,wh,tall=false;
        if(r0<0.34){ww=R(1.9,2.4)*px;wh=R(1.25,1.45)*px;}          // breites Fenster, zweiflueglig
        else if(r0<0.64){ww=R(1.1,1.35)*px;wh=R(1.3,1.5)*px;}      // Standardfenster
        else if(r0<0.84){ww=R(0.95,1.1)*px;wh=2.05*px;tall=true;}  // bodentiefes Fenster
        else{ww=R(0.5,0.6)*px;wh=R(1.3,1.5)*px;}                   // schmales Hochfenster
        const y0=Math.max(70,tall?cy+0.62*px-wh:cy-wh/2),x0=cx-ww/2,fr=5;
        x.fillStyle='#cdc7ba';x.fillRect(x0-6,y0-6,ww+12,wh+12);   // schmale Laibung (Putzkante)
        x.fillStyle='rgba(40,35,28,0.35)';x.fillRect(x0-6,y0-6,ww+12,3);x.fillStyle='rgba(40,35,28,0.22)';x.fillRect(x0-6,y0-6,3,wh+12);x.fillStyle='rgba(255,255,255,0.3)';x.fillRect(x0+ww+3,y0-3,3,wh+9);
        x.fillStyle='#34373b';x.fillRect(x0,y0,ww,wh);   // Rahmen anthrazit
        const gr=x.createLinearGradient(0,y0,0,y0+wh),k=R(0,1);gr.addColorStop(0,'rgb('+(105+k*45)+','+(130+k*40)+','+(150+k*35)+')');gr.addColorStop(0.55,'rgb('+(52+k*25)+','+(66+k*22)+','+(82+k*20)+')');gr.addColorStop(1,'rgb(34,44,56)');
        x.fillStyle=gr;x.fillRect(x0+fr,y0+fr,ww-2*fr,wh-2*fr);FW.push([x0+fr,y0+fr,ww-2*fr,wh-2*fr]);
        if(Math.random()<0.3){x.fillStyle='rgba(232,214,180,'+R(0.3,0.55)+')';x.fillRect(x0+fr,y0+fr,(ww-2*fr)*R(0.25,0.45),wh-2*fr);}   // Vorhang
        x.fillStyle='rgba(255,255,255,0.16)';x.beginPath();x.moveTo(x0+fr,y0+wh-fr);x.lineTo(x0+fr,y0+wh*0.4);x.lineTo(x0+fr+ww*0.5,y0+fr);x.lineTo(x0+fr+ww*0.75,y0+fr);x.closePath();x.fill();   // Spiegelung
        x.fillStyle='#34373b';if(ww>1.7*px)x.fillRect(cx-2,y0,4,wh);   // Mittelstoss bei breiten Fenstern
        if(tall&&!f&&Math.random()<0.45){x.fillStyle='rgba(130,150,160,0.3)';x.fillRect(x0-8,y0+wh-0.95*px,ww+16,0.95*px);x.fillStyle='#34373b';x.fillRect(x0-8,y0+wh-0.95*px,ww+16,3);}   // Glasbrüstung
        if(!tall){x.fillStyle='#bab4a7';x.fillRect(x0-7,y0+wh+1,ww+14,4);x.fillStyle='rgba(70,62,50,0.12)';x.fillRect(x0-6,y0+wh+5,ww+12,3);}   // schmale Fensterbank
      }
    }
    x.fillStyle='rgba(0,0,0,0.12)';x.fillRect(0,h-7,w,7);   // Sockel
    for(let i=0;i<40;i++){x.fillStyle='rgba(60,55,45,'+R(0.02,0.05)+')';x.fillRect(R(0,w),0,R(1,4),h);}   // feine Putzstreifen
  });
  const plainTex=mkTex(1024,512,(x,w,h)=>{   // Hallen, Garagen, Industrie: Putz bzw. Trapezblech/Betonplatten, kaum Oeffnungen (Kachel 12 m x 6 m)
    const R=(a,b)=>a+Math.random()*(b-a);x.fillStyle='#d9d6cd';x.fillRect(0,0,w,h);noise(x,w,h,9000,0.07);
    x.fillStyle='rgba(60,60,55,0.16)';for(let i=0;i<w;i+=128)x.fillRect(i,0,3,h);   // Plattenfugen alle 1,5 m
    x.fillStyle='rgba(0,0,0,0.05)';for(let i=0;i<w;i+=12)x.fillRect(i,0,5,h);   // Trapezblech-Rippen
    for(let i=0;i<60;i++){x.fillStyle='rgba('+(Math.random()<0.5?'50,48,40':'255,255,250')+','+R(0.02,0.06)+')';x.beginPath();x.ellipse(R(0,w),R(0,h),R(20,90),R(15,60),0,0,7);x.fill();}
    const b=(Math.random()*3)|0,cx=256+b*300;   // hoechstens ein Tor oder Fensterband je Kachel
    if(Math.random()<0.6){x.fillStyle='#6f757a';x.fillRect(cx-110,h-230,220,226);x.fillStyle='rgba(0,0,0,0.25)';for(let y=h-226;y<h-4;y+=22)x.fillRect(cx-110,y,220,2);}   // Rolltor
    if(Math.random()<0.5){x.fillStyle='#4b5560';x.fillRect(120,70,300,46);x.fillStyle='rgba(255,255,255,0.15)';x.fillRect(120,70,300,12);}   // schmales Fensterband
    for(let i=0;i<30;i++){const g=x.createLinearGradient(0,0,0,R(60,200));const xx=R(0,w);g.addColorStop(0,'rgba(60,55,45,0.12)');g.addColorStop(1,'rgba(60,55,45,0)');x.fillStyle=g;x.fillRect(xx,0,R(2,8),220);}   // Regenspuren
    x.fillStyle='rgba(0,0,0,0.12)';x.fillRect(0,h-7,w,7);
  });
  const roofTex=mkTex(128,128,(x,w,h)=>{
    x.fillStyle='#fff';x.fillRect(0,0,w,h);const rows=8,rh=h/rows;
    for(let r=0;r<rows;r++){for(let c=0;c<8;c++){const ox=(r%2)*w/16,v=200+Math.random()*55|0;x.fillStyle='rgb('+v+','+(v-8)+','+(v-14)+')';x.fillRect(c*w/8+ox,r*rh,w/8-1.5,rh-1);}
      x.fillStyle='rgba(0,0,0,0.35)';x.fillRect(0,r*rh+rh-2,w,2);}
    noise(x,w,h,900,0.12);
  });
  const wallC=[0xf0eadc,0xe6dccb,0xd6c3a6,0xc2674f,0xefe9de,0xcfc9bf,0xdcc9a6,0xe9d9b8].map(c=>new THREE.Color(c)),roofC=[0xb5593f,0x9a4a38,0x6a6f75,0x5c5a60,0xa8664a,0x7a3f31].map(c=>new THREE.Color(c));
  {   // Landestypische Haeuser: Wand- und Dachfarben je Region (Madeira: weiss/creme mit Terrakotta, Schottland: grauer Stein/Harl mit Schiefer, Alpen: helle Wand und Holz mit dunklen Daechern, Island: bunte Wellblechhaeuser)
    const pal=(w,r)=>{wallC.splice(0,wallC.length,...w.map(c=>new THREE.Color(c)));roofC.splice(0,roofC.length,...r.map(c=>new THREE.Color(c)));};
    if(RT&&RT.mad)pal([0xf6f1e6,0xf3ead8,0xf0e2c4,0xeed9b8,0xf4e4dc,0xf7f4ec,0xe9dcc2,0xd9e3e0],[0xc4572f,0xb94e2b,0xcf6a3a,0xa8472a,0xc95f35,0xb5532f]);
    else if(RT&&RT.sco)pal([0xaaa69c,0xb8ac98,0x9b9a92,0xc9bfa8,0xe9e5db,0xa59a88,0xb9b4a8],[0x4a4d52,0x555a60,0x3f4348,0x5d6168,0x484b50]);
    else if(RT&&RT.isl)pal([0xe9e6df,0xb85c4a,0x8d9eac,0xd9d4c8,0xe8e3d6],[0x8a2f2a,0x3f5a6a,0x5a5f66,0x2f5a46,0x7a3a30]);
    else if(RT&&RT.alp)pal([0xede6d8,0xe6dcc6,0xf0ebe0,0x8c6b47,0x7b5a3a,0x9a7a52,0xe0d3b8],[0x5a4a3f,0x4b4b4e,0x6a5848,0x57504a,0x6b6258]);
  }
  const wallG=[],wallP=[],roofG=[];
  const uvWall=(g,plain,tw)=>{const p=g.attributes.position,nr=g.attributes.normal,bt=g.attributes.btop,wgA=g.attributes.wgnd,wuA=g.attributes.wu,wlA=g.attributes.wl,uv=new Float32Array(p.count*2);
    for(let v=0;v<p.count;v++){
      if(plain||Math.abs(nr.getY(v))>0.5){uv[v*2]=0.03;uv[v*2+1]=0.03;continue;}   // Dachflaechen/Kappen: neutraler Fleck der Fassadentextur
      const nx=nr.getX(v),nz=nr.getZ(v),tx=-nz,tz=nx,wl=wlA?wlA.getX(v):0;uv[v*2]=wl>0?((p.getX(v)*tx+p.getZ(v)*tz)-wuA.getX(v))/wl*Math.max(1,Math.round(wl/3))/8:(p.getX(v)*tx+p.getZ(v)*tz)/(tw||24);if(bt&&wgA){const tp=bt.getX(v),gr=wgA.getX(v),H=Math.max(2.6,tp-gr),nF=Math.max(1,Math.round(H/3.1)),S=2*H/nF;uv[v*2+1]=Math.max(0,Math.min((p.getY(v)-gr)/S,nF/2));}else uv[v*2+1]=bt?1+Math.min(0,(p.getY(v)-bt.getX(v)+0.3)/6):p.getY(v)/6;}   // Fensterreihen von der Traufe nach unten gezaehlt: nie von der Dachkante abgeschnitten

    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));if(bt)g.deleteAttribute('btop');if(wgA)g.deleteAttribute('wgnd');if(wuA){g.deleteAttribute('wu');g.deleteAttribute('wl');}};
  const setTop=(g,y,gr)=>{const n=g.attributes.position.count,a=new Float32Array(n).fill(y);g.setAttribute('btop',new THREE.BufferAttribute(a,1));if(gr!==undefined)g.setAttribute('wgnd',new THREE.BufferAttribute(new Float32Array(n).fill(gr),1));};
  const tint=(g,col,sh)=>{const n=g.attributes.position.count,cl=new Float32Array(n*3);for(let v=0;v<n;v++){cl[v*3]=col.r*sh;cl[v*3+1]=col.g*sh;cl[v*3+2]=col.b*sh;}g.setAttribute('color',new THREE.BufferAttribute(cl,3));};
  const hitsRoute=P=>{   // Strecke laeuft durch das Gebaeude (oder dicht an der Wand): entfernen
    if(P.length<6)return false;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
    for(let i=0;i<P.length;i+=2){x0=Math.min(x0,P[i]);x1=Math.max(x1,P[i]);z0=Math.min(z0,P[i+1]);z1=Math.max(z1,P[i+1]);}
    for(let cx=Math.floor((x0-8)/CELL);cx<=Math.floor((x1+8)/CELL);cx++)for(let cz=Math.floor((z0-8)/CELL);cz<=Math.floor((z1+8)/CELL);cz++){
      const a=allHash.get((cx+500)*1000+cz+500);if(!a)continue;
      for(let k=0;k<a.length;k++){const x=PX[a[k]],z=PZ[a[k]];if(x<x0-8||x>x1+8||z<z0-8||z>z1+8)continue;
        {let c=false;for(let u=0,w=P.length-2;u<P.length;w=u,u+=2){if((P[u+1]>z)!==(P[w+1]>z)&&x<(P[w]-P[u])*(z-P[u+1])/(P[w+1]-P[u+1])+P[u])c=!c;}if(c)return true;}
        for(let i=0;i<P.length;i+=2){const ax=P[i],az=P[i+1],bx=P[(i+2)%P.length],bz=P[(i+3)%P.length],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),ex=ax+dx*t-x,ez=az+dz*t-z;{const hq=Math.max(0.8,(HW[a[k]]||2)+0.5);if(ex*ex+ez*ez<hq*hq)return true;}}
      }}
    return false;};
  const buildLod2=()=>{
    const wP=[],wC=[],wT=[],wP2=[],wC2=[],wT2=[],rP=[],rC=[],rU=[],rB=[],wU=[],wLn=[],wGg=[];let curU0=0,curL=0,curG=0;
    const HX={door:[],step:[],can:[],chim:[],bin:[],hedge:[],mail:[],mailp:[],gut:[],pipe:[]};   // Haus-Ausstattung (Bergkamen): Tuer, Stufe, Vordach, Schornstein, Tonnen, Hecken
    const ROADSEG=[];if(MW&&OBJ_RAW)OBJ_RAW.lines.forEach(L=>{if(L[0]!=='road')return;const e=L[2]||{};if(e.u||e.br||!/^(residential|tertiary|secondary|unclassified|living_street|service)$/.test(e.h||''))return;const q=L[1];for(let i=0;i+3<q.length;i+=2)ROADSEG.push([q[i],q[i+1],q[i+2],q[i+3]]);});
    const triOf=V=>{
      const n=V.length;let nx=0,ny=0,nz=0;
      for(let i=0;i<n;i++){const a=V[i],b=V[(i+1)%n];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1]);}
      const l=Math.hypot(nx,ny,nz)||1;let t;
      if(n===3)t=[[0,1,2]];else if(n===4)t=[[0,1,2],[0,2,3]];
      else{const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);
        const pr=ay>=ax&&ay>=az?V.map(v=>new THREE.Vector2(v[0],v[2])):ax>=az?V.map(v=>new THREE.Vector2(v[1],v[2])):V.map(v=>new THREE.Vector2(v[0],v[1]));
        t=THREE.ShapeUtils.triangulateShape(pr,[]);}
      return {t:t,n:[nx/l,ny/l,nz/l]};
    };
    let curTop=0;const pushT=(arr,carr,V,t,col,sh)=>{t.forEach(tr=>tr.forEach(k=>{arr.push(V[k][0],V[k][1],V[k][2]);carr.push(col.r*sh,col.g*sh,col.b*sh);if(arr===wP){wT.push(curTop);wGg.push(curG);wU.push(curU0);wLn.push(curL);}else if(arr===wP2)wT2.push(curTop);}));};
    const flatC=new THREE.Color(0x5f5c59);
    const RSG=new Map(),RK=(x,z)=>Math.floor(x/60)*100000+Math.floor(z/60);ROADSEG.forEach(r=>{const x0=Math.floor((Math.min(r[0],r[2])-60)/60),x1=Math.floor((Math.max(r[0],r[2])+60)/60),z0=Math.floor((Math.min(r[1],r[3])-60)/60),z1=Math.floor((Math.max(r[1],r[3])+60)/60);if((x1-x0+1)*(z1-z0+1)>400)return;for(let a=x0;a<=x1;a++)for(let c=z0;c<=z1;c++){const k=a*100000+c;(RSG.get(k)||RSG.set(k,[]).get(k)).push(r);}});
    const houseExtras=(Hh,pitched)=>{   // Tuer zur Strasse, Stufe, Vordach, Schornstein, Muelltonnen, Vorgartenhecke
      const cx=Hh.cx,cz=Hh.cz;let bx=0,bz=0,bd=60;(window.__hc=window.__hc||[]).push(cx,cz);
      {const f=nearest(allHash,cx,cz);if(f&&nD<bd){bd=nD;bx=PX[nI];bz=PZ[nI];}}
      const RL=RSG.get(RK(cx,cz))||[];for(let i=0;i<RL.length;i++){const r=RL[i],dx=r[2]-r[0],dz=r[3]-r[1],l2=dx*dx+dz*dz||1,t=clamp(((cx-r[0])*dx+(cz-r[1])*dz)/l2,0,1),px=r[0]+dx*t,pz=r[1]+dz*t,d=Math.hypot(cx-px,cz-pz);if(d<bd){bd=d;bx=px;bz=pz;}}
      if(bd>=60)return;
      const vx=(bx-cx)/(bd||1),vz=(bz-cz)/(bd||1);let best=null,bs=0.55;
      Hh.faces.forEach(f=>{const sc=f.nx*vx+f.nz*vz;if(sc>bs&&f.L>=5){bs=sc;best=f;}});
      const gyH=Hh.gy;
      if(best){const f=best,nA=Math.max(1,Math.round(f.L/3)),i0=Math.floor(nA/2),uc=f.u0+(i0+0.5)/nA*f.L,cc=f.cx*f.tx+f.cz*f.tz,px=f.cx+f.tx*(uc-cc),pz=f.cz+f.tz*(uc-cc),ry=Math.atan2(f.nx,f.nz),g0=gnd(px+f.nx*0.4,pz+f.nz*0.4);
        const col=[0x6b4a33,0x3f5a49,0x4a4e55,0x7a2f2a,0x2f3f58,0xd8d4c8][(rnd()*6)|0];
        HX.door.push({x:px+f.nx*0.06,y:gyH+1.05,z:pz+f.nz*0.06,ry:ry,c:col});
        HX.step.push({x:px+f.nx*0.32,y:gyH+0.06,z:pz+f.nz*0.32,ry:ry});
        HX.can.push({x:px+f.nx*0.55,y:gyH+2.42,z:pz+f.nz*0.55,ry:ry});
        const nb=1+((rnd()*2)|0);for(let k=0;k<nb;k++){const sd=(rnd()<0.5?-1:1)*(1.9+k*0.7),qx=px+f.tx*sd+f.nx*0.55,qz=pz+f.tz*sd+f.nz*0.55;if(inBuilding(qx,qz))continue;
          HX.bin.push({x:qx,y:gndM(qx,qz)+0.5,z:qz,ry:ry+(rnd()-0.5)*0.4,c:[0x4a4d52,0x2f5f9a,0xe3c21a,0x6b4a2a][(rnd()*4)|0]});}
        rnd();   // Briefkaesten (Kasten auf Pfosten vor dem Haus) entfernt; Zufallsfolge bleibt gleich
        if(rnd()<0.7){   // Vorgartenhecke parallel zur Fassade, Luecke vor der Tuer
          const hd=3.8+rnd()*0.8,halfL=Math.max(1.5,f.L*0.5-0.8);
          [[-1],[1]].forEach(([sg])=>{const a0=1.0,a1=halfL;if(a1-a0<1.2)return;const mid=(a0+a1)/2,len=a1-a0,qx=px+f.tx*sg*mid+f.nx*hd,qz=pz+f.tz*sg*mid+f.nz*hd;
            if(inBuilding(qx,qz))return;const nr=nearest(allHash,qx,qz);if(nr&&nD<(HW[nI]||2)+1.4)return;
            HX.hedge.push({x:qx,y:gndM(qx,qz)+0.4,z:qz,ry:ry+Math.PI/2*0,len:len,tl:Math.atan2(f.tx,f.tz)});});}
      }
      if(pitched&&Hh.top.y>-1e8&&rnd()<0.65){const dx=cx-Hh.top.x,dz=cz-Hh.top.z,dl=Math.hypot(dx,dz)||1;HX.chim.push({x:Hh.top.x+dx/dl*1.3,y:Hh.top.y-0.15,z:Hh.top.z+dz/dl*1.3});}
    };
    LOD2.b.forEach(poly=>{
      {const fp=[];poly.forEach(f=>{if(f[0]==='g'){const q=f[1];for(let i=0;i<q.length/3;i++)fp.push(q[i*3],q[i*3+2]);}});if(!CUS&&hitsRoute(fp))return;
        {let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<fp.length;i+=2){x0=Math.min(x0,fp[i]);x1=Math.max(x1,fp[i]);z0=Math.min(z0,fp[i+1]);z1=Math.max(z1,fp[i+1]);}poly.forEach(f=>{const q=f[1];for(let i=1;i<q.length;i+=3){y0=Math.min(y0,q[i]);y1=Math.max(y1,q[i]);}});
        if(x1-x0<7.5&&z1-z0<7.5&&y1-y0>16)return;}}   // Strommasten stecken im LoD2 als schlanke Hochhaeuser: weglassen, sie werden als Gittermasten gebaut
      const wc=wallC[(rnd()*wallC.length)|0],rc=roofC[(rnd()*roofC.length)|0],sh=0.92+rnd()*0.14,rb={a:rC.length,b:0,pts:[],sh:sh};
      {let tp=1e9,mx=-1e9;poly.forEach(f=>{if(f[0]!=='w')return;const q=f[1];let m=-1e9;for(let i=1;i<q.length;i+=3)m=Math.max(m,q[i]-NHN0);tp=Math.min(tp,m);mx=Math.max(mx,m);});curTop=tp<1e8?tp:mx;}
      {curG=-1e9;poly.forEach(f=>{if(f[0]!=='g')return;const q=f[1];for(let i=0;i<q.length/3;i++)curG=Math.max(curG,gnd(q[i*3],q[i*3+2]));});if(curG<-1e8)curG=curTop-6;}   // Fensterreihen am hoechsten Gelaendepunkt am Haus ausrichten: nichts verschwindet im Boden
      let cwP=wP,cwC=wC;{const gf=poly.find(f=>f[0]==='g');if(gf){const q=gf[1],n=q.length/3;let ar=0,gy=1e9,cx=0,cz=0;for(let i=0;i<n;i++){const j=(i+1)%n;ar+=q[i*3]*q[j*3+2]-q[j*3]*q[i*3+2];gy=Math.min(gy,q[i*3+1]-NHN0);cx+=q[i*3];cz+=q[i*3+2];}ar=Math.abs(ar)/2;cx/=n;cz/=n;const H=curTop-gy,hs=Math.abs(Math.sin(cx*12.9898+cz*78.233)*43758.5453)%1;   // Hallen, Garagen, Gewerbe: ohne Fensterreihen
        if(ar>500||H<3.8||(H<9&&ar>300)||hs<0.2||(H>11&&ar<220&&H>2.2*Math.sqrt(ar))||H>26){cwP=wP2;cwC=wC2;}}}   // Traufhoehe: niedrigste Oberkante der Waende
      const HW_={faces:[],top:{y:-1e9,x:0,z:0},gy:1e9,cx:0,cz:0,n:0};
      poly.forEach(f=>{
        const k=f[0],q=f[1],n=q.length/3,V=[];curL=0;curU0=0;
        for(let i=0;i<n;i++)V.push([q[i*3],q[i*3+1]-NHN0,q[i*3+2]]);
        if(k==='g'){HW_.n=n;V.forEach(v=>{HW_.cx+=v[0]/n;HW_.cz+=v[2]/n;HW_.gy=Math.min(HW_.gy,v[1]);});   // Grundriss: Sockelwaende bis unter das Gelaende, damit nichts schwebt
          for(let i=0;i<n;i++){const a=V[i],b=V[(i+1)%n],lo=Math.min(gnd(a[0],a[2]),gnd(b[0],b[2]),a[1],b[1])-0.6;
            const Q=[[a[0],a[1],a[2]],[b[0],b[1],b[2]],[b[0],lo,b[2]],[a[0],lo,a[2]]];pushT(cwP,cwC,Q,[[0,1,2],[0,2,3]],wc,sh*0.97);}
          return;
        }
        const T=triOf(V);
        if(k==='w'){
          if(MW&&cwP===wP){const nh=Math.hypot(T.n[0],T.n[2]);if(nh>0.9){const tx=-T.n[2]/nh,tz=T.n[0]/nh;let u0=1e9,u1=-1e9,mx=0,mz=0,gy=1e9;V.forEach(v=>{const u=v[0]*tx+v[2]*tz;u0=Math.min(u0,u);u1=Math.max(u1,u);mx+=v[0];mz+=v[2];gy=Math.min(gy,v[1]);});
            if(u1-u0>2){curU0=u0;curL=u1-u0;HW_.faces.push({nx:T.n[0]/nh,nz:T.n[2]/nh,tx:tx,tz:tz,u0:u0,L:u1-u0,cx:mx/n,cz:mz/n,gy:gy});}}}
          if(MW&&cwP===wP){   // Giebel- und Pultwaende: Fenster nur im rechteckigen Teil unter der niedrigsten Oberkante, darueber glatter Putz (sonst werden Fenster von der Dachschraege diagonal abgeschnitten)
            let gyv=1e9,mxv=-1e9,yc=1e9;V.forEach(v=>{gyv=Math.min(gyv,v[1]);mxv=Math.max(mxv,v[1]);});V.forEach(v=>{if(v[1]>gyv+2.0&&v[1]<yc)yc=v[1];});
            if(yc<1e8&&mxv>yc+0.4){
              const clipY=(P,low)=>{const o=[],m=P.length;for(let i=0;i<m;i++){const a=P[i],b=P[(i+1)%m],ia=low?a[1]<=yc:a[1]>=yc,ib=low?b[1]<=yc:b[1]>=yc;if(ia)o.push(a);if(ia!==ib){const t=(yc-a[1])/(b[1]-a[1]);o.push([a[0]+(b[0]-a[0])*t,yc,a[2]+(b[2]-a[2])*t]);}}
                return o.filter((p,i)=>{const q=o[(i+1)%o.length];return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])>1e-4;});};
              const lo=clipY(V,true),up=clipY(V,false);
              if(lo.length>=3&&up.length>=3){
                const ct=curTop;curTop=yc;pushT(cwP,cwC,lo,triOf(lo).t,wc,sh);
                pushT(cwP,cwC,up,triOf(up).t,wc,sh);curTop=ct;   // v konstant in der fensterfreien Putzzone der Kachel
                return;}}}
          pushT(cwP,cwC,V,T.t,wc,sh);return;}
        if(Math.abs(T.n[1])>0.97){pushT(cwP,cwC,V,T.t,flatC,sh);return;}   // Flachdach: dunkle Kappe
        V.forEach(v=>{if(v[1]>HW_.top.y){HW_.top.y=v[1];HW_.top.x=v[0];HW_.top.z=v[2];}});
        // geneigte Dachflaeche: Ziegel-UV entlang Traufe (u) und Hang (v)
        const hl=Math.hypot(T.n[0],T.n[2])||1,tx=-T.n[2]/hl,tz=T.n[0]/hl,sx=T.n[1]*T.n[0]/hl,sz=T.n[1]*T.n[2]/hl,sy=-hl;
        rb.pts.push(V[0][0],V[0][2]);T.t.forEach(tr=>tr.forEach(i=>{const v=V[i];rP.push(v[0],v[1],v[2]);rC.push(rc.r*sh,rc.g*sh,rc.b*sh);rU.push((v[0]*tx+v[2]*tz)/1.6,(v[0]*sx+v[1]*sy+v[2]*sz)/1.6);}));
        if(MW&&cwP===wP&&Math.abs(T.n[1])>0.25){   // Dachueberstand an der Traufe + Dachrinne (+ Fallrohr) nur bei geneigten Daechern normaler Haeuser
          let ym=1e9,fx=0,fz=0;V.forEach(v=>{ym=Math.min(ym,v[1]);fx+=v[0]/n;fz+=v[2]/n;});
          for(let i=0;i<n;i++){const a=V[i],b=V[(i+1)%n];if(a[1]>ym+0.12||b[1]>ym+0.12)continue;
            const ex=b[0]-a[0],ez=b[2]-a[2],L=Math.hypot(ex,ez);if(L<1.5||L>40)continue;
            let ux=-ez/L,uz=ex/L;if(ux*((a[0]+b[0])/2-fx)+uz*((a[2]+b[2])/2-fz)<0){ux=-ux;uz=-uz;}
            const OV=0.38,dy=-OV*hl/Math.abs(T.n[1]),ox=ux*OV,oz=uz*OV,A2=[a[0]+ox,a[1]+dy,a[2]+oz],B2=[b[0]+ox,b[1]+dy,b[2]+oz];
            [a,b,B2,a,B2,A2].forEach(v=>{rP.push(v[0],v[1],v[2]);rC.push(rc.r*sh*0.92,rc.g*sh*0.92,rc.b*sh*0.92);rU.push((v[0]*tx+v[2]*tz)/1.6,(v[0]*sx+v[1]*sy+v[2]*sz)/1.6);});
            const hs=Math.abs(Math.sin(a[0]*12.9898+a[2]*78.233)*43758.5453)%1,gc=[0x6b6e72,0x4a4d52,0x7a5a45,0xb8b8b0][(hs*4)|0];
            HX.gut.push({x:(a[0]+b[0])/2+ox,y:(a[1]+b[1])/2+dy-0.02,z:(a[2]+b[2])/2+oz,len:L,th:Math.atan2(-ez,ex),c:gc});
            if(hs>0.45){const px=a[0]+ex/L*0.5+ux*(OV-0.04),pz=a[2]+ez/L*0.5+uz*(OV-0.04),g0=gnd(px,pz),top=a[1]+dy-0.08,Hp=top-g0;if(Hp>1.5&&Hp<14)HX.pipe.push({x:px,y:g0+Hp/2,z:pz,h:Hp,c:gc});}}
        }
      });
      rb.b=rC.length;if(rb.b>rb.a)rB.push(rb);
      if(MW&&cwP===wP&&HW_.faces.length&&HW_.n)houseExtras(HW_,rb.b>rb.a);
    });
    if(wP.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wP,3));g.setAttribute('color',new THREE.Float32BufferAttribute(wC,3));g.setAttribute('btop',new THREE.Float32BufferAttribute(wT,1));g.setAttribute('wgnd',new THREE.Float32BufferAttribute(wGg,1));if(MW){g.setAttribute('wu',new THREE.Float32BufferAttribute(wU,1));g.setAttribute('wl',new THREE.Float32BufferAttribute(wLn,1));}g.computeVertexNormals();uvWall(g,false);wallG.push(g);}
    if(MW){window.__hx=HX;}
    if(MW){const IM=(geo,arr,fn)=>{if(!arr.length)return;const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.9}),arr.length),D=new THREE.Object3D(),cc=new THREE.Color();arr.forEach((a,k)=>{fn(a,D);D.updateMatrix();m.setMatrixAt(k,D.matrix);cc.setHex(a.c!==undefined?a.c:0xffffff);m.setColorAt(k,cc);});m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);};
      IM(new THREE.BoxGeometry(1.0,2.1,0.12),HX.door,(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(1.7,0.14,0.6),HX.step.map(a=>({...a,c:0xb7b2a6})),(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(1.9,0.09,1.1),HX.can.map(a=>({...a,c:0x4a4d52})),(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(0.62,1.0,0.7),HX.bin,(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(0.08,1.0,0.08),HX.mailp.map(a=>({...a,c:0x55585c})),(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(0.36,0.4,0.22),HX.mail,(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.ry,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(1,0.1,0.12),HX.gut,(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.th,0);D.scale.set(a.len,1,1);});
      IM(new THREE.BoxGeometry(0.08,1,0.08),HX.pipe,(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,0,0);D.scale.set(1,a.h,1);});
      IM(new THREE.BoxGeometry(0.7,1.5,0.7),HX.chim.map(a=>({...a,c:0x8a4b3a})),(a,D)=>{D.position.set(a.x,a.y+0.75,a.z);D.rotation.set(0,0,0);D.scale.set(1,1,1);});
      IM(new THREE.BoxGeometry(1,0.85,0.6),HX.hedge.map(a=>({...a,c:[0x3f6b2e,0x4a7a34,0x35602a][(a.x*7|0)%3&3]||0x3f6b2e})),(a,D)=>{D.position.set(a.x,a.y,a.z);D.rotation.set(0,a.tl-Math.PI/2,0);D.scale.set(a.len,1,1);});}
    if(wP2.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wP2,3));g.setAttribute('color',new THREE.Float32BufferAttribute(wC2,3));g.setAttribute('btop',new THREE.Float32BufferAttribute(wT2,1));g.computeVertexNormals();uvWall(g,false,12);wallP.push(g);}
    if(rP.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rP,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rC,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(rU,2));g.computeVertexNormals();roofG.push(g);
      DOPHOOK.push(()=>{   // Dachfarbe je Gebaeude aus dem Luftbild
        const ca=g.attributes.color,arr=ca.array;
        rB.forEach(r=>{let R=0,G=0,B=0,c=0;
          for(let i=0;i<r.pts.length;i+=2){const s=dopAt(r.pts[i],r.pts[i+1],1);if(s){R+=s[0];G+=s[1];B+=s[2];c++;}}
          if(!c)return;R/=c;G/=c;B/=c;const m=Math.max(R,G,B,0.01),lift=Math.max(0.8,Math.min(1.7,0.58/m));   // Foto-Schatten ausgleichen: Helligkeit auf mittleres Niveau ziehen
          for(let i=r.a;i<r.b;i+=3){arr[i]=Math.min(1,R*lift)*r.sh;arr[i+1]=Math.min(1,G*lift)*r.sh;arr[i+2]=Math.min(1,B*lift)*r.sh;}
        });ca.needsUpdate=true;
      });}
  };
  if(LOD2)buildLod2();else OSM.buildings.forEach(b=>{
    const n=b.p.length/2;if(n<3)return;if(!CUS&&hitsRoute(b.p))return;
    let gmin=1e9,gmax=-1e9,area=0;
    for(let a=0;a<n;a++){const x=b.p[a*2],z=b.p[a*2+1],g=gnd(x,z);gmin=Math.min(gmin,g);gmax=Math.max(gmax,g);const a2=(a+1)%n;area+=b.p[a*2]*b.p[a2*2+1]-b.p[a2*2]*b.p[a*2+1];}
    area=Math.abs(area)/2;if(area<12)return;
    const plB=area>500||b.h<3.8||(b.h<9&&area>300)||(b.h>11&&area<220&&b.h>2.2*Math.sqrt(area))||b.h>26||(Math.abs(Math.sin(b.p[0]*12.9898+b.p[1]*78.233)*43758.5453)%1)<0.2,WG=plB?wallP:wallG;   // Hallen/Garagen/Gewerbe: ohne Fensterreihen
    const wc=wallC[(rnd()*wallC.length)|0],rc=b.r?new THREE.Color(0x5d6b6a):roofC[(rnd()*roofC.length)|0],sh=0.92+rnd()*0.14;
    // kleinste umschliessende Rechteck-Ausrichtung (fuer Satteldach)
    let best=null;
    for(let a=0;a<n;a++){const a2=(a+1)%n,dx=b.p[a2*2]-b.p[a*2],dz=b.p[a2*2+1]-b.p[a*2+1],l=Math.hypot(dx,dz);if(l<0.5)continue;const ux=dx/l,uz=dz/l;
      let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(let k=0;k<n;k++){const px=b.p[k*2],pz=b.p[k*2+1],uu=px*ux+pz*uz,vv=-px*uz+pz*ux;u0=Math.min(u0,uu);u1=Math.max(u1,uu);v0=Math.min(v0,vv);v1=Math.max(v1,vv);}
      const A=(u1-u0)*(v1-v0);if(!best||A<best.A)best={A,ux,uz,u0,u1,v0,v1};}
    const gable=!b.r&&best&&n<=10&&area<420&&b.h<14&&area/best.A>0.78&&Math.min(best.u1-best.u0,best.v1-best.v0)>3.2;
    let top;                                       // Traufhoehe
    if(gable){
      const L=best.u1-best.u0,W=best.v1-best.v0,longU=L>=W,half=Math.min(L,W)/2,ridge=Math.min(half*0.62,4.4),eave=Math.max(2.7,b.h-ridge*0.55),oh=0.4;
      top=gmax+eave;
      // lokales Rechteck: Achse e1 (laenger) = Firstrichtung
      const ux=best.ux,uz=best.uz,vx=-uz,vz=ux,cu=(best.u0+best.u1)/2,cv=(best.v0+best.v1)/2;
      const e1=longU?[ux,uz]:[vx,vz],e2=longU?[vx,vz]:[ux,uz],c1=longU?cu:cv,c2=longU?cv:cu,h1=(longU?L:W)/2+oh,h2=(longU?W:L)/2+oh;
      const toXZ=(s,t)=>[e1[0]*(c1+s)+e2[0]*(c2+t),e1[1]*(c1+s)+e2[1]*(c2+t)];
      const yE=top,yR=top+ridge;
      const V=(s,t,y)=>{const q=toXZ(s,t);return [q[0],y,q[1]];};
      // zwei Dachflaechen (Dreiecke) mit Dachziegel-UV (Meter / 1,6 bzw. Hangweite)
      const slope=Math.hypot(h2,ridge),roofPos=[],roofUV=[];
      const quad=(A,B,C,D,uA,vA,uB,vB,uC,vC,uD,vD)=>{roofPos.push(...A,...B,...C,...A,...C,...D);roofUV.push(uA,vA,uB,vB,uC,vC,uA,vA,uC,vC,uD,vD);};
      quad(V(-h1,-h2,yE),V(h1,-h2,yE),V(h1,0,yR),V(-h1,0,yR),-h1/1.6,0,h1/1.6,0,h1/1.6,slope/1.6,-h1/1.6,slope/1.6);
      quad(V(h1,h2,yE),V(-h1,h2,yE),V(-h1,0,yR),V(h1,0,yR),-h1/1.6,0,h1/1.6,0,h1/1.6,slope/1.6,-h1/1.6,slope/1.6);
      const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(roofPos,3));rg.setAttribute('uv',new THREE.Float32BufferAttribute(roofUV,2));rg.computeVertexNormals();
      tint(rg,rc,sh);roofG.push(rg);
      // Giebeldreiecke (Wandmaterial) an beiden Stirnseiten
      const gp=[];[-1,1].forEach(sg=>{const A=V(sg*(h1-oh),-(h2-oh),yE),B=V(sg*(h1-oh),h2-oh,yE),C=V(sg*(h1-oh),0,yR-0.0);gp.push(...(sg>0?[A,B,C]:[B,A,C]).flat());});
      const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));gg.computeVertexNormals();
      setTop(gg,top,gmax);uvWall(gg,false,plB?12:24);tint(gg,wc,sh);WG.push(gg);
      // Schornstein auf manchen Daechern
      if(rnd()<0.45){const cs=(rnd()-0.5)*h1*1.2,q=toXZ(cs,0.35*h2),ch=new THREE.BoxGeometry(0.6,1.7,0.6).toNonIndexed();ch.translate(q[0],yR-ridge*0.12+0.6,q[1]);uvWall(ch,true);tint(ch,new THREE.Color(0x8a5a48),1);WG.push(ch);}
    }else top=gmax+b.h;
    // Wandkoerper (Grundriss extrudiert) + Flachdach-Kappe
    const shp=new THREE.Shape();for(let a=0;a<n;a++){const x=b.p[a*2],y=-b.p[a*2+1];a?shp.lineTo(x,y):shp.moveTo(x,y);}
    const dep=(top-gmin)+0.4,g=new THREE.ExtrudeGeometry(shp,{depth:dep,bevelEnabled:false});
    g.rotateX(-Math.PI/2);g.translate(0,gmin-0.4,0);
    setTop(g,top,gmax);uvWall(g,false,plB?12:24);tint(g,wc,sh);
    if(!gable){   // Flachdach: Kappe dunkler (Bitumen/Kies)
      const nr=g.attributes.normal,cl=g.attributes.color,cc=new THREE.Color(b.r?0x5d6b6a:0x5f5c59);for(let v=0;v<nr.count;v++)if(nr.getY(v)>0.5){cl.setXYZ(v,cc.r*sh,cc.g*sh,cc.b*sh);}
    }
    WG.push(g);
  });
  const addMesh=(arr,map)=>{if(!arr.length)return;const mg=BufferGeometryUtils.mergeGeometries(arr);const m=new THREE.Mesh(mg,new THREE.MeshStandardMaterial({map:map,vertexColors:true,roughness:0.88,metalness:0,side:THREE.DoubleSide}));m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m;};
  {const fm=addMesh(wallG,facadeTex);
    if(fm&&MW){const emi=mkTex(2048,512,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);const pal=[[255,214,140],[255,200,120],[246,232,190],[255,224,170],[190,212,255]];
        FW.forEach(r=>{if(Math.random()>0.42)return;const c=pal[(Math.random()*pal.length)|0],k=0.55+Math.random()*0.45,cov=Math.random()<0.3?0.55:1;x.fillStyle='rgb('+(c[0]*k|0)+','+(c[1]*k|0)+','+(c[2]*k|0)+')';x.fillRect(r[0]+3,r[1]+3,(r[2]-6)*cov,r[3]-6);
          if(Math.random()<0.5){x.fillStyle='rgba(0,0,0,0.35)';x.fillRect(r[0]+r[2]*0.48,r[1]+3,3,r[3]-6);}});});
      const mt=fm.material;mt.emissive=new THREE.Color(1,1,1);mt.emissiveMap=emi;mt.userData.dI=0;mt.userData.nI=1.7;mt.emissiveIntensity=NIGHT?1.7:0;NT.emi.push(mt);}}
  addMesh(wallP,plainTex);addMesh(roofG,roofTex);
  const wm=new THREE.MeshStandardMaterial({color:0x3d5a63,roughness:0.2,metalness:0.1,transparent:true,opacity:0.88,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const idx_push=(a,...v)=>{for(const q of v)a.push(q);};
  const mkSoft=(rough)=>new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:rough,metalness:0,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:THREE.DoubleSide,envMapIntensity:0.3});
  const bankMat=mkSoft(1),gravMat=mkSoft(0.95),watMat=mkSoft(0.25);
  OSM.areas.forEach(a=>{
    if(a.k!==4)return;const n=a.p.length/2;if(n<4)return;
    let lo=1e9,hiG=-1e9,area=0;for(let i=0;i<n;i++){const gg=gnd(a.p[i*2],a.p[i*2+1]);lo=Math.min(lo,gg);hiG=Math.max(hiG,gg);const j=(i+1)%n;area+=a.p[i*2]*a.p[j*2+1]-a.p[j*2]*a.p[i*2+1];}
    if(Math.abs(area)/2<120)return;
    if(hiG-lo>0.7)return;   // am Hang keine flache Wasserplatte (schwebt ueber dem Boden): dort nur der weich auslaufende Bodenton
    let sp=Array.from(a.p);   // Umriss abrunden (Chaikin): keine geraden, eckigen Kanten
    for(let it=0;it<3;it++){const m=sp.length/2,q=[];for(let i=0;i<m;i++){const j=(i+1)%m,ax=sp[i*2],az=sp[i*2+1],bx=sp[j*2],bz=sp[j*2+1];q.push(0.75*ax+0.25*bx,0.75*az+0.25*bz,0.25*ax+0.75*bx,0.25*az+0.75*bz);}sp=q;}
    const m2=sp.length/2,shp=new THREE.Shape();for(let i=0;i<m2;i++){const x=sp[i*2],y=-sp[i*2+1];i?shp.lineTo(x,y):shp.moveTo(x,y);}
    const g=new THREE.ShapeGeometry(shp);g.rotateX(-Math.PI/2);g.translate(0,lo+0.12,0);scene.add(new THREE.Mesh(g,wm));
    {const ps=[],cs=[],ix=[],sg=area>0?-1:1;   // weicher, auslaufender Uferring (Schlamm/Kies) rund um das Wasser
      for(let i=0;i<m2;i++){const a0=(i+m2-1)%m2,b0=(i+1)%m2,dx=sp[b0*2]-sp[a0*2],dz=sp[b0*2+1]-sp[a0*2+1],d=Math.hypot(dx,dz)||1,nx=sg*dz/d,nz=-sg*dx/d,x=sp[i*2],z=sp[i*2+1];
        ps.push(x,lo+0.1,z,x+nx*3.2,lo+0.09,z+nz*3.2);cs.push(0.36,0.31,0.23,0.6,0.42,0.37,0.28,0);
        if(i<m2-1){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}else{const k=i*2;ix.push(k,k+1,0,k+1,1,0);}}
      const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));rg.setAttribute('color',new THREE.Float32BufferAttribute(cs,4));rg.setIndex(ix);rg.computeVertexNormals();
      const rm=new THREE.Mesh(rg,bankMat);rm.renderOrder=1;scene.add(rm);}
  });
  const bm=new THREE.MeshStandardMaterial({color:(RT&&RT.isl)?0x1d272b:0x3b4a40,roughness:0.55,metalness:0,envMapIntensity:0.3,transparent:true,opacity:(RT&&RT.isl)?0.8:0.62,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:THREE.DoubleSide});   // Bach: dunkles, traubes Wasser statt blauem Streifen
  const bed=new THREE.MeshStandardMaterial({color:(RT&&RT.isl)?0x2c2926:0x4a4636,roughness:1,envMapIntensity:0.3,transparent:true,opacity:0.7,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:THREE.DoubleSide});   // feuchtes Bachbett / Ufer
  OSM.lines.forEach(l=>{   // Baeche: schmal, unregelmaessig in Breite und Lauf, mit nassem Ufersaum; fein unterteilt und dem Gelaende folgend (keine eckigen, flachen Platten)
    const n0=l.p.length/2;if(n0<2)return;
    const cr=(p0,p1,p2,p3,t)=>0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);
    const PX2=[],PZ2=[];
    for(let i=0;i<n0-1;i++){const i0=Math.max(0,i-1),i3=Math.min(n0-1,i+2),L=Math.hypot(l.p[i*2+2]-l.p[i*2],l.p[i*2+3]-l.p[i*2+1]),st=Math.max(1,Math.min(60,Math.ceil(L/1.5)));
      for(let k=0;k<st;k++){const t=k/st;PX2.push(cr(l.p[i0*2],l.p[i*2],l.p[i*2+2],l.p[i3*2],t));PZ2.push(cr(l.p[i0*2+1],l.p[i*2+1],l.p[i*2+3],l.p[i3*2+1],t));}}
    PX2.push(l.p[n0*2-2]);PZ2.push(l.p[n0*2-1]);
    const n=PX2.length;if(n<2||n>4000)return;
    const lw=Math.min(RT&&RT.isl?2.2:99,l.w),GY=PX2.map((x,i)=>gnd(x,PZ2[i]));for(let it=0;it<3;it++)for(let i=1;i<n-1;i++)GY[i]=(GY[i-1]+GY[i]*2+GY[i+1])/4;   // Hoehe laengs des Laufs glaetten
    const near=i=>nearest(allHash,PX2[i],PZ2[i])&&nD<(HW[nI]||2)+0.9;   // auf dem Weg selbst kein Wasserband: dort ist es eine Furt
    const mk=(wf,dy,mat)=>{const pos=[],idx=[];
      for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),dx=PX2[b]-PX2[a],dz=PZ2[b]-PZ2[a],d=Math.hypot(dx,dz)||1,x0=PX2[i],z0=PZ2[i];
        const wob=0.3*Math.sin(x0*0.37+z0*0.23)+0.2*Math.sin(x0*0.9-z0*1.1),w=Math.max(0.35,lw*wf*(0.7+0.5*(0.5+0.5*Math.sin(x0*0.21+z0*0.33)))),nx=-dz/d,nz=dx/d,x=x0+nx*wob,z=z0+nz*wob,y=GY[i]+dy;
        pos.push(x+nx*w/2,gnd(x+nx*w/2,z+nz*w/2)+0.03+dy*0.4,z+nz*w/2,x-nx*w/2,gnd(x-nx*w/2,z-nz*w/2)+0.03+dy*0.4,z-nz*w/2);
        if(i<n-1&&!near(i)&&!near(i+1)){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);};
    {const nr=new Array(n).fill(false);for(let i=0;i<n;i++)nr[i]=near(i);   // Abstand (in Punkten) zum Weg: Bach laeuft vor dem Weg weich aus
      const fd=new Float32Array(n).fill(99);for(let i=0;i<n;i++)if(nr[i])fd[i]=0;for(let i=1;i<n;i++)fd[i]=Math.min(fd[i],fd[i-1]+1);for(let i=n-2;i>=0;i--)fd[i]=Math.min(fd[i],fd[i+1]+1);
      const lay=(wf,prof,mat,dy)=>{const ps=[],cs=[],ix=[],C=prof.length;
        for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),dx=PX2[b]-PX2[a],dz=PZ2[b]-PZ2[a],d=Math.hypot(dx,dz)||1,x0=PX2[i],z0=PZ2[i];
          const wob=0.35*Math.sin(x0*0.37+z0*0.23)+0.25*Math.sin(x0*0.9-z0*1.1),w=Math.max(0.4,lw*wf*(0.75+0.45*(0.5+0.5*Math.sin(x0*0.21+z0*0.33)))),nx=-dz/d,nz=dx/d,x=x0+nx*wob,z=z0+nz*wob,fa=Math.min(1,fd[i]/5);
          for(let c=0;c<C;c++){const o=prof[c].o,px=x+nx*w*o/2,pz=z+nz*w*o/2;ps.push(px,gnd(px,pz)+0.03+dy,pz);const q=prof[c];cs.push(q.r,q.g,q.b,q.a*fa);}
          if(i<n-1&&!(nr[i]&&nr[i+1])){const k=i*C;for(let c=0;c<C-1;c++){idx_push(ix,k+c,k+c+1,k+C+c,k+c+1,k+C+c+1,k+C+c);}}}
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,4));g.setIndex(ix);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.renderOrder=1;m.receiveShadow=true;scene.add(m);};
      const isl=RT&&RT.isl,mud=isl?[0.12,0.11,0.1]:[0.33,0.28,0.2],grv=isl?[0.2,0.19,0.18]:[0.53,0.51,0.45],wat=isl?[0.1,0.13,0.14]:[0.33,0.5,0.54],hi=isl?[0.3,0.35,0.37]:[0.8,0.9,0.92];
      lay(2.6,[{o:-1,a:0},{o:-0.6,a:0.35},{o:-0.2,a:0.55},{o:0.2,a:0.55},{o:0.6,a:0.35},{o:1,a:0}].map(q=>({o:q.o,r:mud[0],g:mud[1],b:mud[2],a:q.a})),bankMat,0.012);   // A: weicher Uferverlauf
      lay(1.35,[{o:-1,a:0},{o:-0.55,a:0.75},{o:0,a:0.8},{o:0.55,a:0.75},{o:1,a:0}].map(q=>({o:q.o,r:grv[0],g:grv[1],b:grv[2],a:q.a})),gravMat,0.02);   // B: heller Kies im Bachbett
      lay(0.5,[{o:-1,a:0},{o:-0.5,a:0.8},{o:0,a:0.88},{o:0.5,a:0.8},{o:1,a:0}].map(q=>({o:q.o,r:wat[0],g:wat[1],b:wat[2],a:q.a})),watMat,0.04);   // Wasserfaden
      lay(0.16,[{o:-1,a:0},{o:0,a:0.55},{o:1,a:0}].map(q=>({o:q.o,r:hi[0],g:hi[1],b:hi[2],a:q.a})),watMat,0.05);}   // Glanzstreifen
  });
}
await BOOT('Physik startet',88);
// ================= Wetter (Taste W): Klar, Nebel, Nieselregen =================

function applyWXOther(){   // Strecken ohne Sonnenstand-Modell: Himmel/Dunst grau, Sonne schwaecher
  if(BK)return;
  if(WXB.sun===undefined){WXB.sun=sun.intensity;WXB.hemi=hemi.intensity;WXB.fog=scene.fog.color.clone();}
  WXS.rain=WX===2?(WXFIX?0.35:1):0;
  if(WX){const g=WX===1?0.72:0.5,c=new THREE.Color(g,g*1.01,g*1.04);scene.background=c;scene.fog.color.copy(c);sky.visible=false;sun.intensity=WX===2?0.1:WXB.sun*0.42;hemi.intensity=WX===2?WXB.hemi*1.18+0.1:WXB.hemi*1.15;sun.castShadow=false;}
  else{const oc=clamp((WXC-0.5)/0.45,0,1);
    if(oc>0.3&&!NIGHT){const g=0.72-0.1*oc,c=new THREE.Color(g,g*1.01,g*1.04);scene.background=c;scene.fog.color.copy(c);sky.visible=false;sun.intensity=WXB.sun*(1-0.6*oc);hemi.intensity=WXB.hemi*(1+0.14*oc);sun.castShadow=oc<0.6&&quality>1;}   // Live: dichte Wolkendecke
    else{scene.background=HDRTEX||HORIZON;scene.fog.color.copy(WXB.fog);sky.visible=!HDRTEX;sun.intensity=WXB.sun;hemi.intensity=WXB.hemi;sun.castShadow=quality>1&&!NIGHT;}}
  scene.fog.density=[0,0.0009,0.00055,0.0004][QE()]*[1,5,2.2][WX];
}
const WXPOS={davos1:[46.79,9.80],tibet:[46.54,10.48],goldsee:[46.58,10.52],hacklberg:[47.37,12.62],basenato:[44.24,8.30],davos2:[46.74,9.77],madeira:[32.72,-16.87],dyfi:[52.57,-3.82],miworu:[51.62,7.62],hagen:[51.34,7.45],buellberg:[51.38,7.32],dortmund:[51.42,7.47],witberg:[51.44,7.34],hemer:[51.36,7.79],iserlohn:[51.36,7.69],hagen2:[51.33,7.46],iserlohn2:[51.36,7.71],ibenstein:[52.17,8.04],deikamm:[52.26,9.47],wuppertal:[51.22,7.11]};
var WXFIX=(()=>{try{return localStorage.getItem('miworu_wxfix')==='1';}catch(_){return false;}})();
var WXSTORM=(()=>{try{return localStorage.getItem('miworu_wxstorm')==='1';}catch(_){return false;}})(),WXLSTORM=false,STORMFX=false;   // Gewitter: Sturm, Starkregen, Blitze, Boeen mit fliegendem Laub (WXLSTORM: Live-Wetter meldet Gewitter)
function STORM(){return !!(WXSTORM||WXLSTORM)&&WX===2;}   // "Schlecht": fester, leichter Nieselregen
let WXSNOWM=false,WXLSNOW=false,WXAUTM=false,WXMOON=MOON;try{WXSNOWM=localStorage.getItem('miworu_wxsnow')==='1';WXAUTM=localStorage.getItem('miworu_wxaut')==='1';}catch(_){}   // Wetter "Schnee": Winterlook mit leichtem Schneefall; WXLSNOW: Live-Wetter meldet gerade Schnee
function WXLBL(){if(WX===2)return WXR<0.8?'Leichter Regen':WXR>1.3?'Starkregen':'Regen';if(WX===0)return WXC>0.8?'Bedeckt':WXC>0.5?'Wolkig':WXC>0.2?'Heiter':'Klar';return WXN[WX];}
const WXL=()=>NOIR?'Schwarzweiß':WXMOON?'Mondschein':WXSNOWM?'Schnee':WXAUTM?'Herbst':WXSTORM?'Gewitter':WXFIX?'Regen':WXLIVE?'Live'+(WXLIVEOK?(WXLSNOW?' · Schnee':WXLSTORM&&WX===2?' · Gewitter':' · '+WXLBL()):' …'):'Sonnig';
function wxApply(){if(BK)applySun(true);else applyWXOther();applyQ();stormSync();}
async function wxFetch(){
  if(!WXLIVE)return;
  const pos=WXPOS[RT&&RT.dem]||[51.5,7.5];
  try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+pos[0]+'&longitude='+pos[1]+'&current=weather_code,precipitation,cloud_cover',{cache:'no-store'});if(!r.ok)throw 0;const j=await r.json(),c=j.current||{},wc=c.weather_code|0,pr=+c.precipitation||0,cl=clamp((+c.cloud_cover||0)/100,0,1);
    // WMO-Code: 45/48 Nebel; 51-67 Niesel/Regen; 80-82 Schauer; 95-99 Gewitter; 71-77 Schnee (als Nebel/Dunst); sonst klar
    const snow=(wc>=71&&wc<=77)||wc===85||wc===86;
    let w=0;if(wc===45||wc===48)w=1;if(!snow&&((wc>=51&&wc<=67)||(wc>=80&&wc<=82)||wc>=95||pr>=0.1))w=2;
    // Regenstaerke: Code (leicht/maessig/stark) bzw. Niederschlagsmenge; 0.5 leicht, 1 maessig (bisheriger Look), 1.7 stark
    let rr=1;if(w===2){const byCode=[51,56,61,66,80].includes(wc)?0.5:[55,57,65,67,82].includes(wc)||wc>=95?1.7:[53,63,81].includes(wc)?1:0,byPr=pr<0.3?0.5:pr<2?1:1.7;rr=byCode||byPr;}
    if(!WXLIVE)return;WX=w;WXC=snow?0:cl;WXR=rr;WXLIVEOK=true;WXLSTORM=!snow&&wc>=95;
    if(snow!==WXLSNOW){WXLSNOW=snow;if(snow)seasonSet(2);else if(SEAS===2)seasonSet(0);}   // echter Schneefall: Winterlook, danach wieder zurueck
    wxApply();hintHud.k=null;}
  catch(e){if(WXLIVE){WX=0;WXC=0;WXR=1;WXLIVEOK=false;wxApply();hintHud.k=null;}}
}
setInterval(()=>{if(WXLIVE)wxFetch();},15*60*1000);
function wxSaveFlags(){try{localStorage.setItem('miworu_wxl',WXLIVE?'1':'0');localStorage.setItem('miworu_wxfix',WXFIX?'1':'0');localStorage.setItem('miworu_wxstorm',WXSTORM?'1':'0');localStorage.setItem('miworu_wxsnow',WXSNOWM?'1':'0');localStorage.setItem('miworu_wxaut',WXAUTM?'1':'0');localStorage.setItem('miworu_moon',MOON?'1':'0');localStorage.setItem('miworu_noir',NOIR?'1':'0');}catch(_){}}
function setNoirAmb(){setMoonAmb(true);NOIR=true;wxSaveFlags();nightApply();hintHud.k=null;}   // Ambiente Schwarzweiss: wie Mondschein (Licht an, Nebel), aber grau, kontrastreich und dunkler
function setMoonAmb(on){   // Ambiente Mondschein: Licht und Nightride-Look gehen an, beim Wechsel zurueck in einen Tagesmodus wieder aus
  if(!MW)return;
  WXMOON=on;MOON=on;NOIR=false;
  if(on){WXLIVE=false;WXFIX=false;WXSTORM=false;WXSNOWM=false;WXAUTM=false;WXLSNOW=false;WXLSTORM=false;WXC=0;WXR=1;WX=0;WXLIVEOK=false;if(SEAS!==0)seasonSet(0);
    NIGHT_MAN=true;NIGHT_SUP=false;NIGHT=true;try{localStorage.setItem('miworu_night','1');}catch(_){}}
  else{NIGHT_MAN=false;NIGHT=NIGHT_AUTO&&!NIGHT_SUP;try{localStorage.setItem('miworu_night','0');}catch(_){}}
  AMB_SUNNY=!on;wxSaveFlags();wxApply();nightApply();hintHud.k=null;
}
function ambLogo(){   // Ambiente gewechselt: statt Text das passende Logo 2 s einblenden
  toastEl.textContent='Ambiente: '+(NOIR?'Schwarzweiß (Licht an, dunkel, hoher Kontrast, Wind)':WXMOON?'Mondschein (Licht an, kühles Mondlicht, Nebelschwaden)':WXSNOWM?'Schnee (leichter Schneefall)':WXAUTM?'Herbst (Laubfarben, fallendes Laub)':WXSTORM?'Gewitter (Sturm, Starkregen, Blitze, Böen mit Laub)':WXFIX?'Regen (leichter Regen)':WXLIVE?'Live (wird geladen …)':'Sonnig (Sonne scheint, je nach Tageszeit)');
  toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1500);
}
function cycleWXFinish(){ambLogo();}
/* Moduswechsel: Wort gross und bildschirmfuellend einblenden (Ambient, Time of day, Level, Ebike) */
(function(){
  const bw=document.createElement('div');bw.id='bigword';document.body.appendChild(bw);
  let bt=0,last='';
  function show(w){
    w=String(w||'').toUpperCase().trim();if(!w)return;
    bw.innerHTML='<span>'+w.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span>';
    const sp=bw.firstChild;bw.classList.remove('on');sp.style.fontSize='10vw';
    sp.style.fontSize='100px';const f=100*(innerWidth*0.94)/Math.max(1,sp.scrollWidth);
    sp.style.fontSize=Math.min(f,innerHeight*0.6)+'px';
    void bw.offsetWidth;bw.classList.add('on');clearTimeout(bt);bt=setTimeout(()=>bw.classList.remove('on'),1100);
  }
  window.__bigWord=show;
  const re=/^(Ambiente|Tageszeit|Stufe|E-Bike):\s*([^(]+?)\s*(\(|$)/;
  new MutationObserver(()=>{
    const te=document.getElementById('toast');const t=te.textContent||'';if(t===last)return;last=t;
    let inMenu=false;try{inMenu=ov.style.display!=='none';}catch(_){}
    const m=re.exec(t);if(!m)return;
    if(m[1]==='Ambiente'){if(!inMenu){show(m[2]);te.classList.remove('on');}}   // nur Ambient gross; der gruene Hinweis entfaellt dann
    else if(t.indexOf('(')>=0){last=m[1]+': '+m[2];te.textContent=last;}   // sonst normaler Hinweis, ohne Erklaerung
  }).observe(document.getElementById('toast'),{childList:true,characterData:true,subtree:true});
})();

function cycleWX(){   // Aus -> Live -> Schlecht (leichter, dauerhafter Nieselregen) -> Schnee (Winterlook, leichter Schneefall) -> Aus
  if(NOIR){setMoonAmb(false);cycleWXFinish();return;}   // Schwarzweiss -> Sonnig: Licht aus, Tagesmodus
  if(WXMOON){setNoirAmb();cycleWXFinish();return;}   // Mondschein -> Schwarzweiss
  if(WXSNOWM&&MW){WXSNOWM=false;if(SEAS!==0)seasonSet(0);setMoonAmb(true);cycleWXFinish();return;}   // Schnee -> Mondschein (nur Bergkamen): Licht an
  const wasSeason=WXSNOWM||WXAUTM||WXLSNOW;
  if(WXSNOWM){WXSNOWM=false;}else if(WXAUTM){WXAUTM=false;WXSNOWM=true;}else if(!WXLIVE&&!WXFIX&&!WXSTORM){WXLIVE=true;}else if(WXLIVE){WXLIVE=false;WXFIX=true;}else if(WXFIX){WXFIX=false;WXSTORM=true;}else{WXSTORM=false;WXAUTM=true;}
  WXLSNOW=false;WXLSTORM=false;WXC=0;WXR=1;
  try{localStorage.setItem('miworu_wxl',WXLIVE?'1':'0');localStorage.setItem('miworu_wxfix',WXFIX?'1':'0');localStorage.setItem('miworu_wxstorm',WXSTORM?'1':'0');localStorage.setItem('miworu_wxsnow',WXSNOWM?'1':'0');localStorage.setItem('miworu_wxaut',WXAUTM?'1':'0');}catch(_){}
  AMB_SUNNY=!(WXLIVE||WXFIX||WXSTORM||WXSNOWM||WXAUTM);
  if(WXSNOWM){WX=0;WXLIVEOK=false;seasonSet(2);wxApply();}else if(WXAUTM){WX=0;WXLIVEOK=false;seasonSet(1);wxApply();}else if(wasSeason&&SEAS!==0)seasonSet(0);
  if(WXSNOWM||WXAUTM){}else if(WXLIVE){WXLIVEOK=false;wxFetch();}else if(WXFIX||WXSTORM){WX=2;WXLIVEOK=false;wxApply();}else{WX=0;WXLIVEOK=false;wxApply();}
  hintHud.k=null;toastEl.classList.remove('on');ambLogo();
  if(WXLIVE)setTimeout(()=>{if(WXLIVEOK){toastEl.textContent='Wetter live: '+WXLBL();toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1600);}},1500);}
if(WXLIVE)setTimeout(wxFetch,600);else if(WXFIX||WXSTORM){WX=2;setTimeout(wxApply,600);}

// ================= Zustand, Eingabe, Physik =================
const M=95,CDA=0.38,RHO=1.2,GRAV=9.81,BRAKE=260;
const keys={};
let running=false,inputMode='keyboard',st;
const trainer=new Trainer(),click=new ClickPad(),hrm=new HeartRate(),REC=new Rec(),VIT={hr:0,kcal:0};let paused=false,gear=0,bleMsg='',lastMenu=null;   // gear: virtuelle Schaltung = Widerstand in %-Steigung (+/-)
let vit2El=null,gearUsed=false,toastT=0,AUTOM=false;
const DIFFN={1:'Leicht',2:'Normal',3:'Hardcore',4:'Eskalation'};
let diff=1;try{const v=+localStorage.getItem('miworu_diff');if(v>=1&&v<=4)diff=v;}catch(e){}   // Schwierigkeit: 1 Leicht (Steigungen zählen 40 %), 2 Normal
let FPSCAP=quality===3?30:0;try{if(+localStorage.getItem('miworu_fps')===30&&quality===1)FPSCAP=30;}catch(e){}   // Bildrate: 0 = frei (Bildschirm-Takt), 60 oder 30
let EBIKE=false,EBM=0;const EBN=['aus','Eco','Mid','High'],EBF=[0,0.6,1.0,1.8],EBW=[0,230,270,300];try{EBM=+localStorage.getItem('miworu_ebm');if(!(EBM>=0&&EBM<=3))EBM=0;if(localStorage.getItem('miworu_ebm')==null&&localStorage.getItem('miworu_ebike')==='1')EBM=2;}catch(e){}EBIKE=EBM>0;   // Stufen nach dem echten EMTB: Eco 60 % / 230 W, Mid 100 % / 270 W, High 180 % / 300 W Assist   // E-Bike: Motor schiebt bis 26 km/h an (nur beim Treten, bergauf begrenzt), bergab darf man schneller sein
document.body.classList.toggle('ebike',EBIKE);
function setEbm(k){EBM=k;EBIKE=k>0;try{localStorage.setItem('miworu_ebm',String(k));localStorage.setItem('miworu_ebike',EBIKE?'1':'0');}catch(e){}document.body.classList.toggle('ebike',EBIKE);if(window.__ensureEbHint)window.__ensureEbHint();toastEl.textContent='E-Bike: '+(EBIKE?EBN[EBM]+' (Motor bis 26 km/h)':'aus');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1400);}
function toggleEbike(){setEbm((EBM+1)%4);return;EBIKE=!EBIKE;try{localStorage.setItem('miworu_ebike',EBIKE?'1':'0');}catch(e){}document.body.classList.toggle('ebike',EBIKE);if(window.__ensureEbHint)window.__ensureEbHint();toastEl.textContent='E-Bike: '+(EBIKE?'an (Motor bis 26 km/h)':'aus');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1400);}
// Uebersetzung (Taste G): rechnet die Steigung am Trainer auf das eigene Ritzelpaket um. Spiel-Tempo kommt weiter aus den Watt, nur der Widerstand/die Trittfrequenz aendert sich.
// Rennrad-Modus: Wer auf dem Trainer nur eine Rennrad-Uebersetzung hat, faehrt virtuell eine MTB-Uebersetzung (Kettenblatt 32, Kassette 10-51: leichtester Gang 32/51 = 0,63). Faktor = 0,63 / leichtester Rennrad-Gang: kompakt 50/34 mit 11-28: 34/28 = 1,21 -> 0,52; Standard 53/39 mit 11-25: 39/25 = 1,56 -> 0,40
const RATN=['MTB','Rennrad kompakt','Rennrad Berg'],RATF=[1,0.52,0.4],RATG=['10–51','50/34 · 11–28','53/39 · 11–25'];let RAT=0;try{const v=+localStorage.getItem('miworu_ratio');if(v>=0&&v<RATF.length)RAT=v;}catch(e){}
function cycleRat(){RAT=(RAT+1)%RATF.length;try{localStorage.setItem('miworu_ratio',RAT);}catch(e){}
  toastEl.textContent='Übersetzung: '+RATN[RAT]+(RAT?' ('+RATG[RAT]+' → wie MTB 10–51, Widerstand ×'+String(RATF[RAT]).replace('.',',')+')':' (voller Widerstand)');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1600);
  if(window.__ensureRat)window.__ensureRat();}
const gearF=(neutral)=>(gear<0?Math.pow(1.26,gear):1+gear*0.09)*(neutral?1:(diff===1?0.4:(diff===3?1.2:(diff===4?1.35:1))))*RATF[RAT];   // Faktor auf die Steigung: Gang x Schwierigkeit x Uebersetzung
function setDiff(d){diff=d;try{localStorage.setItem('miworu_diff',d);}catch(e){}gearHud.k=null;hintHud.k=null;toastEl.textContent='Schwierigkeit: '+DIFFN[d];toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1200);}
const gearEl=document.getElementById('gear'),toastEl=document.getElementById('toast'),hintEl=document.getElementById('hint');
function shift(d){
  if(!click.devs.length)return;   // Gangwahl nur mit gekoppelter Bluetooth-Schaltung (Zwift Click); Tastatur und Trainer ohne Click fahren immer im neutralen Gang
  const ng=clamp(gear+d,-6,5);gearUsed=true;   // 12 Gänge: Stufen -6..5 = Anzeige 1..12
  const n=ng+7;
  if(ng===gear){toastEl.textContent=(d>0?'Schwerster Gang · ':'Leichtester Gang · ')+n;}
  else{gear=ng;AUDIO.gear();SHK.vy+=0.12*d;toastEl.textContent=(d>0?'▲ ':'▼ ')+'Gang '+n+(d>0?' · schwerer':' · leichter');}
  toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),900);
}
function hintHud(){
  const key=diff+'|'+quality+'|'+FPSCAP+'|'+WX+'|'+WXLIVE+'|'+WXLIVEOK+'|'+AUDIO.label+'|'+AUDIO.hub+'|'+NIGHT+'|'+SEAS+'|'+WXSNOWM+'|'+WXLSNOW+'|'+WXMOON+'|'+NOIR;if(hintHud.k===key)return;hintHud.k=key;
  hintEl.innerHTML=[1,2,3,4].map(n=>'<button type="button" data-act="d'+n+'"'+(diff===n?' class="on"':'')+'><b>'+n+'</b>'+DIFFN[n]+'</button>').join('')+'<button type="button" data-act="q"><b>Q</b>Grafik '+qLabel()+'</button><button type="button" data-act="n"><b>N</b>Ton '+AUDIO.label+'</button><button type="button" data-act="w"><b>A</b>Ambiente '+WXL()+'</button><button type="button" data-act="v"><b>V</b>Vollbild</button><button type="button" data-act="f"><b>F</b>Freilauf '+(AUDIO.hub?AUDIO.hub:'aus')+'</button>'+(BK?'<button type="button" data-act="l" style="display:none"><b>T</b>Zeit</button>':'');   // nur Vorlage fuer die Zeit- und E-Bike-Knoepfe (wird unten kopiert)
}
function gearHud(){
  hintHud();
  if(!click.devs.length){gearEl.style.display='none';gearHud.k=null;return;}
  gearEl.style.display='block';
  const key=gear+'|'+click.connected+'|'+diff+'|'+quality;if(gearHud.k===key)return;gearHud.k=key;
  let bars='';for(let k=0;k<12;k++)bars+='<i class="'+(k===gear+6?'on':'')+'" style="height:'+(8+k*1.8)+'px"></i>';
  gearEl.innerHTML='<div class="lbl">GANG · <span class="dif d'+diff+'">'+DIFFN[diff].toUpperCase()+'</span>'+(click.connected?' · CLICK ✓':' · CLICK getrennt …')+'</div>'+'<div class="gn">'+(gear+7)+'<small>/ 12</small></div><div class="bars">'+bars+'</div>';
}
click.onShift=shift;click.watch();
setInterval(()=>{if(trainer.connected&&trainer.dev&&trainer.dev.gatt&&!trainer.dev.gatt.connected){trainer.connected=false;trainer.canControl=false;trainer.power=0;trainer.status='Verbindung verloren';trainer.onChange();}},2000);
click.onNote=t=>{toastEl.textContent=t;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),3500);};
let bleKey='';
const bleChange=()=>{document.body.classList.toggle('trainer',!!trainer.connected);if(trainer.connected)inputMode='trainer';else if(inputMode==='trainer')inputMode='keyboard';const ck=click.connected+'|'+click.devs.length;if(bleKey.indexOf(ck)<0&&bleMsg.indexOf('Click')===0)bleMsg='';const k=trainer.connected+'|'+ck+'|'+bleMsg;if(k===bleKey)return;bleKey=k;if(ov.style.display!=='none'&&lastMenu&&!helpOpen)menu(lastMenu[0],lastMenu[1]);};
trainer.onChange=bleChange;click.onChange=bleChange;   // nur noch Lenkeransicht (Cockpit)
const CK_STAND=[1,3,0,900,30];
// Neuer Lenker: leichtes Filmkorn ueber dem Lenker und ein sich drehender Stollenreifen (Draufsicht), beides deckungsgleich mit dem Lenkerbild
const CKT=document.createElement('div'),CKG=document.createElement('div'),CKM=document.createElement('div'),CKS=document.createElement('div'),CKD=document.createElement('div'),CKP=document.createElement('div'),CKW=document.createElement('div');
CKW.className='ckfx';CKW.id='ckwrap';CKW.style.display='none';document.getElementById('cockpit').after(CKW);
const LK3=new URLSearchParams(location.search).get('lenker')!=='0';   // echte Lenker-Fotos (13 Stellungen) statt gedrehtem Einzelbild; ?lenker=0 = altes Verhalten
let LKMK='';const LKF={};   // Lenkerstellungen: l6..l1 (links), r1..r6 (rechts); c = Mitte; Zwischenbilder aus den Fotos errechnet
if(LK3){document.getElementById('cockpit').src='/assets/ui/cockpit3_c.webp';
  for(const n of ['l6','l5','l4','l3','l2','l1','r1','r2','r3','r4','r5','r6']){const e=document.createElement('img');e.id='lk'+n;e.className='c2 lk3';e.src='/assets/ui/cockpit3_'+n+'.webp';e.draggable=false;e.style.display='none';try{e.decode().catch(()=>{});}catch(_){}document.getElementById('cockpit').after(e);LKF[n]=e;}}
const CKB=document.createElement('div');CKB.id='ckbike';
const CKB2=document.createElement('div');CKB2.id='ckbike2';
const CKH=document.createElement('div');CKH.id='ckgloves';   // nasse Handschuhe: Handruecken werden dunkler
[CKT,CKM,CKP,CKB,CKB2,CKH,CKS,CKG].forEach(d=>{d.className='ckc';CKW.appendChild(d);});
{// nasse Handschuhe: nur kleine dunkle Tropfen auf dem Handruecken (helle Handschuhflaeche im Lenkerbild), nicht auf Jacke, Unterseite oder Lenker
  const src=new Image();src.onload=()=>{const W=1500,H=364,t=document.createElement('canvas');t.width=W;t.height=H;const tg=t.getContext('2d');tg.drawImage(src,0,0,W,H);const px=tg.getImageData(0,0,W,H).data;
    const c=document.createElement('canvas');c.width=750;c.height=182;const g=c.getContext('2d');
    [[128,268,36,152],[1196,1332,58,186]].forEach(([x0,x1,y0,y1])=>{for(let k=0,n=0;k<4000&&n<150;k++){const x=x0+Math.random()*(x1-x0),y=y0+Math.random()*(y1-y0),i=((y|0)*W+(x|0))*4;
      if(px[i+3]<230||(px[i]+px[i+1]+px[i+2])/3<92)continue;   // nur auf der hellen Handschuh-Oberflaeche
      n++;const s=0.45+Math.pow(Math.random(),2.2)*1.7;
      g.fillStyle='rgba('+(62+Math.random()*13|0)+','+(72+Math.random()*13|0)+','+(93+Math.random()*13|0)+','+(0.4+Math.random()*0.3).toFixed(2)+')';g.beginPath();g.ellipse(x/2,y/2,s,s*(0.8+Math.random()*0.7),Math.random()*3,0,6.3);g.fill();}});
    CKH.style.backgroundImage='url('+c.toDataURL()+')';};
  src.src='/assets/ui/cockpit2.png';}
// Matschspritzer am Rand des Blickfelds: wachsen wie der Dreck am Rad (CKBD), zwei Schichten, nur aussen
const CKE=[0,1].map(L=>{const d=document.createElement('div');d.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background-size:100% 100%;background-repeat:no-repeat';
  const W=640,H=360,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  for(let k=0,n=0;k<6000&&n<(L?26:16);k++){const x=Math.random(),y=Math.random()*0.8,e=Math.max(Math.abs(x-0.5)*2,Math.abs(y-0.4)*2.5);   // e: 0 Mitte, 1 Rand
    if(e<0.86||Math.random()>(e-0.8)*5)continue;n++;
    const px=x*W,py=y*H,s=(2+Math.pow(Math.random(),2)*9)*(0.7+0.3*e),a=0.55+Math.random()*0.3;
    for(let j=0;j<4;j++){const ox=(Math.random()-0.5)*s*1.6,oy=(Math.random()-0.5)*s*1.2,r=s*(0.35+Math.random()*0.5);g.fillStyle='rgba('+(40+Math.random()*14|0)+','+(31+Math.random()*10|0)+','+(22+Math.random()*8|0)+','+a.toFixed(2)+')';g.beginPath();g.ellipse(px+ox,py+oy,r,r*(0.7+Math.random()*0.5),Math.random()*3,0,6.3);g.fill();}}
  d.style.backgroundImage='url('+c.toDataURL()+')';document.getElementById('wrap').appendChild(d);return d;});
const FORK=document.createElement('img');FORK.id='cockfork';FORK.className='c2';FORK.src='/assets/ui/cockpit2.png';FORK.draggable=false;FORK.style.display='none';document.getElementById('cockpit').after(FORK);
CKT.id='cktire';CKP.id='ckspray';CKG.id='ckgrain';CKM.id='ckmud';CKS.id='cksheen';CKD.id='ckdapple';
{const c=document.createElement('canvas');c.width=20;c.height=14;const g=c.getContext('2d');   // Stollenmuster: dunkle Klotzchen mit heller Kante
  g.fillStyle='rgba(0,0,0,0.62)';g.fillRect(0,0,20,14);g.fillStyle='rgba(205,205,200,0.55)';
  g.fillRect(1,1,8,5);g.fillRect(11,8,8,5);g.fillStyle='rgba(30,30,30,0.7)';g.fillRect(2,5,7,1.5);g.fillRect(12,12,7,1.5);
  CKT.style.backgroundImage='url('+c.toDataURL()+')';}
{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');   // Schlammspritzer fuer den Reifen
  for(let k=0;k<130;k++){const x=Math.random()*64,y=Math.random()*64,r=0.8+Math.random()*2.7;g.fillStyle='rgba('+(60+Math.random()*20|0)+','+(50+Math.random()*18|0)+','+(38+Math.random()*12|0)+','+(0.55+Math.random()*0.45).toFixed(2)+')';g.beginPath();g.ellipse(x,y,r,r*(0.6+Math.random()*0.8),Math.random()*3,0,6.3);g.fill();}
  CKM.style.backgroundImage='url('+c.toDataURL()+')';}
{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,128,128);   // Licht-und-Schatten-Flecken (Blaetterdach)
  for(let k=0;k<26;k++){const x=Math.random()*128,y=Math.random()*128,r=6+Math.random()*16;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(0,0,0,0.85)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
  CKD.style.backgroundImage='url('+c.toDataURL()+')';}
{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');   // Wassertropfen, die vom Reifen spritzen
  for(let k=0;k<40;k++){const x=Math.random()*64,y=Math.random()*64,r=1+Math.random()*3.4;g.fillStyle='rgba(225,238,248,'+(0.45+Math.random()*0.45).toFixed(2)+')';g.beginPath();g.ellipse(x,y,r*0.8,r*(1.2+Math.random()*1.4),0,0,6.3);g.fill();}
  CKP.style.backgroundImage='url('+c.toDataURL()+')';}
{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');   // Matschspritzer auf Lenker, Gabel und Vorbau
  for(let k=0;k<280;k++){const x=Math.random()*128,y=Math.random()*128,r=0.6+Math.random()*2.6;g.fillStyle='rgba('+(58+Math.random()*18|0)+','+(50+Math.random()*16|0)+','+(38+Math.random()*12|0)+','+(0.6+Math.random()*0.4).toFixed(2)+')';g.beginPath();g.ellipse(x,y,r,r*(0.5+Math.random()*0.9),Math.random()*3,0,6.3);g.fill();
    if(Math.random()<0.35){for(let j=0;j<4;j++){g.beginPath();g.arc(x+(Math.random()-0.5)*14,y+(Math.random()-0.5)*14,0.6+Math.random()*1.3,0,6.3);g.fill();}}}
  CKB.style.backgroundImage=CKB2.style.backgroundImage='url('+c.toDataURL()+')';}
let CKDIRT=0,CKSPR=0,CKBD=0,CKBM=0,CKWET=0;
let GRAINS=[];{for(let k=0;k<4;k++){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);
  for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255|0;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}g.putImageData(d,0,0);GRAINS.push('url('+c.toDataURL()+')');}}
let CKPH=0,CKLT=0,CKGT=0,CKGI=0;
let STD=0;   // Fahrer steht auf (0..1): bergab und schnell
const CKENV={gr:0,fd:0,surf:0,pud:false,spike:0,fx:0,fv:0,pvy:0};
// Federgabel: Stoesse (Impuls aus dem Cockpit-Ruckeln) und Bremsen druecken die Gabel zusammen, Lenker taucht ueber der Gabel ab
function forkComp(dt){const d=SHK.vy-CKENV.pvy;CKENV.pvy=SHK.vy;if(Math.abs(d)>0.02)CKENV.fv+=Math.min(1.5,Math.abs(d))*30;CKENV.fv+=(-300*CKENV.fx-11*CKENV.fv)*dt;CKENV.fx+=CKENV.fv*dt;CKENV.fx=Math.max(-0.2,Math.min(1.4,CKENV.fx));return Math.max(0,CKENV.fx+(BRK||0)*0.6);}
function updateCockFx(now,deg){
  const dt=Math.min(0.05,Math.max(0,(now-CKLT)/1000));CKLT=now;
  const tf=cockpitEl.style.transform,v=Math.max(0,st.v||0);
  CKPH=(CKPH+v*dt*34)%1000;   // Stollen laufen mit dem Tempo nach vorn (nach oben im Bild)
  // Dreck am Reifen: Pfuetze = Spritzer, Trail/Schotter und Regen = langsam mehr, Asphalt = trocknet/wird abgeschleudert
  const tgt=CKENV.surf===2?0.55:CKENV.surf===1?0.25:0;
  if(CKENV.pud&&v>1)CKENV.spike=Math.min(1,CKENV.spike+dt*1.8*Math.min(1,v/6));
  CKENV.spike=Math.max(0,CKENV.spike-dt*0.16);
  const want=Math.max(Math.min(1,tgt+WXS.rain*0.2*(CKENV.surf?1:0.5)),CKENV.spike);
  CKDIRT+=(want-CKDIRT)*Math.min(1,dt*(want>CKDIRT?1.6:0.12))*(v>0.5?1:0.2);
  CKSPR+=(((CKENV.pud&&v>1)?Math.min(1,v/7):0)-CKSPR)*Math.min(1,dt*(CKENV.pud?9:3.5));   // Spritzwasser nur waehrend der Pfuetze, klingt schnell ab
  CKP.style.opacity=Math.min(1,CKSPR*1.1).toFixed(2);CKP.style.backgroundPosition=((CKPH*0.37)%64).toFixed(1)+'px '+(-(CKPH*1.6)%64).toFixed(1)+'px';
  CKBD=Math.min(0.1+0.7*Math.min(1,st.pos/TOTAL),CKBD+(CKENV.mud&&v>1?dt*0.046*Math.min(1.7,v/5)*(CKENV.gr<-1?1+Math.min(2,-CKENV.gr/4):(CKBD<0.2?(CKENV.gr>2?0.3:0.55):0)):0));if(WXS.rain&&CKENV.surf>0&&v>1.5&&!CKENV.mud)CKBD=Math.min(0.1+0.7*Math.min(1,st.pos/TOTAL),CKBD+dt*0.012*Math.min(1.5,v/6)*(CKENV.surf===2?1:0.5)*(CKENV.gr<-3?1.6:1));   // Regen: Trail und Schotter spritzen auch ohne Pfuetze langsam Dreck aufs Rad
  CKBM=Math.max(CKBM,CKBD);   // Matsch sammelt sich an
  // Matsch am Rad geht nie wieder weg: nur mehr, bis zum Maximum; gegen Ende der Tour kommt eine zweite, dichtere Spritzerschicht dazu
  CKE[0].style.opacity=Math.min(0.85,Math.max(0,CKBD-0.12)*1.4).toFixed(2);CKE[1].style.opacity=Math.min(0.85,Math.max(0,CKBD-0.4)*2).toFixed(2);
  CKB.style.opacity=Math.min(1,CKBD*1.15).toFixed(2);CKB2.style.opacity=Math.max(0,Math.min(0.9,(CKBD-0.55)*2.2)).toFixed(2);
  {const wt=WX===2?(WXFIX?0.75:1):0;if(CKENV.pud&&v>1)CKWET=Math.min(Math.max(wt,0.55),CKWET+dt*0.12*Math.min(1,v/6));CKWET+=(wt-CKWET)*Math.min(1,dt*(wt>CKWET?0.05:(WX===0?0.012:0.005)));CKH.style.opacity=Math.min(1,CKWET*1.6).toFixed(3);}   // Regen: nach etwa einer Minute sichtbar nass, trocknet langsam
  const k=Math.max(0.3,1-v/16);                 // bei hohem Tempo weichere, verwischte Stollen
  const bgp='0 '+(-(CKPH%14)*0.11).toFixed(3)+'vw';
  CKW.style.transform=tf;CKW.style.display='block';
  CKT.style.backgroundPosition=bgp;CKT.style.opacity=k.toFixed(2);
  CKM.style.backgroundPosition='0 '+(-(CKPH%64)*0.11*0.5).toFixed(2)+'vw';CKM.style.opacity=Math.min(0.92,CKDIRT*1.35).toFixed(2);
  // Spiegelungen / Licht: Himmelsreflex wandert mit Lenkung und Blickrichtung zur Sonne, Blaetterdach wirft Flecken, Nacht und Nebel daempfen
  camera.getWorldDirection(_sv);
  const sf=Math.max(0,_sv.x*SUN.x+_sv.z*SUN.z)/Math.max(0.001,Math.hypot(SUN.x,SUN.z)),day=WXS.day==null?1:WXS.day;
  const clear=(1-WXS.fog*0.6)*(1-WXS.rain*0.5)*(WX===2?0.15:1),forest=Math.min(1,CKENV.fd||0);
  const gx=50+deg*2.2+Math.sin(now*0.0003)*6,glint=day*clear*(0.18+0.5*sf*sf)*(1-forest*0.55)+WXS.rain*0.14;
  CKS.style.backgroundPosition=gx.toFixed(1)+'% 0';CKS.style.opacity='0';   // Himmelsreflex auf dem Rahmen abgeschaltet (stoerte); zum Reaktivieren: Math.min(0.85,glint).toFixed(2)
  {
    const fxv=quality>1?'block':'none';if(fxv!==CKENV.fxv){CKENV.fxv=fxv;CKS.style.display=fxv;CKG.style.display='none';}}   // Filmkorn (flimmerte fein ueber dem Rahmen) dauerhaft aus
  if(now-CKGT>70){CKGT=now;CKGI=(CKGI+1)%4;CKG.style.backgroundImage=GRAINS[CKGI];CKG.style.backgroundPosition=((Math.random()*128)|0)+'px '+((Math.random()*128)|0)+'px';}
}
function applyCockpit(){const el=document.getElementById('cockpit');el.src=LK3?'/assets/ui/cockpit3_c.webp':'/assets/ui/cockpit2.png';el.classList.add('c2');}
applyCockpit();
const cockpitEl=document.getElementById('cockpit'),glowEl=document.getElementById('glow'),_cd=new THREE.Vector3(),_sv=new THREE.Vector3();
function reset(){VIT.hr=0;VIT.kcal=0;SHK.y=SHK.vy=SHK.r=SHK.vr=0;SHK.i=0;SHK.fi=0;SHK.w=SHK.wv=0;SHK.air=null;st={pos:0,v:0,x:0.4,power:0,t:0,crank:0.6,wheel:0,lean:0,bar:0,pitch:0,done:false};REC.reset();vanWait=12;VANS&&VANS.forEach(v=>{if(!v.parked){v.active=false;v.g.visible=false;}});}
reset();
// Vollbild: Esc beendet es (Browser), auf dem Tablet gibt es dafuer das X oben links
const isFS=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
{let lt=0;document.addEventListener('touchend',e=>{   // Handy/Tablet: schnell doppeltippen schaltet Vollbild an bzw. aus (nicht auf Knoepfen, Karte, Profil und Menue-Feldern)
  const tg=e.target;if(tg&&tg.closest&&tg.closest('button,a,input,select,textarea,#prof,#mini,.panel,.mine'))return;
  const n=performance.now();if(n-lt<320){lt=0;if(e.cancelable)e.preventDefault();toggleFS();}else lt=n;},{passive:false});}
function toggleFS(){
  const d=document,el=d.documentElement;
  try{
    if(isFS()){(d.exitFullscreen||d.webkitExitFullscreen).call(d);}
    else{const rq=el.requestFullscreen||el.webkitRequestFullscreen;if(rq){const r=rq.call(el);if(r&&r.catch)r.catch(()=>{});}else{toastEl.textContent='Vollbild: auf dem iPad „Zum Home-Bildschirm“ nutzen';toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),2200);}}
  }catch(e){}
}
// Vollbild: kein Schliessen-Kreuz, Esc beendet das Vollbild wie im Browser ueblich (kein Tastatur-Lock)
try{if(navigator.keyboard&&navigator.keyboard.unlock)navigator.keyboard.unlock();}catch(e){}
window.addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].indexOf(e.key)>=0)e.preventDefault();
  keys[e.key]=true;
  if(e.key==='r'||e.key==='R')start();
  if(e.key==='Escape')pauseGame();
  if(e.key==='v'||e.key==='V')toggleFS();
  if(e.key==='q'||e.key==='Q')cycleQ();
  if(e.key==='n'||e.key==='N'){AUDIO.cycleSound();hintHud.k=null;toastEl.textContent='Sound: '+AUDIO.label;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1100);}
  if(e.key==='a'||e.key==='A'){if(e.shiftKey){AUTOM=!AUTOM;toastMsg('Automatik '+(AUTOM?'an: ↑ halten = 30 km/h, ohne Schalten':'aus'));}else cycleWX();}   // Shift+A: geheimer Automatikmodus
  if(e.key==='e'||e.key==='E')toggleEbike();
  if((e.key==='g'||e.key==='G')&&!(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName)))cycleRat();
  if(e.key==='t'||e.key==='T'){todSet((TODM+1)%6);toastMsg('Tageszeit: '+TODN[TODM]);}
  if((e.key==='m'||e.key==='M')&&!(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName)))toggleMoon();
  if(e.key==='f'||e.key==='F'){const h=AUDIO.cycleHub();hintHud.k=null;toastEl.textContent='Freilauf: '+(h?h+' Zähne':'aus');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1200);}
  if(e.key==='s'||e.key==='S')setDiff(diff%4+1);
  if(e.key==='+'||e.key==='PageUp')shift(1);
  if(e.key==='-'||e.key==='PageDown')shift(-1);
});
window.addEventListener('keyup',e=>{keys[e.key]=false;});
// Handy: kleiner Pfeil zum Vorwaertsfahren (gedrueckt halten = treten), sonst blendet die Oberflaeche alles Stoerende aus
{const PH=window.matchMedia&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=520;
 const TOUCH=window.matchMedia&&matchMedia('(pointer:coarse)').matches;   // Handy, iPad, Tablet: Gas- und Bremsknopf
 if(TOUCH){if(PH)document.body.classList.add('phone');document.body.classList.add('touch');const g=document.getElementById('goBtn');
  const on=e=>{e.preventDefault();keys.ArrowUp=true;g.classList.add('on');try{g.setPointerCapture(e.pointerId);}catch(_){}},off=()=>{keys.ArrowUp=false;g.classList.remove('on');};
  g.addEventListener('pointerdown',on);['pointerup','pointercancel','lostpointercapture'].forEach(ev=>g.addEventListener(ev,off));g.addEventListener('contextmenu',e=>e.preventDefault());
  const b=document.getElementById('brkBtn'),bon=e=>{e.preventDefault();keys.ArrowDown=true;b.classList.add('on');try{b.setPointerCapture(e.pointerId);}catch(_){}},boff=()=>{keys.ArrowDown=false;b.classList.remove('on');};
  b.addEventListener('pointerdown',bon);['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,boff));b.addEventListener('contextmenu',e=>e.preventDefault());}}
window.addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});

const liftEl=document.createElement('div');liftEl.id='lift';document.body.appendChild(liftEl);
function startLift(lf){
  st.lift={lf:lf,t:0,jumped:false};st.v=0;st.power=0;
  const mn=Math.floor(lf.sek/60),sc=String(lf.sek%60).padStart(2,'0');
  liftEl.innerHTML='<div class="lt"><span class="li">🚡</span><b>Bergbahn</b><i>▲ +'+lf.hm+' Hm · '+mn+':'+sc+' min</i></div>';
  liftEl.className='on';
}
function updateLift(dt){
  const L=st.lift;L.t+=dt;
  if(inputMode==='trainer'&&trainer.connected)trainer.setGrade(0,0.005,true);   // Rolle entlasten
  if(!L.jumped&&L.t>=1.6){L.jumped=true;st.pos=L.lf.b*SEG;st.x=Math.max(-1,Math.min(1,st.x));st.v=0;lastSec=-1;}
  if(L.t>=3.4)liftEl.className='out';
  if(L.t>=4.6){liftEl.className='';st.lift=null;st.v=1.5;}
}
function update(dt){
  if(!running){AUDIO.update(dt,{running:false,v:0,surf:0,pedal:0,brake:false,forest:0,rain:WXS.rain,day:WXS.day});return;}
  const kb=true;   // Tastatur geht immer, auch mit gekoppeltem Trainer
  const up=kb&&keys.ArrowUp,down=kb&&keys.ArrowDown,left=kb&&keys.ArrowLeft,right=kb&&keys.ArrowRight;
  if(LIFTS.length){   // Bergbahn: abblenden, kurz fahren lassen, oben wieder einblenden (Zeit zaehlt nicht)
    if(!st.lift){const lf=LIFTS.find(l=>st.pos>=l.a*SEG&&st.pos<l.b*SEG-6);if(lf)startLift(lf);}
    if(st.lift){updateLift(dt);return;}
  }
  const i=Math.min(N-1,Math.floor(st.pos/SEG)),dirt=SURF[i]===2;
  const tr=inputMode==='trainer'&&trainer.connected;
  update.kbX=update.kbX||0;if(up&&st.v<3.6)update.kbX=Math.min(200,update.kbX+55*dt);else update.kbX=Math.max(0,update.kbX-(up?90:400)*dt);update.kbP=up?300+update.kbX:0;   // Tastatur: normal 300 W; kommt man mit 300 W nicht voran (unter ca. 13 km/h, z. B. am Berg), legt die Leistung beim Halten bis auf 500 W zu und faellt zurueck, sobald es wieder rollt
  if(tr)st.power+=(Math.max(trainer.power,up?update.kbP:0)-st.power)*Math.min(1,dt*6);else st.power+=(update.kbP-st.power)*Math.min(1,dt*2.5);
  const gf=gearF();   // Gang x Schwierigkeit: Normal: leichtester Gang x0,25, schwerster x1,3; Leicht: alles x0,4
  const eg=Math.max(0,(GR[i]>0?GR[i]*gf+Math.max(0,gear)*0.25:Math.max(0,gear)*0.25*(GR[i]>-2?1:0))+(GR[i]>-2?(diff===3?0.8:diff===4?0.5:0):0));   // Abfahrten neutral; Hardcore/Eskalation auch auf flachen Stuecken mit etwas Grundlast
  const gmin=trainer.minGrade==null?-2:trainer.minGrade;   // Bereich bekannt: Trainer-Minimum; unbekannt: nur mild (-2 %) probieren. Kann der Trainer kein Gefaelle, bleibt es bei 0 %
  const egT=(GR[i]<-3&&gmin<0&&(GR[i]>-100))?Math.max(gmin,-Math.min(4,(-GR[i]-3)*0.6)):eg;   // Gefaelle ab 3 %: Widerstand sanft absenken (bis -4 %), damit die Beine das Gefaelle spueren
  const gmax=trainer.maxGrade,egB=egT>0&&click.connected?egT*1.15:egT,egG=(egB>0&&gmax!=null&&gmax<15)?gmax*Math.tanh(egB/gmax):egB;   // Trainer mit kleinem Bereich (D100 ~6 %): Widerstand weich anstauen statt hart abzuschneiden, damit Leicht/Normal/Hardcore/Eskalation auch dort verschieden schwer sind
  if(tr)trainer.setGrade(egG,(dirt?0.012:SURF[i]===1?0.009:0.005)*(diff===1?0.5:1));   // mit Zwift Click fuehlte es sich zu leicht an: Widerstand am Trainer +15 % (nur das Gefuehl, das Spieltempo bleibt gleich)
  const egS=Math.max(0,GR[i]);   // Tempo-Physik: echte Steigung, ohne Gang, Uebersetzung und Schwierigkeit. Gang/Uebersetzung/Schwierigkeit aendern nur den Widerstand am Trainer (eg), nicht das Tempo   // Tempo-Physik ohne Schwierigkeit: gleiche Watt + gleiche Steigung = gleiches Tempo (Leicht bis Eskalation, jeder Trainer); die Schwierigkeit wirkt nur auf den Widerstand am Trainer (eg)
  const climb=egS/100;            // Abfahrten neutral: zählen wie flach
  const v=st.v,vs=Math.max(v,0.55);   // kleine Mindestgeschwindigkeit: auch steile Rampen lassen sich aus dem Stand anfahren
  const dh=GR[i]<-2?0.35*Math.min(13,-GR[i]-1)/100*Math.min(1,(-GR[i]-2)/2)/1.2:0;   // Hangabtrieb ~35 % der echten Kraft (vorher ~20 % bei 12 %, bei sanftem Gefaelle noch weniger); 1/1,2, weil fres den Wert mit 1,2 multipliziert   // Gefaelle hilft: bergab sind ~30 km/h mit normaler Trittleistung moeglich (Trainer-Widerstand bleibt neutral)
  const vl=Math.min(VLIM[i],dirt?11.1:99),ab=v>vl?Math.min(M*3.5,M*(v-vl)*2.5):0;   // Auto-Bremse vor engen Kurven (greift nur, wenn man schneller ist als das Kurvenlimit)
  const fres=M*GRAV*((dirt?0.012:SURF[i]===1?0.009:0.005)+climb-dh*1.2)+0.5*RHO*CDA*v*v+(down?BRAKE:0)+ab;
  const pe=(egS>0&&gmax!=null&&gmax<15)?Math.max(0.4,gmax*Math.tanh(egS/gmax)/egS):1;   // nur von der echten Steigung abhaengig, nicht von Schwierigkeit, Gang oder Uebersetzung   // Trainer mit kleinem Bereich (D100): was er an Steigung nicht darstellen kann, tritt man fast widerstandslos, die Watt waeren zu billig. Die Watt fuers Tempo werden um diesen Anteil gekuerzt (KICKR: Faktor 1, nichts aendert sich)
  const pf=pe;   // Mittelweg: Trainer mit kleinem Widerstandsbereich (D100) bekommen an steilen Stellen nur teilweise Vortrieb aus den Watt (bei 6 % ca. 90 %, ab 12 % ca. 78 %), KICKR unveraendert. Vorher: Watt zaehlen immer voll: gleiche Watt + gleiche Steigung = gleiches Tempo, auf jedem Trainer
  if(!click.devs.length&&gear!==0){gear=0;gearHud.k=null;}   // ohne gekoppelte Schaltung immer neutraler Gang (gleiche Basis fuer alle, auch beim Zusammenfahren)
  const gcap=false?1.3*(15.2/3.6)*Math.pow(3.6,(gear+6)/11):99;   // Gang-Hoechsttempo +30 %; Automatik: kein Gang-Limit   // Hoechsttempo, das sich im Gang noch treten laesst (ca. 110 U/min, 29-Zoll-Rad): Gang 1 ~15 km/h, 4 ~21, 7 ~30, 10 ~42, 12 ~55; nur wenn die Schaltung benutzt wird (Click oder +/-)
  const gt=clamp((gcap-v)/1.5,0,1);   // ueber dem Gang-Tempo treibt der Tritt nicht mehr an; Gefaelle und Schwung duerfen schneller sein (Ausrollen)
  if(gcap<99&&v>gcap-0.4&&st.power>150&&st.t-(update.capT||-9)>8){update.capT=st.t;toastEl.textContent='Gang zu leicht für dieses Tempo · "+" = schwerer';toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),2200);}   // Schwierigkeit wirkt auf jeder Strecke: Leicht 1,6x Wirkung der Watt, Normal 1,0x (realistisch), Hardcore 0,93x (Steigungen 120 %), Eskalation 0,88x (Steigungen 135 %); frueher blieb das Rad bei Hardcore an steilen Rampen fast stehen
  const fmot=(EBIKE&&(st.power>15)&&v>=0&&v<7.22&&!down)?Math.min(260,Math.min(EBW[EBM],EBF[EBM]*st.power)/Math.max(v,2.5))*Math.min(1,(7.22-v)/1.4):0;   // E-Bike sanft: Motor gibt doppelt so viel dazu, wie du selbst trittst (max. 300 W, wie das echte EMTB), faedelt zwischen 21 und 26 km/h aus, kein Ausgleich des ganzen Fahrwiderstands mehr   // Motor haelt beim Treten auch an steilen Rampen 26 km/h (gleicht den Fahrwiderstand aus), darueber keine Hilfe   // Motor: max. 380 W, Hilfe endet bei 26 km/h, in jedem Gang; bergauf begrenzt die Motorleistung das Tempo
  window.__down=GR[i]<-2;   // fuer das Rehkitz-Rufen bergab (Audio)
  window.__motor=(EBIKE&&(st.power>15||(tr&&trainer.power>15))&&st.v>0.3)?Math.max(0,Math.min(1,(7.6-v)/0.35))*(0.6+0.4*Math.min(1,fmot/90))*(GR[i]>1?1:0.8):0;   // Motor (und Geraeusch) hoeren bei 26 km/h auf   // Motorbrummen beim Treten, bergauf am deutlichsten
  st.v=Math.max(0,v+(Math.min(st.power*pf*gt/vs,420)+fmot-fres)/M*dt);   // Zugkraft am Hinterrad gedeckelt (Traktion)
  if(st.power>15&&!down&&st.v<1.944)st.v=1.944;   // Mindesttempo 7 km/h beim Treten: jeder kommt jeden Berg hoch (auch mit wenig Watt, Rennrad-Uebersetzung oder Tastatur)
  if(!tr&&GRP.peer&&GRP_CODE){   // Groupride: Tastaturfahrer werden an die Mitte der Gruppe angeglichen (nie weit voraus, nie allein, holen auf, wenn sie zurueckliegen)
    const nw=performance.now(),o=GRP.live().filter(r=>nw-(r.t||0)<4000&&isFinite(r.d));
    if(o.length){const ds=o.map(r=>r.d).concat([st.pos]).sort((a,b)=>a-b),n=ds.length,c=n%2?ds[(n-1)/2]:(ds[n/2-1]+ds[n/2])/2,e=st.pos-c,ov=o.reduce((s,r)=>s+(r.v||0),0)/o.length;
      if(e>12){const cap=Math.max(0,ov+0.3);if(st.v>cap)st.v=Math.max(cap,st.v-4*dt);}
      else if(e<-12&&st.power>15&&!down)st.v=Math.min(9.7,st.v+0.8*dt*Math.min(3,(-e-12)/8));}
  }
  if(AUTOM&&up&&!down){const tv=30/3.6;if(st.v<tv)st.v=Math.min(tv,st.v+2.5*dt);}   // Automatikmodus: Pfeil hoch halten = 30 km/h, ohne Schalten (Kurven bremsen weiter ab)
  if(st.v<0.3&&eg>7&&st.power>15&&st.t-(update.hintT||-9)>7){update.hintT=st.t;toastEl.textContent='Zu steil für diese Leistung · "−" = leichterer Gang';toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),2600);}
  BRK+=((down&&st.v>1.5?1:0)-BRK)*Math.min(1,dt*5);
  {   // Kurventempo: Spitzkehren und enge Kurven nehmen sanft Tempo raus (Rollentrainer hat keine Bremse). Grenze aus Querbeschleunigung je Untergrund und Nässe
    let kmax=0;const la=Math.min(N-1,i+Math.ceil(st.v*1.4/SEG)+2);for(let j=i;j<=la;j++){const a=Math.abs(KV[j]);if(a>kmax)kmax=a;}
    const grip=(SURF[i]===0?4.6:SURF[i]===1?3.4:3.1)*(WX===2?0.8:1)*(WXSNOWM?0.75:1);
    const vc=Math.max(3.0,Math.sqrt(grip/Math.max(kmax,1e-3)));
    if(st.v>vc){st.v-=Math.min((st.v-vc)*0.9,2.2)*dt;}
    update.lat=Math.min(1,st.v*st.v*kmax/grip);
  }
  const off=Math.abs(st.x)>HW[i]+0.15;
  if(off)st.v*=Math.max(0,1-1.3*dt);
  const p0=st.pos;st.pos=Math.max(0,st.pos+st.v*dt);st.t+=dt;
  {   // Diagnose-Protokoll: einmal pro Sekunde eine Zeile (nur im Speicher; Menue -> Diagnose-Protokoll speichern)
    const dn=performance.now();update.dgN=(update.dgN||0)+1;
    if(!update.dgT)update.dgT=dn;
    if(dn-update.dgT>=1000){const el=(dn-update.dgT)/1000;update.dgT=dn;
      DIAG.add('F pos'+st.pos.toFixed(0)+' v'+(st.v*3.6).toFixed(1)+' W'+Math.round(st.power)+'/'+Math.round(trainer.power)+' c'+Math.round(trainer.cadence||0)+' tv'+(trainer.speed*3.6).toFixed(1)+' gr'+GR[i].toFixed(1)+' s'+SURF[i]+' G'+(gear+7)+' d'+diff+' r'+RAT+' eg'+eg.toFixed(1)+' snt'+(trainer._lastSent==null?'-':trainer._lastSent.toFixed(1))+' u'+(update.dgN/el).toFixed(0)+(tr?' T':' K')+' pf'+pf.toFixed(2)+' fl'+((st.power>15&&!down&&st.v<=1.95)?1:0)+' em'+(EBIKE?Math.round(fmot):'-')+' kx'+Math.round(update.kbX||0)+' P'+Math.round(st.power*pf)+(()=>{   // Auswertung Trainer-Vergleich: wirksame Watt (P), Abwertung (pf), Mindesttempo (fl), E-Bike-Motor (em), Tastatur-Reserve (kx), Gruppenlage (gp=m zur Mitte, gn=Mitfahrer, gv=Tempo der anderen km/h)
        if(!(GRP.peer&&GRP_CODE))return '';const nw=performance.now(),o=GRP.live().filter(r=>nw-(r.t||0)<4000&&isFinite(r.d));if(!o.length)return ' gn0';
        const ds=o.map(r=>r.d).concat([st.pos]).sort((a,b)=>a-b),n=ds.length,c=n%2?ds[(n-1)/2]:(ds[n/2-1]+ds[n/2])/2;
        return ' gp'+(st.pos-c).toFixed(0)+' gn'+o.length+' gv'+(o.reduce((s,r)=>s+(r.v||0),0)/o.length*3.6).toFixed(1);})());
      update.dgN=0;}
  }
  if(false&&MW&&DARK&&!NIGHT&&st.t-(update.darkT===undefined?-99:update.darkT)>40){update.darkT=st.t;toastEl.textContent='Es ist dunkel · Taste L: Nightride einschalten (Licht an)';toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),4500);}   // Hinweis, wenn es dunkel ist und das Licht noch aus ist
  {   // Aufzeichnung fuer den Strava-Export (ca. 1x pro Sekunde): bewusst OHNE Koordinaten, die hinterlegten Strecken werden nicht herausgegeben
    REC.add(st.t,{d:st.pos,alt:NHN0+PY[Math.min(N,Math.floor(st.pos/SEG))],v:st.v,w:st.power,cad:(tr&&trainer.cadence)||0,hr:hrm.live&&hrm.bpm>30?hrm.bpm:Math.round(VIT.hr),kc:VIT.kcal});
  }
  // Ruppeln: Wurzeln und Steine unter dem Rad geben Stöße, Schotter/Trail rauschen leicht
  while(SHK.i<BUMPS.length&&BUMPS[SHK.i].s<st.pos){
    const b=BUMPS[SHK.i++];
    if(b.s>=p0-0.01&&st.x>b.o0&&st.x<b.o1&&st.v>0.8&&Math.random()<(b.q?0.92:b.a>0.6?0.7:0.45)){const f=0.5+0.5*Math.min(1,st.v/7),ag=b.a*bumpGain();SHK.vy+=ag*f*0.75*(rnd()<0.5?1:0.7);if(ag>0.04)AUDIO.bump(ag*f,SURF[i]);SHK.vr+=(rnd()-0.5)*ag*f*4;}   // nur etwa jeder zweite Stein/jede zweite Wurzel gibt einen spuerbaren Stoss, das Fahrwerk schluckt den Rest
  }
  if(SURF[i]===1&&st.v>2&&Math.random()<dt*st.v*0.05){const a=(0.05+Math.pow(Math.random(),2)*0.11),f=0.5+0.5*Math.min(1,st.v/7);SHK.vy+=a*f*0.75;SHK.vr+=(Math.random()-0.5)*a*f*3;}   // Schotter: kleine Steinstoesse auch auf Flachstuecken und bergauf (Steine/Wurzeln gibt es sonst nur bergab)
  while(SHK.fi<FEAT.length&&FEAT[SHK.fi].s<st.pos){   // Kanten, Drops und Sprung
    const f=FEAT[SHK.fi++];if(!(f.s>=p0-0.01&&st.v>1.8))continue;
    if(f.k==='e'){const a=f.a*(0.55+0.45*Math.min(1,st.v/9));AUDIO.edge(a);SHK.vy+=a;SHK.vr+=(rnd()-0.5)*a*9;SHK.wv+=(rnd()<0.5?-1:1)*a*110;}
    else if(f.k==='j'&&!SHK.air&&st.v>2.5){const vk=clamp(st.v/6,0.55,1);SHK.air={t:0,T:clamp(0.42+st.v*0.03,0.55,0.95)*vk,H:clamp(0.14+st.v*0.018,0.25,0.5)*vk};AUDIO.takeoff();}
  }
  if(SHK.air){SHK.air.t+=dt;if(SHK.air.t>=SHK.air.T){const H=SHK.air.H;SHK.air=null;AUDIO.land(H);SHK.vy-=2.4*Math.min(1,H/0.4);SHK.vr+=(rnd()-0.5)*6;SHK.wv+=(rnd()<0.5?-1:1)*26*Math.min(1,H/0.4);st.v*=0.96;}}
  SHK.wv+=(-900*SHK.w-9*SHK.wv)*dt;SHK.w+=SHK.wv*dt;   // Lenker flattert nach Stoessen
  SHK.w=clamp(SHK.w,-8,8);SHK.wv=clamp(SHK.wv,-140,140);SHK.r=clamp(SHK.r,-0.3,0.3);SHK.vr=clamp(SHK.vr,-5,5);   // Grenzen: der Lenker dreht nie durch
  SHK.vy+=(-420*SHK.y-17*SHK.vy)*dt;SHK.y+=SHK.vy*dt;SHK.vr+=(-380*SHK.r-16*SHK.vr)*dt;SHK.r+=SHK.vr*dt;
  const rough=[0,0.22,0.4][SURF[i]]*(1+Math.max(0,-GR[i])*0.04)*Math.min(1,st.v/6);
  SHK.buzz=rough*(Math.sin(st.pos*9.3)+Math.sin(st.pos*17.9+1.3)*0.7+Math.sin(st.pos*31.7)*0.4);
  if(typeof sun!=='undefined'&&sun){   // Bei Regen scheint keine Sonne: direktes Licht und Schatten werden stark gedaempft
    if(WX!==2)window.__sunRef=sun.intensity;
    else if(window.__sunRef!=null){const cap=window.__sunRef*0.3;if(sun.intensity>cap)sun.intensity=cap;}
  }
  {   // Regen: zusaetzliche Pfuetzen und Matschlachen (auch bergab) erscheinen langsam und trocknen wieder ab
    const wt=WX===2?(WXFIX?0.7:1):0,wp=(window.__wp||0)+(wt-(window.__wp||0))*Math.min(1,dt*(wt>(window.__wp||0)?(STORM()?0.7:0.35):0.15));   // Aufbau bei Regen schneller, bei Gewitter am schnellsten; Abtrocknen bleibt langsam
    window.__wp=wp;
    if(window.__wetM)for(const w of window.__wetM){w.m.visible=wp>0.03;w.mt.opacity=w.o*Math.min(1,wp*1.6);}
    if(window.__riv){const R=window.__riv,tg=WX===2?(STORM()?0.9:clamp((WXR-1.25)/0.4,0,1)):0;R.k+=(tg-R.k)*Math.min(1,dt*(tg>R.k?(STORM()?0.2:0.08):0.03));R.m.visible=R.k>0.03;R.mat.opacity=0.9*Math.min(1,R.k*1.3);R.tex.offset.y-=dt*(0.25+R.k*0.35);}   // Rinnsale: erst bei Starkregen/Gewitter, bauen sich langsam auf und laufen bergab
    const df=Math.max(wp,WX===1?0.5:0);window.__df=(window.__df==null?df:window.__df)+(df-(window.__df==null?df:window.__df))*Math.min(1,dt*(df>(window.__df==null?df:window.__df)?(STORM()?0.7:0.35):0.15));   // schoenes Wetter: keine Pfuetzen
    if(window.__dryM)for(const w of window.__dryM){w.m.visible=window.__df>0.03;w.mt.opacity=w.o*Math.min(1,window.__df*1.6);}
  }
  {   // Pfuetze erwischt? Tropfen aufs Bild (nur steigende Flanke, ab 1,5 m/s)
    sample(st.pos,smp);const bwx=smp.x-Math.cos(smp.h)*st.x,bwz=smp.z+Math.sin(smp.h)*st.x,gx=Math.floor(bwx/8),gz=Math.floor(bwz/8);let hit=false;
    for(let a=-1;a<=1&&!hit;a++)for(let b=-1;b<=1&&!hit;b++){const kk=(gx+a)+','+(gz+b),wk=window.__wp>0.3&&window.PUDW&&window.PUDW[kk],bs=window.__df>0.03,L=wk?(bs?(PUDH[kk]||[]).concat(wk):wk):(bs?PUDH[kk]:null);if(!L)continue;
      for(let k=0;k<L.length;k++){const q=L[k],dx=bwx-q.x,dz=bwz-q.z,c=Math.cos(q.r),sn=Math.sin(q.r),lx=(dx*c-dz*sn)/(q.a*0.6),lz=(dx*sn+dz*c)/(q.b*0.6);if(lx*lx+lz*lz<1){hit=true;update.muddy=q.w?!!q.m:true;break;}}}
    if(hit&&!update.inPud&&st.v>1.5){splashDrops(st.v);AUDIO.splash(st.v);}update.inPud=hit;
  }
  if(AUDIO.on&&AUDIO.suspended&&st.t>3&&!update.sndT){update.sndT=1;toastEl.textContent='Sound aktivieren: einmal klicken oder eine Taste drücken';toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),4000);}
  {const fd=forestD(PX[i],PZ[i]);CKENV.fd=fd;CKENV.gr=GR[i];CKENV.surf=SURF[i];CKENV.pud=!!update.inPud;CKENV.mud=!!(update.inPud&&update.muddy);AUDIO.update(dt,{running:true,v:st.v,surf:SHK.air?-1:SURF[i],pedal:st.power>20?1:0,brake:!!down,forest:fd,rain:WXS.rain,day:WXS.day,night:NIGHT,pud:!!update.inPud,lat:update.lat||0});}
  updateWildlife(dt);updateVans(dt);updateGroup(dt);
  // Automatische Lenkung (Rollentrainer wie D100 oder KICKR können nicht lenken): Lenker und Neigung folgen dem
  // Streckenverlauf, Ausweichen übernimmt das Spiel. Auf Asphalt/Schotter fährt das Rad rechts (Gegenverkehr links),
  // auf dem Trail mittig.
  const lim=HW[i]-0.35;
  let tx=clamp(SURF[i]===2?0:Math.min(0.5,HW[i]-1.2),-lim,lim);
  st.x+=(tx-st.x)*Math.min(1,dt*2.2);
  const kA=KV[Math.min(N-1,i+Math.ceil(st.v*0.5/SEG))],kk=KV[i]*0.6+kA*0.4;   // vorausschauend: Lenker und Neigung setzen schon kurz vor der Kurve an
  st.lean+=((clamp((tx-st.x)*0.12,-0.1,0.1)-clamp(kk*st.v*st.v*0.08,-0.35,0.35))-st.lean)*Math.min(1,dt*3.6);
  st.bar+=((clamp((tx-st.x)*6,-6,6)-clamp(kk*600,-17,17))-st.bar)*Math.min(1,dt*4.5);   // Lenkereinschlag in Grad (Cockpit)
  if(tr&&trainer.cadence>5)st.crank+=trainer.cadence*Math.PI/30*dt;else if(st.power>25)st.crank+=9*dt;
  st.wheel+=st.v/0.36*dt;
  offEl.style.display=off?'block':'none';
  if(st.pos>=TOTAL-16){
    st.done=true;clearProg();logEnd(true);running=false;trainer.setGrade(0,0.005,true);
    showSummary('Ziel! '+fmtT(st.t)+' · Ø '+(st.pos/st.t*3.6).toFixed(1)+' km/h');
  }
}
const fmtT=t=>Math.floor(t/60)+':'+('0'+Math.floor(t%60)).slice(-2)+','+Math.floor(t*10%10);

// ================= HUD =================
const grpEl=document.getElementById('grp'),hudBox=document.getElementById('hudbox'),secEl=document.getElementById('sec'),spdEl=document.getElementById('spd'),subEl=document.getElementById('sub'),offEl=document.getElementById('off');
const mini=document.getElementById('mini'),mg=mini.getContext('2d'),prof=document.getElementById('prof'),pg=prof.getContext('2d');
let MS=180/900,MCX=0,MCZ=0;
{
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(let i=0;i<=N;i++){x0=Math.min(x0,PX[i]);x1=Math.max(x1,PX[i]);z0=Math.min(z0,PZ[i]);z1=Math.max(z1,PZ[i]);}
  MCX=(x0+x1)/2;MCZ=(z0+z1)/2;MS=164/Math.max(x1-x0,z1-z0);
}
const SURFCOL=['#e6e6e6','#d9c27a','#8cf33c'];
const miniBase=document.createElement('canvas');miniBase.width=miniBase.height=180;
(function(){
  const g=miniBase.getContext('2d');
  g.fillStyle='rgba(28,40,26,0.82)';g.fillRect(0,0,180,180);
  g.lineJoin='round';
  surfRuns((sf,a,b)=>{
    g.strokeStyle=SURFCOL[sf];g.lineWidth=sf===0?2.6:2;g.beginPath();
    for(let i=a;i<=b;i+=2)g.lineTo(90+(PX[i]-MCX)*MS,90+(PZ[i]-MCZ)*MS);g.stroke();
  });
})();
// Klick/Ziehen im Hoehenprofil: an diese Stelle der Strecke springen
{const jump=e=>{if(!running)return;const r=prof.getBoundingClientRect();const f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));st.pos=Math.min(TOTAL-10,f*N*SEG);st.x=Math.max(-1,Math.min(1,st.x));lastSec=-1;};
let dr=false;prof.addEventListener('pointerdown',e=>{dr=true;try{prof.setPointerCapture(e.pointerId);}catch(_){}jump(e);e.preventDefault();});
prof.addEventListener('pointermove',e=>{if(dr)jump(e);});prof.addEventListener('pointerup',()=>{dr=false;});prof.addEventListener('pointercancel',()=>{dr=false;});}
const profBase=document.createElement('canvas');profBase.width=420;profBase.height=64;
let pMin=1e9,pMax=-1e9;for(let i=0;i<N;i++){if(PY[i]<pMin)pMin=PY[i];if(PY[i]>pMax)pMax=PY[i];}
const profY=i=>58-((PY[i]-pMin)/Math.max(20,pMax-pMin))*50;   // Hoehenprofil an die Strecke angepasst, nichts wird abgeschnitten
(function(){
  const g=profBase.getContext('2d');
  // App-Look: nur die Linie (nicht hinterlegt), Farbe nach Untergrund (Asphalt hell, Schotter cyan, Trail gruen), steil bergab zunehmend rot
  const RGB=[[232,245,238],[41,211,230],[140,243,60]],ST=Math.max(1,Math.floor(N/420));
  g.shadowColor='rgba(0,0,0,0.55)';g.shadowBlur=3;
  for(let i=0;i<N;i+=ST){
    let st=0,n=0;for(let k=Math.max(0,i-7);k<Math.min(N,i+ST+7);k++){st+=GR[k];n++;}st=Math.max(0,Math.min(1,(-st/n-6)/6));
    const c=RGB[SURF[Math.min(N-1,i)]||0]||RGB[0],r=Math.round(c[0]+(255-c[0])*st),gg=Math.round(c[1]+(77-c[1])*st),b=Math.round(c[2]+(58-c[2])*st);
    g.strokeStyle='rgb('+r+','+gg+','+b+')';g.lineWidth=2.6;g.lineCap='round';
    const x0=i/N*420,y=profY(Math.min(N-1,i+(ST>>1))),xp=Math.max(0,x0-ST/N*420),yp=i>0?profY(Math.min(N-1,Math.max(0,i-ST+(ST>>1)))):y;g.beginPath();g.moveTo(xp,yp);g.lineTo(x0,y);g.stroke();
  }
})();
// Lupe im Hoehenprofil: kleine runde Linse am Punkt der eigenen Position, vergroessert +-250 m
const SEGRGB=[[232,245,238],[41,211,230],[140,243,60]];
function segCol(i){i=Math.max(0,Math.min(N-1,i));let st=0,n=0;for(let k=Math.max(0,i-7);k<Math.min(N,i+8);k++){st+=GR[k];n++;}st=Math.max(0,Math.min(1,(-st/n-6)/6));const c=SEGRGB[SURF[i]||0]||SEGRGB[0];return 'rgb('+Math.round(c[0]+(255-c[0])*st)+','+Math.round(c[1]+(77-c[1])*st)+','+Math.round(c[2]+(58-c[2])*st)+')';}
let lastSec=-1;
let hudT=0,TW2=null;   // TW2: Tacho rechts (Tempo, Watt, Steigung ...), wird im Tacho-Block unten angelegt
function drawHud(){
  const hn=performance.now();if(hn-hudT<90)return;hudT=hn;   // Anzeigen nur ~11x pro Sekunde neu zeichnen
  const i=Math.min(N-1,Math.floor(st.pos/SEG));
  if(SEC[i]!==lastSec){lastSec=SEC[i];secEl.innerHTML='<span class="slogo"><b>MI</b><b>WO</b><b>RU</b></span><span class="sname">'+RT.label+'</span>';}
  spdEl.firstChild.nodeValue=(st.v*3.6).toFixed(0);
  gearHud();
  if(TW2){const g=GR[i],tt=Math.floor(st.t),p2=n=>(n<10?'0':'')+n,f1=v=>v.toFixed(1).replace('.',',');
    TW2.kmh.textContent=f1(st.v*3.6);TW2.w.textContent=Math.round(st.power);TW2.gr.textContent=(g>=0?'+':'')+g.toFixed(0);TW2.alt.textContent=Math.round(NHN0+PY[i]);
    TW2.t.textContent=p2(Math.floor(tt/3600))+':'+p2(Math.floor(tt/60)%60)+':'+p2(tt%60);
    TW2.d.innerHTML=f1(st.pos/1000)+' <small>von</small> '+f1(TOTAL/1000)+' <small>km</small>';TW2.bar.style.width=Math.max(0,Math.min(100,st.pos/TOTAL*100)).toFixed(1)+'%';
    TW2.eb.className='ic ic-eb'+(EBIKE?' on':'');TW2.tr.className='ic ic-tr'+(trainer.connected?' on':'');TW2.ck.className='ic ic-ck'+(click.connected?' on':(click.devs.length?' lost':''));
    TW2.gg.textContent=click.devs.length?(gear+7):'–';vit2El.classList.toggle('noclk',!click.devs.length);}   // ohne Click: kein Gang, kein Click-Symbol
  subEl.innerHTML='<b>'+Math.round(st.power)+' W</b>'+(hrm.live?' · <b>♥ '+hrm.bpm+'</b>':'')+' · '+(GR[i]>=0?'+':'')+GR[i].toFixed(0)+' %'+' · '+(NHN0+PY[i]).toFixed(0)+' m ü. NHN<br>'+(st.pos/1000).toFixed(2)+' / '+(TOTAL/1000).toFixed(2)+' km · '+fmtT(st.t);
  mg.clearRect(0,0,180,180);mg.drawImage(miniBase,0,0);
  const mx=90+(PX[i]-Math.cos(HS[i])*st.x-MCX)*MS,my=90+(PZ[i]+Math.sin(HS[i])*st.x-MCZ)*MS;
  let lx=mx,ly=my;
  {   // Lupe ueber dem eigenen Punkt: vergroesserter Ausschnitt (ca. 55 m Radius) mit Strecke, Belag und Mitfahrern, damit man genau sieht, wo man ist
    const LR=36,LS=0.65,wx=PX[i]-Math.cos(HS[i])*st.x,wz=PZ[i]+Math.sin(HS[i])*st.x,K=Math.ceil(LR/LS/SEG)+3;
    {const dx=mx-90,dy=my-90,dd=Math.hypot(dx,dy),mxr=90-LR-4;if(dd>mxr){lx=90+dx/dd*mxr;ly=90+dy/dd*mxr;mg.strokeStyle='rgba(255,255,255,0.8)';mg.lineWidth=1.5;mg.beginPath();mg.moveTo(mx,my);mg.lineTo(lx,ly);mg.stroke();}}   // Lupe bleibt komplett im Rund der Karte, am Rand mit Linie zum Punkt
    mg.save();mg.translate(lx-mx,ly-my);mg.save();mg.beginPath();mg.arc(mx,my,LR,0,7);mg.fillStyle='rgba(16,24,16,0.96)';mg.fill();mg.clip();
    mg.lineJoin='round';mg.lineCap='round';
    for(let j=Math.max(0,i-K);j<Math.min(N,i+K);j++){const s=SURF[j];mg.strokeStyle=SURFCOL[s]||'#e6e6e6';mg.lineWidth=s===0?4:3.4;mg.beginPath();mg.moveTo(mx+(PX[j]-wx)*LS,my+(PZ[j]-wz)*LS);mg.lineTo(mx+(PX[j+1]-wx)*LS,my+(PZ[j+1]-wz)*LS);mg.stroke();}
    GRP.live().forEach(r=>{const j=Math.min(N-1,Math.max(0,Math.floor(r.d/SEG)));const gx=mx+(PX[j]-Math.cos(HS[j])*r.x-wx)*LS,gz=my+(PZ[j]+Math.sin(HS[j])*r.x-wz)*LS;
      if(Math.hypot(gx-mx,gz-my)<LR-3){mg.fillStyle=GROUP_COLORS[r.k%8];mg.strokeStyle='#111';mg.lineWidth=1.3;mg.beginPath();mg.arc(gx,gz,4.2,0,7);mg.fill();mg.stroke();}});
    mg.restore();
    mg.strokeStyle='rgba(255,255,255,0.92)';mg.lineWidth=2.5;mg.beginPath();mg.arc(mx,my,LR,0,7);mg.stroke();   // Lupenrand mit Griff
    mg.lineWidth=5;mg.lineCap='round';mg.beginPath();mg.moveTo(mx+LR*0.72,my+LR*0.72);mg.lineTo(mx+LR*1.05,my+LR*1.05);mg.stroke();mg.restore();}
  mg.save();mg.translate(lx,ly);mg.rotate(Math.atan2(Math.cos(HS[i]),Math.sin(HS[i])));
  mg.fillStyle='#fff';mg.strokeStyle='#111';mg.lineWidth=1.5;mg.beginPath();mg.moveTo(7,0);mg.lineTo(-5,4.5);mg.lineTo(-5,-4.5);mg.closePath();mg.fill();mg.stroke();mg.restore();
  GRP.live().forEach(r=>{const j=Math.min(N-1,Math.max(0,Math.floor(r.d/SEG)));const c=GROUP_COLORS[r.k%8];
    mg.fillStyle=c;mg.strokeStyle='#111';mg.lineWidth=1.5;mg.beginPath();mg.arc(90+(PX[j]-Math.cos(HS[j])*r.x-MCX)*MS,90+(PZ[j]+Math.sin(HS[j])*r.x-MCZ)*MS,4.2,0,7);mg.fill();mg.stroke();});
  pg.clearRect(0,0,420,64);pg.drawImage(profBase,0,0);
  GRP.live().forEach(r=>{const j=Math.min(N-1,Math.max(0,Math.floor(r.d/SEG)));pg.fillStyle=GROUP_COLORS[r.k%8];pg.strokeStyle='#111';pg.lineWidth=1.2;pg.beginPath();pg.arc(j/N*420,profY(j),4,0,7);pg.fill();pg.stroke();});
  const gn=GRP.live().length;grpEl.textContent=GRP_CODE?'Crew '+GRP_CODE+' · '+(GRP.peer?(gn?gn+' Mitfahrer'+(GRP.live().some(r=>r.n)?' · '+GRP.live().map(r=>r.n).filter(Boolean).join(', '):''):'wartet auf Mitfahrer'):GRP.status):'';
  pg.fillStyle='rgba(255,255,255,.55)';pg.fillRect(i/N*420-.75,2,1.5,60);pg.fillStyle='#29d3e6';pg.strokeStyle='#fff';pg.lineWidth=1.8;pg.beginPath();pg.arc(i/N*420,profY(i),4.6,0,7);pg.fill();pg.stroke();
  
}
let HM=90;
{HM=0;for(let i=0;i<N;i++)HM+=Math.max(0,PY[i+1]-PY[i]);HM=Math.round(HM/10)*10;}
const ov=document.getElementById('overlay');
function mineHtml(wiz){   // Streckenliste (wiz: im Start-Assistenten, aktuelle Strecke = "gewaehlt", alle anderen "Waehlen"): feste Strecken + eigene GPX-Strecken (Zusatzstrecken)
  const cur=(ROUTES[RKEY]&&!ROUTES[RKEY].custom?RKEY:'tour2');
  const base=[['tour2','MIWORU'],['wuppertal2','Whopperthal'],['hagen','Hagmoor'],['hagen2','Hagfeld'],['iserlohn','Isehorst'],['iserlohn2','Isebrink'],['ibenstein','Bad Ibenstein'],['deikamm','Deikamm'],['hemer','Hemstein'],['buellberg','Bölkamp'],['dortmund','Dorbach'],['witberg','Witberg'],['iceland','Iceland'],['davos2','Alps Epic'],['madeira','Madeira'],['dyfi','Dyfi Valley'],['tibet','Tibet Trail'],['goldsee','Goldsee Bimbam'],['hacklberg','Hacklberg'],['basenato','Basenato']];
  const RS={tour2:['9,6',360],wuppertal2:['17,1',720],hagen:['11,1',560],hagen2:['23,9',1140],iserlohn:['12,2',450],iserlohn2:['31,4',1160],ibenstein:['22,0',970],deikamm:['36,7',1220],hemer:['20,4',790],buellberg:['16,3',500],dortmund:['17,8',650],witberg:['41,0',1000],iceland:['19,1',983],davos2:['47,5',1522],madeira:['45,8',1250],dyfi:['35,1',760],tibet:['25,0',1321],goldsee:['28,7',1022],hacklberg:['16,8',1143],basenato:['21,5',900]};   // km und Hoehenmeter wie im Startbild (nach Aenderung einer Strecke neu auslesen)
  const rs=k=>RS[k]?'<small>'+RS[k][0]+' km · '+RS[k][1]+' hm</small>':'';
  const REG=[['Ruhrgebiet',['tour2','dortmund','buellberg','witberg']],['Sauerland & Bergisches Land',['wuppertal2','hagen','hagen2','iserlohn','iserlohn2','hemer']],['Niedersachsen',['ibenstein','deikamm']],['Island',['iceland']],['Schweiz',['davos2']],['Madeira',['madeira']],['Wales',['dyfi']],['Südtirol',['tibet','goldsee']],['Salzburger Land',['hacklberg']],['Ligurien',['basenato']]];
  const VID={};   // Trail-Videos: Schluessel = Route, Wert = Videodatei
  const nm={};base.forEach(b=>nm[b[0]]=b[1]);
  if(window.__regIdx===undefined){const ci=REG.findIndex(r=>r[1].indexOf(cur)>=0);window.__regIdx=ci>=0?ci:0;}
  const ri=((window.__regIdx%REG.length)+REG.length)%REG.length,rg=REG[ri];
  const actB=k=>(k===cur?'<span class="act">'+(wiz?'✓ gewählt':'aktiv')+'</span>':(phBlock(k)?'<span class="act" style="opacity:.6">iPad / Mac</span>':(LOCKED.indexOf(k)>=0&&!hasPass()?'<button class="sec" data-unlock="'+k+'">🔒 Supporten</button>':'<button class="sec" data-route="'+k+'">'+(wiz?'Wählen':'Fahren')+'</button>')));
  const card=k=>'<div class="rc'+(k===cur?' cur':'')+'"><div class="rci" style="background-image:url('+ASSETS+'routes/'+k+'.webp)">'+(VID[k]?'<button class="sec vid" data-video="'+VID[k]+'" title="Video ansehen" aria-label="Video zu '+nm[k]+'">▶</button>':'')+'</div><div class="rcb"><span class="mn">'+nm[k]+rs(k)+'</span>'+actB(k)+'</div></div>';
  const row=k=>'<div class="mr'+(k===cur?' cur':'')+'"><span class="mn">'+nm[k]+rs(k)+'</span>'+(VID[k]?'<button class="sec vid" data-video="'+VID[k]+'" title="Video ansehen" aria-label="Video zu '+nm[k]+'">▶</button>':'')+(k===cur?'<span class="act">'+(wiz?'✓ gewählt':'aktiv')+'</span>':(phBlock(k)?'<span class="act" style="opacity:.6">iPad / Mac</span>':(LOCKED.indexOf(k)>=0&&!hasPass()?'<button class="sec" data-unlock="'+k+'">🔒 Supporten</button>':'<button class="sec" data-route="'+k+'">'+(wiz?'Wählen':'Fahren')+'</button>')))+'</div>';
  let h='<div class="mine'+(wiz?' rcg':'')+'"><div class="mh regnav"><button class="sec rg" data-reg="-1" aria-label="Vorherige Region">‹</button><span class="rgn">'+rg[0]+' <small>'+(ri+1)+'/'+REG.length+'</small></span><button class="sec rg" data-reg="1" aria-label="Nächste Region">›</button></div>'+(hasPass()?'':'<div class="mr" style="grid-column:1/-1"><span class="mn">Weitere Strecken<small>mit einem kleinen Support ab 3 € · oder Community-Code</small></span><button class="main" data-unlock="">Supporten</button></div>')+rg[1].map(wiz?card:row).join('');
  return h+'</div>';
}
function pgHtml(inner){return '<div class="nl nl-set"><div class="nl-logo"><b>MI</b><b>WO</b><b>RU</b><i>SURFIN<br>TRAILS</i></div><div class="nl-sm">'+inner+'</div></div>';}
let helpOpen=false;
function showHelp(){
  helpOpen=true;ov.style.display='flex';
  const sec=(h,rows)=>'<div class="hs"><h3>'+h+'</h3>'+rows.map(r=>'<p>'+r+'</p>').join('')+'</div>';
  ov.innerHTML=pgHtml(
    '<h2 class="nl-h">So funktioniert es</h2>'+
    '<div class="hscroll">'+
    sec('Das Spiel',['Du fährst echte Mountainbike-Trails aus der Lenkerperspektive. Dein Tempo kommt allein aus deinen Tritten, auch bergab: Abfahrten sind neutral. Lenken und Ausweichen läuft automatisch.','Mit einem Smart-Trainer (Bluetooth) trittst du einfach los. Ohne Trainer fährst du mit der Tastatur.'])+
    sec('Trainer und Zwift-Geräte koppeln',['Bei Zwift Cog und Zwift Click müssen <b>beide</b> Hälften gekoppelt sein, sonst funktioniert das Schalten nicht. Beide im Menü unter Verbinden koppeln (den Click vorher in den blauen Kopplungsmodus bringen).','<b>iPad und iPhone:</b> Safari hat kein Bluetooth. Du brauchst einmalig die kostenlose App <b>Bluefy</b>: 1. Bluefy aus dem App Store laden. 2. In Safari die MIWORU-Adresse kopieren. 3. Bluefy öffnen und die Adresse einfügen. 4. Trainer, Cog und Click im Spiel koppeln. Das Spiel immer in Bluefy starten, nicht in Safari.'])+
    sec('Fahren',['<b>Hoch</b> treten · <b>Runter</b> bremsen','<b>+</b> und <b>-</b> (oder Bild hoch und Bild runter): schwerer oder leichter schalten. Zwift Click: <b>+</b> kurz drücken = schwerer, halten oder die andere Taste = leichter.','<b>R</b> neu starten · <b>Esc</b> Pause und Menü · <b>V</b> Vollbild (Esc beendet es, am Tablet das Kreuz oben links)','Im Höhenprofil oben klicken oder ziehen, um an diese Stelle der Strecke zu springen.'])+
    sec('Stufe',['<b>S</b> schaltet die Stufen durch (die Taste oben geht auch):','Dein Tempo hängt nur von deinen Watt und der Steigung ab, auf jeder Stufe und mit jedem Trainer gleich. Die Stufe ändert nur den Widerstand am Trainer:','Leicht: Steigungen am Trainer nur zu 40 Prozent','Normal: realistisch','Hardcore: Steigungen zu 120 Prozent','Eskalation: Steigungen zu 135 Prozent (viel härter als realistisch)'])+
    sec('Anzeige und Ton',['<b>Q</b> Grafik: niedrig, mittel, hoch (30 Bilder pro Sekunde, spart Akku), Akku (niedrig mit 30 Bildern pro Sekunde); bei Ruckeln eine Stufe tiefer','<b>V</b> Vollbild an oder aus','<b>T</b> Tageszeit: live, Morgen, Mittag, Abend, Dämmerung, Nacht (nachts mit Stirnlampe, Mond und Sternen, nur auf den festen Strecken; Nebel in den Tälern, Sonnenstrahlen)','<b>A</b> Ambiente: sonnig, Live-Wetter, Regen, Gewitter, Herbst, Schnee, Mondschein, Schwarzweiß','<b>E</b> E-Bike: der Motor hilft dir in jedem Gang bis 26 km/h. Neben dem Tempo erscheint ein blauer Blitz','<b>N</b> Ton: alle Geräusche an oder aus','<b>F</b> Freilauf: schaltet durch aus, 16, 32, 56 und 72 Zähne. Weniger Zähne klingen gröber und klickernder, 72 ist das feine Surren.'])+
    sec('Nachtfahrt und Tiere',['Bei der Tageszeit Nacht (Taste T) fährst du mit Stirnlampe, Mond und Sternen. Nur dort und nur im dunklen Wald tauchen ab und zu Tiere auf: Wildschweine mit Frischlingen, Hirsche und Rehe.','Du siehst sie nur als Umrisse am Wegrand, ihre Augen spiegeln deine Lampe. Kommst du näher als 10 Meter, laufen sie ins Dunkle davon.','Ausschalten: <b>L</b> beendet die Nachtfahrt und damit die Tiere.'])+
    sec('Strecken und Liftfahrten',['MIWORU bleibt kostenlos. Weitere Strecken schaltest du mit einer kleinen Unterstützung ab 3 Euro oder mit einem Community-Code frei.','Auf der Strecke in Sölden bringen dich Seilbahnen nach oben: ein Hinweis zeigt Höhengewinn und Fahrzeit, die Liftzeit zählt nicht zu deiner Fahrzeit.'])+
    sec('Crewfahrt',['Gib im Menü einen Crewnamen ein (alle aus der Crew denselben, dieselbe Strecke). Fahrer erscheinen als farbige Punkte, in der Minikarte und im Höhenprofil immer.'])+
    sec('Probleme und Fehler',['Etwas läuft nicht rund? Technische Daten werden automatisch angehängt, du schreibst nur kurz, was passiert ist.'])+
    '</div>'+
    '<div class="nl-smf"><button id="hback" class="nl-next">Zurück</button><button id="hrep" class="nl-back">Problem melden</button></div>');
  document.getElementById('hback').onclick=()=>{helpOpen=false;if(lastMenu)menu(lastMenu[0],lastMenu[1]);};
  document.getElementById('hrep').onclick=showReport;
}
function showReport(){   // Problem melden: technische Daten werden automatisch angehaengt, Meldung geht ueber /api/report in eine Tabelle
  helpOpen=true;ov.style.display='flex';
  const rl=(ROUTES[RKEY]||ROUTES.tour2).label;
  ov.innerHTML=pgHtml(
    '<h2 class="nl-h">Problem melden</h2>'+
    '<div class="help">Einen technischen Fehler gefunden? Beschreibe kurz, was passiert ist. Strecke, Position, Gerät, Grafikstufe und Trainerstatus werden automatisch mitgesendet.</div>'+
    '<div class="ucode"><div class="uh">Art des Problems</div><select id="rcat" class="rsel"><option>Trainer/Bluetooth</option><option>Grafik/Ruckeln</option><option>Strecke/Gelände</option><option>Ton</option><option selected>Sonstiges</option></select></div>'+
    '<div class="ucode"><div class="uh">Nachricht</div><textarea id="rmsg" class="rsel" rows="5" maxlength="2000" placeholder="Was ist passiert? Wo? Was hast du vorher gemacht?"></textarea></div>'+
    '<div class="ucode"><div class="uh">E-Mail für Rückfragen (optional)</div><input id="rmail" type="text" class="rsel" inputmode="email" autocomplete="off" maxlength="120"></div>'+
    '<input id="rhp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0">'+
    '<div class="help" style="font-size:12px;opacity:.7">Die Angaben werden nur gespeichert, um das Problem zu beheben, die E-Mail nur für Rückfragen.</div>'+
    '<div class="help" id="rst2"></div>'+
    '<div class="nl-smf"><button id="rsend" class="nl-next">Senden</button><button id="rback" class="nl-back">Zurück</button></div>');
  ['rmsg','rmail','rhp','rcat'].forEach(id=>{const e=document.getElementById(id);e.onkeydown=e.onkeyup=e.onkeypress=ev=>ev.stopPropagation();});
  document.getElementById('rback').onclick=()=>{helpOpen=false;if(lastMenu)menu(lastMenu[0],lastMenu[1]);};
  const sb=document.getElementById('rsend'),stt=document.getElementById('rst2');
  sb.onclick=async()=>{
    const msg=document.getElementById('rmsg').value.trim();
    if(msg.length<10){stt.textContent='Bitte beschreibe das Problem etwas genauer.';return;}
    sb.disabled=true;stt.textContent='Wird gesendet …';
    const meta={route:rl,pos:(st.pos/1000).toFixed(2).replace('.',',')+' km',device:(IOS?'iPad/iPhone':'Desktop')+' · '+(BLE_OK?'Web Bluetooth':'ohne Bluetooth')+' · '+navigator.userAgent.slice(0,110),gfx:QN[quality],trainer:trainer.connected?trainer.name:'nicht verbunden'};
    try{
      const r=await fetch('/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cat:document.getElementById('rcat').value,msg,contact:document.getElementById('rmail').value.trim(),hp:document.getElementById('rhp').value,meta})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(d.error||'Senden fehlgeschlagen.');
      stt.textContent='Danke! Deine Meldung ist angekommen.';document.getElementById('rmsg').value='';setTimeout(()=>{helpOpen=false;if(lastMenu)menu(lastMenu[0],lastMenu[1]);},1600);
    }catch(e){stt.textContent=(e&&e.message)||'Senden fehlgeschlagen.';sb.disabled=false;}
  };
}
function showThanks(code,next){   // nach dem Support: Dank und Freischaltcode zum Notieren (fuer weitere Geraete: unter Community-Code eingeben)
  const c=typeof code==='string'?code:'';
  ov.innerHTML=pgHtml('<h2 class="nl-h">Vielen Dank</h2>'+
    '<div class="help">Deine Unterstützung ist angekommen, alle weiteren Strecken sind jetzt freigeschaltet. Das hilft mir sehr, das Projekt weiterzuentwickeln.</div>'+
    (c?'<div class="ucode"><div class="uh">Dein Freischaltcode</div><div class="urow"><input id="tcode" type="text" readonly value="'+c+'" aria-label="Freischaltcode"><button id="tcp" class="nl-back">Kopieren</button></div></div>'+
    '<div class="help">Bitte notiere ihn: auf einem anderen Gerät oder nach dem Löschen der Browserdaten gibst du ihn im Support-Fenster unter Community-Code ein, und die Strecken sind wieder frei.</div>':'')+
    '<div class="nl-smf"><button id="tgo" class="nl-next">Los geht es</button></div>');
  const ti=document.getElementById('tcode');if(ti){ti.onclick=()=>ti.select();ti.onkeydown=ti.onkeyup=ti.onkeypress=e=>e.stopPropagation();}
  const cp=document.getElementById('tcp');if(cp)cp.onclick=()=>{try{navigator.clipboard.writeText(c);cp.textContent='Kopiert';}catch(e){ti.select();}};
  document.getElementById('tgo').onclick=next;
}
function showUnlock(want){   // Support-Fenster: Betrag ab 3 EUR, kurze Geschichte zum Projekt, PayPal. Ein Support schaltet alle weiteren Strecken frei (Pruefung auf dem Server)
  helpOpen=true;ov.style.display='flex';menuBtn.style.display='none';
  const wname=want&&ROUTES[want]?ROUTES[want].label:'';
  ov.innerHTML=pgHtml(
    '<h2 class="nl-h">Support und weitere Strecken</h2>'+
    '<div class="help">'+(wname?'<b>'+wname+'</b> ist eine der zusätzlichen Strecken. ':'')+'MIWORU bleibt kostenlos. Wenn du mehr Strecken fahren möchtest, kannst du mich mit einem kleinen Betrag unterstützen: <b>ab 3 Euro</b>, die Höhe bestimmst du selbst. Das schaltet Whopperthal, Hagmoor, Hagfeld, Isehorst, Isebrink, Bad Ibenstein, Deikamm, Hemstein, Bölkamp, Dorbach und Sölden in diesem Browser frei.</div>'+
    '<div class="ucode"><div class="uh">Betrag</div><div class="urow"><input id="uamt" type="text" inputmode="decimal" autocomplete="off" value="5" aria-label="Betrag in Euro"><span class="ueur">€</span><button id="ubuy" class="nl-next">Unterstützen</button></div><div id="upp"></div></div>'+
    '<div class="help" id="umsg"></div>'+
    '<div class="ucode"><div class="uh">Community-Code</div><div class="urow"><input id="ucode" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code eingeben"><button id="ucodeb" class="nl-back">Einlösen</button></div></div>'+
    '<div class="help ulinks"><a href="#" id="ustory">Warum gibt es dieses Projekt?</a></div>'+
    '<div class="nl-smf"><button id="uback" class="nl-back">Zurück</button></div>');
  const msg=t=>{document.getElementById('umsg').textContent=t||'';};
  const done=()=>{const q=want?'?route='+want:'';location.href=location.pathname+q+'#go';if(location.search===q)location.reload();};
  document.getElementById('uback').onclick=()=>{helpOpen=false;if(lastMenu)menu(lastMenu[0],lastMenu[1]);else location.href=location.pathname;};
  document.getElementById('ustory').onclick=e=>{e.preventDefault();showStory();};
  const ci=document.getElementById('ucode');
  const doRedeem=async()=>{const c=ci.value.trim();if(!c)return;msg('Prüfe Code …');try{const r=await redeem(c);if(r.ok){msg('Freigeschaltet!');setTimeout(done,500);}else msg(r.error||'Code nicht gültig.');}catch(e){msg('Keine Verbindung zum Server.');}};
  document.getElementById('ucodeb').onclick=doRedeem;ci.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')doRedeem();};ci.onkeyup=ci.onkeypress=e=>e.stopPropagation();
  const ai=document.getElementById('uamt'),buy=document.getElementById('ubuy');ai.onkeydown=ai.onkeyup=ai.onkeypress=e=>e.stopPropagation();
  const amount=()=>{const n=Math.round(parseFloat(String(ai.value).replace(',','.'))*100)/100;return isFinite(n)&&n>=3&&n<=500?n:null;};
  buy.onclick=async()=>{
    const a=amount();if(a===null){msg('Bitte einen Betrag von 3 bis 500 € eingeben.');return;}
    buy.disabled=true;ai.disabled=true;msg('PayPal wird geladen …');
    try{
      const cfg=await payConfig();if(!cfg.clientId){msg('Bezahlung ist noch nicht eingerichtet.');buy.disabled=false;ai.disabled=false;return;}
      const pp=await loadPayPal(cfg.clientId);msg('');
      pp.Buttons({style:{layout:'vertical',shape:'rect',label:'donate'},
        createOrder:()=>payCreate(a.toFixed(2)),
        onApprove:async d=>{msg('Zahlung wird bestätigt …');try{const cd=await payCapture(d.orderID);showThanks(cd,done);}catch(e){msg('Zahlung konnte nicht bestätigt werden: '+(e&&e.message||e)+' Bitte melde dich mit der PayPal-Transaktionsnummer.');}},
        onCancel:()=>{msg('Abgebrochen.');buy.disabled=false;ai.disabled=false;},
        onError:e=>{msg('PayPal-Fehler: '+(e&&e.message||e));buy.disabled=false;ai.disabled=false;}
      }).render('#upp');
    }catch(e){msg(String(e&&e.message||e));buy.disabled=false;ai.disabled=false;}
  };
  setTimeout(()=>{if(helpOpen&&document.getElementById('ustory')&&!sessionStorage.getItem('miworu_story_seen')){try{sessionStorage.setItem('miworu_story_seen','1');}catch(e){}showStory();}},350);   // kleines Fenster mit der Geschichte, einmal pro Sitzung
}
function showStory(){   // kleines Fenster ueber dem Support-Fenster: Foto und persoenlicher Text
  if(document.getElementById('story'))return;
  const d=document.createElement('div');d.id='story';
  d.innerHTML='<div class="sbox"><button class="sx" aria-label="Schließen">×</button>'+
    '<img class="sph" src="/assets/lars.jpg" alt="Lars" onerror="this.style.display=\'none\'">'+
    '<h2>Hallo, ich bin Lars</h2>'+
    '<p>Ich fahre leidenschaftlich gern Mountainbike, und wir sind eine kleine Crew. Wir wollen oft zusammen raus, aber das Wetter spielt selten mit, und die Termine passen auch nicht immer.</p>'+
    '<p>Rennrad fahren möchte ich nicht. Also habe ich überlegt, wie man das ganze System von Swift, Rouvy und Co. ins Mountainbiken bringt. Dieses Projekt ist das Ergebnis.</p>'+
    '<p>Wenn du mehr Strecken fahren möchtest, kannst du mich mit einem kleinen Betrag unterstützen. Ich entwickle das Programm laufend weiter.</p>'+
    '<button class="main sok">Zur Unterstützung</button></div>';
  document.body.appendChild(d);
  const c=()=>d.remove();d.querySelector('.sx').onclick=c;d.querySelector('.sok').onclick=c;d.onclick=e=>{if(e.target===d)c();};
}
const cleanName=t=>String(t||'').replace(/[^\p{L}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim().slice(0,16);   // Nickname: Buchstaben, Ziffern, Leerzeichen, . _ -
let NAME='';try{NAME=cleanName(localStorage.getItem('miworu_name'));}catch(e){}
function setName(t){NAME=cleanName(t);try{localStorage.setItem('miworu_name',NAME);}catch(e){}if(typeof GRP!=='undefined')GRP.name=NAME;}
// Start-Assistent: Schritt fuer Schritt durch alle Einstellungen. Antworten stehen in localStorage (Einstellungen) bzw. sessionStorage (Assistent-Zustand), solange der Browser-Tab offen ist.
const WIZ={init:false,step:0,ret:false,grp:false,done:false};
try{const o=JSON.parse(sessionStorage.getItem('miworu_wiz')||'null');if(o){WIZ.done=!!o.done;if(o.step!=null){WIZ.step=o.step;WIZ.ret=!!o.ret;WIZ.init=true;}sessionStorage.setItem('miworu_wiz',JSON.stringify({done:WIZ.done}));}}catch(e){}
function wizSave(o){try{sessionStorage.setItem('miworu_wiz',JSON.stringify(o));}catch(e){}}
function setRat(v){RAT=v;try{localStorage.setItem('miworu_ratio',RAT);}catch(_){}if(window.__ensureRat)window.__ensureRat();}
const wxKey=()=>NOIR?'noir':WXMOON?'moon':WXSNOWM?'snow':WXAUTM?'aut':WXSTORM?'storm':WXFIX?'fix':WXLIVE?'live':'sunny';
let LOGGED=false;
const SID=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);   // Sitzungs-Kennung: verbindet Start, Ende und Bluetooth-Ereignisse einer Fahrt
const BT={tries:0,fails:0,last:'',drops:0,noDev:0,ok:{}};   // Bluetooth-Zusammenfassung dieser Sitzung
const UAS=(()=>{const u=navigator.userAgent;const b=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Browser';const o=/iPad|iPhone|iPod/.test(u)?'iOS':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac OS X|Macintosh/.test(u)?'macOS':/Linux/.test(u)?'Linux':'';return b+(o?' · '+o:'')+' · '+(BLE_OK?'Bluetooth ok':'ohne Bluetooth');})();
function logSend(o,beacon){   // geht an /api/log (Sheet); Beacon beim Schliessen der Seite
  try{o.sid=SID;o.name=NAME||'';const body=JSON.stringify(o);
    if(beacon&&navigator.sendBeacon){navigator.sendBeacon('/api/log',new Blob([body],{type:'application/json'}));return;}
    fetch('/api/log',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});}catch(e){}
}
const rideName=()=>String(RT.label).replace(/<[^>]*>/g,'');
function logRide(){   // Fahrtenprotokoll: Start einmal je Seitenaufruf; Ende/Dauer/Bluetooth folgen ueber logEnd
  if(LOGGED||!NAME)return;LOGGED=true;
  logSend({typ:'start',route:rideName(),ua:UAS});
}
function diagTail(){   // Fehlerprotokoll: letzte Verbindungs-/Trainerzeilen (ohne die laufenden Fahrtwerte) plus Click-Protokoll
  try{const t=DIAG.lines.filter(l=>l.indexOf(' s  F pos')<0&&l.indexOf('Steigung an Trainer')<0).slice(-14),c=(click.dlog||[]).slice(-8);return t.concat(c.length?['-- Click --']:[],c).join('\n').slice(-1400);}catch(e){return '';}
}
function logEnd(final){
  if(!LOGGED)return;
  const done=!!(st&&st.done),dur=st?st.t:0;
  logSend({typ:'ende',route:rideName(),dauer:Math.round(dur),km:+((st?st.pos:0)/1000).toFixed(2),status:done?'Ziel erreicht':(final?'abgebrochen':'läuft'),trainer:trainer.connected?trainer.name:(BT.ok.trainer?'getrennt':'nie verbunden'),tries:BT.tries,fails:BT.fails,drops:BT.drops,last:BT.last,hrm:BT.ok.hrm?1:0,click:BT.ok.click?1:0,protokoll:(BT.fails||BT.drops)?diagTail():''},!!final);
}
(function(){   // Bluetooth-Verbindungsversuche protokollieren (auch Fehlschlaege vor dem Start, z. B. Trainer nicht gefunden)
  const wrap=(o,kind,label)=>{const f=o.connect.bind(o);o.connect=async function(...a){
    BT.tries++;
    try{const r=await f(...a);BT.ok[kind]=1;logSend({typ:'ble',gerat:label,ok:1,fehler:'',ua:UAS});return r;}
    catch(e){BT.fails++;const nf=e&&e.name==='NotFoundError';if(nf)BT.noDev++;const msg=nf?'Auswahlfenster ohne Gerät (nichts gefunden oder abgebrochen)':((e&&e.name||'')+' '+(e&&e.message||e)).trim();BT.last=label+': '+msg;setTimeout(()=>logSend({typ:'ble',gerat:label,ok:0,fehler:msg,ua:UAS,protokoll:diagTail()}),400);throw e;}};};
  wrap(trainer,'trainer','Trainer');wrap(click,'click','Zwift Click');wrap(hrm,'hrm','Brustgurt');
  let was=false;setInterval(()=>{if(was&&!trainer.connected)BT.drops++;was=!!trainer.connected;},1000);   // Trainer-Abbrueche zaehlen
  setInterval(()=>{if(LOGGED&&running&&!paused)logEnd(false);},120000);   // Zwischenstand alle 2 Minuten (falls der Browser abstuerzt)
  addEventListener('pagehide',()=>logEnd(true));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')logEnd(true);});
})();
function needName(){   // ohne Nickname kein Start
  const rn=document.getElementById('rname');if(rn)setName(rn.value);
  if(NAME)return false;
  const m=document.getElementById('nmmsg');if(m)m.textContent='Bitte zuerst einen Nickname eintragen (ein Spitzname genügt).';if(rn)rn.focus();
  return true;
}
function showSummary(sub){   // Ziel erreicht: Auswertung der Fahrt mit Kennzahlen und Diagrammen (alles, was auch in der Strava-Datei steckt), Datei laden oder weiter zum Menue
  const s=REC.s;if(!s||s.length<10){menu('Nochmal fahren',sub);return;}
  helpOpen=false;lastMenu=['Nochmal fahren',sub];menuBtn.style.display='none';AUDIO.hold(true);ov.style.display='flex';hudBox.style.display='none';
  const last=s[s.length-1],dist=last.d,secs=Math.max(1,last.t),mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const al=s.map((p,i)=>{let a=0,n=0;for(let k=Math.max(0,i-3);k<=Math.min(s.length-1,i+3);k++){a+=s[k].alt;n++;}return a/n;});let climb=0;for(let i=1;i<al.length;i++)if(al[i]>al[i-1])climb+=al[i]-al[i-1];
  const W=s.map(p=>p.w||0),hrs=s.filter(p=>p.hr>0).map(p=>p.hr),cads=s.filter(p=>p.cad>5).map(p=>p.cad),V=s.map(p=>p.v*3.6);
  let kj=0;for(let i=1;i<s.length;i++)kj+=(W[i]*(s[i].t-s[i-1].t))/1000;
  const maxW=Math.max(...W),maxV=Math.max(...V),avgW=mean(W);
  const tile=(v,u,l)=>'<div class="sm-t"><b>'+v+'</b><i>'+u+'</i><span>'+l+'</span></div>';
  const tiles=[tile((dist/1000).toFixed(1),'km','Strecke'),tile(fmtT(secs).replace(/,\d$/,''),'','Zeit'),tile((dist/secs*3.6).toFixed(1),'kmh','Schnitt'),tile(maxV.toFixed(0),'kmh','Höchsttempo'),tile(Math.round(climb),'m','Anstieg'),tile(Math.round(avgW),'W','Ø Leistung'),tile(Math.round(maxW),'W','Max. Leistung'),tile(Math.round(kj),'kJ','Arbeit')];
  if(hrs.length)tiles.push(tile(Math.round(mean(hrs)),'bpm','Ø Puls'),tile(Math.round(Math.max(...hrs)),'bpm','Max. Puls'));
  if(cads.length)tiles.push(tile(Math.round(mean(cads)),'rpm','Ø Trittfrequenz'));
  const charts=[['Höhe','alt','#29d3e6','m',al],['Tempo','v','#8cf33c','kmh',V],['Leistung','w','#8cf33c','W',W]];
  if(hrs.length)charts.push(['Puls','hr','#ff6f5e','bpm',s.map(p=>p.hr||null)]);
  if(cads.length)charts.push(['Trittfrequenz','cad','#7aa7ff','rpm',s.map(p=>p.cad>5?p.cad:null)]);
  ov.innerHTML='<style>.sm{width:min(980px,96vw);max-height:94vh;overflow:auto;background:rgba(8,10,9,.88);border:0;border-radius:0;padding:22px 24px;color:#fff;font-family:MiwoFont,Barlow Condensed,sans-serif;text-transform:uppercase;pointer-events:auto}.sm h2{margin:0 0 2px;font-size:28px;letter-spacing:.3px}.sm .sub{opacity:.65;font-size:14px;margin-bottom:14px}.sm-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-bottom:16px}.sm-t{background:rgba(255,255,255,.07);border-radius:10px;padding:10px 12px}.sm-t b{font-size:26px}.sm-t i{font-style:normal;font-size:13px;opacity:.7;margin-left:4px}.sm-t span{display:block;font-size:12px;opacity:.6;margin-top:2px}.sm canvas{width:100%;height:120px;display:block;margin:0 0 10px;background:rgba(255,255,255,.04);border-radius:10px}.sm-b{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}.sm-b button{padding:12px 18px;border-radius:0;border:0;background:transparent;color:#8cf33c;font-size:26px;font-weight:700;cursor:pointer;font-family:inherit}.sm-b .st{color:#fc4c02}</style>'+
    '<div class="sm"><h2>Geschafft</h2><div class="sub">'+RT.label+' · '+new Date().toLocaleDateString('de-DE')+'</div><div class="sm-g">'+tiles.join('')+'</div>'+charts.map((c,i)=>'<canvas id="smc'+i+'" width="940" height="240"></canvas>').join('')+
    '<div class="sm-b"><button id="smst" class="st">Datei für Strava speichern (.tcx)</button><button id="smgo">Weiter</button></div><div class="help" style="font-size:12px;opacity:.6;margin-top:8px">Strava: + dann Aktivität hochladen, Datei wählen, Sportart Virtual Ride.</div></div>';
  charts.forEach((c,ci)=>{const cv=document.getElementById('smc'+ci),g=cv.getContext('2d'),w=cv.width,h=cv.height,vals=c[4],px=26,py=34,pb=14;
    const nums=vals.filter(v=>v!=null),mn=c[1]==='alt'?Math.min(...nums):0,mx=Math.max(...nums,mn+1),X=i=>px+(s[i].d/Math.max(1,dist))*(w-px-8),Y=v=>h-pb-(v-mn)/(mx-mn)*(h-py-pb);
    g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;for(let k=0;k<=3;k++){const y=py+(h-py-pb)*k/3;g.beginPath();g.moveTo(px,y);g.lineTo(w-8,y);g.stroke();}
    g.beginPath();let st0=false;vals.forEach((v,i)=>{if(v==null){st0=false;return;}if(!st0){g.moveTo(X(i),Y(v));st0=true;}else g.lineTo(X(i),Y(v));});
    const gr=g.createLinearGradient(0,py,0,h);gr.addColorStop(0,c[2]+'88');gr.addColorStop(1,c[2]+'05');g.save();g.lineTo(X(vals.length-1),h-pb);g.lineTo(X(0),h-pb);g.closePath();g.fillStyle=gr;g.fill();g.restore();
    g.beginPath();st0=false;vals.forEach((v,i)=>{if(v==null){st0=false;return;}if(!st0){g.moveTo(X(i),Y(v));st0=true;}else g.lineTo(X(i),Y(v));});g.strokeStyle=c[2];g.lineWidth=2.4;g.lineJoin='round';g.stroke();
    const av=mean(nums);if(c[1]!=='alt'){g.setLineDash([8,6]);g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1.5;g.beginPath();g.moveTo(px,Y(av));g.lineTo(w-8,Y(av));g.stroke();g.setLineDash([]);}
    g.fillStyle='#fff';g.font='700 22px MiwoFont,Barlow Condensed,system-ui,sans-serif';g.fillText(c[0],px,24);g.font='700 20px MiwoFont,Barlow Condensed,system-ui,sans-serif';g.fillStyle='rgba(255,255,255,.7)';
    const info=c[1]==='alt'?'Min '+Math.round(mn)+' · Max '+Math.round(mx)+' m':'Ø '+Math.round(av)+' · max '+Math.round(Math.max(...nums))+' '+c[3];g.textAlign='right';g.fillText(info,w-8,22);g.textAlign='left';});
  document.getElementById('smgo').onclick=()=>menu('Nochmal fahren',sub);
  const b=document.getElementById('smst');b.onclick=async()=>{const r=await shareTCX(REC,{name:'MIWORU'});if(r==='abort')return;b.textContent=r==='shared'?'Geteilt':'Datei gespeichert';};
}
function menu(title,sub){
  helpOpen=false;lastMenu=[title,sub];menuBtn.style.display='none';AUDIO.hold(true);
  ov.style.display='flex';hudBox.style.display=sub?'block':'none';
  if(!paused&&!window.__classic){wizard();return;}
  const km=(TOTAL/1000).toFixed(1).replace('.',',');
  const curK=(ROUTES[RKEY]&&!ROUTES[RKEY].custom?RKEY:'tour2');
  const RLST=[['tour2','MIWORU'],['wuppertal2','Whopperthal'],['hagen','Hagmoor'],['hagen2','Hagfeld'],['iserlohn','Isehorst'],['iserlohn2','Isebrink'],['ibenstein','Bad Ibenstein'],['deikamm','Deikamm'],['hemer','Hemstein'],['buellberg','Bölkamp'],['dortmund','Dorbach'],['witberg','Witberg'],['iceland','Iceland'],['davos2','Alps Epic'],['madeira','Madeira'],['dyfi','Dyfi Valley'],['tibet','Tibet Trail'],['goldsee','Goldsee Bimbam'],['hacklberg','Hacklberg'],['basenato','Basenato']];
  const rnm=String(RT.label).replace(/<[^>]*>/g,'').trim();
  const oi=(id,lab,val,on,ex)=>'<button id="'+id+'" class="nl-o'+(on?' sel':'')+'"'+(ex||'')+'><b>'+lab+'</b>'+(val?'<small>'+val+'</small>':'')+'</button>';
  const nC=click.devs.filter(x=>!x.lost).length;
  const rl=RLST.map(r=>{const k=r[0],lk=LOCKED.indexOf(k)>=0&&!hasPass();if(phBlock(k))return '<button class="nl-o lock" disabled><b>'+r[1]+'</b><small>iPad / Mac</small></button>';return lk?'<button class="nl-o lock" data-unlock="'+k+'"><b>'+r[1]+'</b><small>gesperrt</small></button>':'<button class="nl-o'+(k===curK?' sel':'')+'"'+(k===curK?'':' data-route="'+k+'"')+'><b>'+r[1]+'</b></button>';}).join('');
  const sec=(h,body)=>'<div class="nl-sec"><h4>'+h+'</h4>'+body+'</div>';
  const bm=trainer.connected?trainer.name+' · '+trainer.status+' · '+Math.round(trainer.power)+' W':!BLE_OK?(IOS?'Auf dem iPad diese Seite in der Bluefy-App öffnen, Safari hat kein Bluetooth.':'Bluetooth funktioniert nur in Chrome oder Edge.'):'Schalte deinen D100 oder KICKR ein und koppel dann den Trainer.';
  ov.innerHTML='<div class="nl nl-set"><div class="nl-logo"><b>MI</b><b>WO</b><b>RU</b><i>SURFIN<br>TRAILS</i></div>'+
    '<div class="nl-sm">'+
      '<div class="nl-smh">'+(sub?'<span class="nl-sub">'+sub+'</span>':'')+(rnm.toUpperCase()==='MIWORU'?'':'<b class="nl-trail">'+rnm+'</b>')+'<span>'+km+' km · '+HM+' hm</span></div>'+
      '<div class="nl-cols">'+
        sec('Du','<input id="rname" class="nl-in sm" type="text" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Dein Name" aria-label="Dein Name" value="'+NAME+'"><div class="nl-err" id="nmmsg" style="position:static"></div>')+
        sec('Verbinden',oi('trn','Trainer',trainer.connected?trainer.name:'koppeln',trainer.connected)+oi('clk','Zwift Click',nC>=2?'beide Hälften':nC===1&&click.connected?'zweite Hälfte koppeln':(click.devs.length?'getrennt, neu koppeln':'koppeln'),click.connected)+oi('hrb','Brustgurt',hrm.connected?hrm.name+(hrm.live?' · '+hrm.bpm+' bpm':''):'koppeln',hrm.connected)+'<div class="nl-s" id="blemsg">'+bm+(bleMsg?'<br>'+bleMsg:'')+'</div>')+
        sec('Fahren',oi('dif','Stufe',DIFFN[diff])+oi('ebb','E-Bike',EBN[EBM])+oi('hubb','Freilauf',AUDIO.hub?AUDIO.hub+' Zähne':'aus')+oi('grpb','Crew',GRP_CODE||'aus'))+
        sec('Anzeige und Ton',oi('qual','Grafik',qLabel())+oi('wxb','Ambiente',WXL())+oi('tdb','Tageszeit',TODN[TODM]||'Live',0,' style="display:'+(BK?'':'none')+'"')+oi('snd','Ton',AUDIO.label)+oi('fsb',isFS()?'Vollbild beenden':'Vollbild',''))+
        sec('Hilfe',oi('hlp','Anleitung und Problem melden','')+oi('dgb','Diagnoseprotokoll speichern',''))+
        '<div class="nl-sec tr"><h4>Strecken</h4><div class="nl-two">'+rl+'</div></div>'+
      '</div>'+
      (paused||SAVED?posHtml(paused?st.pos:SAVED.pos):'')+'<div class="nl-smf"><button id="go" class="nl-next">'+title+'</button>'+(paused||SAVED?'<button id="rst" class="nl-back">Neu starten</button>':'')+(st&&st.done&&REC.length>1?'<button id="stv" class="nl-back" style="color:#fc4c02">Fahrt als Strava-Datei speichern</button>':'')+'</div>'+
      '<div class="nl-copy" style="position:static;margin-top:3vh">© 2026 Lars Kröger. Alle Rechte vorbehalten. © OpenStreetMap-Mitwirkende · © Geobasis NRW · Datenquelle: Land Tirol - data.tirol.gv.at (CC BY 4.0) · <a href="/rechtliches.html" target="_blank" rel="noopener">Rechtliches</a></div>'+
    '</div></div>';
  document.getElementById('dif').onclick=()=>{setDiff(diff%4+1);menu(title,sub);};
  document.getElementById('qual').onclick=()=>{cycleQ();menu(title,sub);};
  document.getElementById('snd').onclick=()=>{AUDIO.cycleSound();menu(title,sub);};
  document.getElementById('wxb').onclick=()=>{cycleWX();menu(title,sub);};document.getElementById('ebb').onclick=()=>{toggleEbike();menu(title,sub);};
  document.getElementById('tdb').onclick=()=>{todSet((TODM+1)%6);menu(title,sub);};
  document.getElementById('hubb').onclick=()=>{AUDIO.cycleHub();menu(title,sub);};
  document.getElementById('grpb').onclick=()=>{const c=window.prompt('Crewcode zum gemeinsamen Fahren (alle geben denselben Code ein, leer = aus):',GRP_CODE);if(c===null)return;GRP_CODE=c.trim().toLowerCase().replace(/[^a-z0-9äöüß]+/g,'').slice(0,24);try{localStorage.setItem('miworu_group',GRP_CODE);}catch(_){}grpJoin();menu(title,sub);};
  function bindMine(){
    document.querySelectorAll('[data-unlock]').forEach(b=>b.onclick=()=>showUnlock(b.getAttribute('data-unlock')||null));
    document.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{const r=b.getAttribute('data-route');releaseBle();setTimeout(()=>{location.href=location.pathname+(r?'?route='+r:'')+'#go';},450);});   // Strecke laden = Seite neu laden: Trainer vorher sauber trennen, damit er sofort wieder funkt und die neue Seite ihn findet
    document.querySelectorAll('[data-video]').forEach(b=>b.onclick=()=>openVideo(b.getAttribute('data-video')));
    document.querySelectorAll('[data-reg]').forEach(b=>b.onclick=()=>{window.__regIdx=(window.__regIdx||0)+(+b.getAttribute('data-reg'));const m=document.querySelector('.mine');if(m){m.outerHTML=mineHtml();bindMine();}});
  }
  function openVideo(src){
    const w=document.createElement('div');w.className='vidmod';
    w.innerHTML='<div class="vbox"><button class="sec vx" aria-label="Schließen">✕</button><video src="'+src+'" controls autoplay playsinline></video></div>';
    const cl=()=>{const v=w.querySelector('video');try{v.pause();}catch(_){}w.remove();document.removeEventListener('keydown',kd,true);};
    const kd=ev=>{if(ev.key==='Escape'){ev.stopPropagation();cl();}};
    w.onclick=ev=>{if(ev.target===w||ev.target.classList.contains('vx'))cl();};
    document.addEventListener('keydown',kd,true);document.body.appendChild(w);
  }
  function wizard(){
    const cur=(!LITE&&ROUTES[RKEY]&&!ROUTES[RKEY].custom?RKEY:'tour2');   // Startseite: vorgewaehlt ist immer die freie Strecke MIWORU, nicht die Hintergrundstrecke
    const RORD0=['tour2','wuppertal2','hagen','hagen2','iserlohn','iserlohn2','ibenstein','deikamm','hemer','buellberg','dortmund','witberg','iceland','davos2','madeira','dyfi','tibet','goldsee','hacklberg','basenato'];
    const RLND={Ruhrgebiet:'Deutschland','Bergisches Land':'Deutschland',Sauerland:'Deutschland',Niedersachsen:'Deutschland','Salzburger Land':'Österreich','Graubünden':'Schweiz','Südtirol':'Italien',Ligurien:'Italien',Madeira:'Portugal',Wales:'Großbritannien',Island:'Island'};
    const RGORD=Object.keys(RLND);   // Reihenfolge der Regionen in der Auswahl (nach Land gruppiert)
    const RTYP={madeira:'Downhill',goldsee:'Downhill',hacklberg:'Downhill'};   // primär bergab (Hoehenmeter runter deutlich mehr als rauf oder Liftstrecke); alles andere Enduro
    const RNM={tour2:'MIWORU',wuppertal2:'Whopperthal',hagen:'Hagmoor',hagen2:'Hagfeld',iserlohn:'Isehorst',iserlohn2:'Isebrink',ibenstein:'Bad Ibenstein',deikamm:'Deikamm',hemer:'Hemstein',buellberg:'Bölkamp',dortmund:'Dorbach',witberg:'Witberg',iceland:'Iceland',davos2:'Alps Epic',madeira:'Madeira',dyfi:'Dyfi Valley',tibet:'Tibet Trail',goldsee:'Goldsee Bimbam',hacklberg:'Hacklberg',basenato:'Basenato',halde:'MIWORU'};
    const RSTAT={tour2:['9,6',360],wuppertal2:['17,1',720],hagen:['11,1',560],hagen2:['23,9',1140],iserlohn:['12,2',450],iserlohn2:['31,4',1160],ibenstein:['22,0',970],deikamm:['36,7',1220],hemer:['20,4',790],buellberg:['16,3',500],dortmund:['17,8',650],witberg:['41,0',1000],iceland:['19,1',983],davos2:['47,5',1522],madeira:['45,8',1250],dyfi:['35,1',760],tibet:['25,0',1321],goldsee:['28,7',1022],hacklberg:['16,8',1143],basenato:['21,5',900]};
    const VIDR={};
    const RGN={tour2:'Ruhrgebiet',dortmund:'Ruhrgebiet',witberg:'Ruhrgebiet',buellberg:'Ruhrgebiet',wuppertal2:'Bergisches Land',hagen:'Sauerland',hagen2:'Sauerland',iserlohn:'Sauerland',iserlohn2:'Sauerland',hemer:'Sauerland',ibenstein:'Niedersachsen',deikamm:'Niedersachsen',iceland:'Island',davos2:'Graubünden',madeira:'Madeira',dyfi:'Wales',tibet:'Südtirol',goldsee:'Südtirol',hacklberg:'Salzburger Land',basenato:'Ligurien'};
    const RORD=RORD0.slice().sort((x,y)=>RGORD.indexOf(RGN[x])-RGORD.indexOf(RGN[y])||((RTYP[x]==='Downhill')-(RTYP[y]==='Downhill'))||RORD0.indexOf(x)-RORD0.indexOf(y));
    const CHR=k=>['tour2','dortmund','hagen','hagen2'].indexOf(k)>=0?'Wurzeln':k==='hemer'?'Steine':'Gemischt';
    const steps=['name','amb','hub','diff','route','dev'],L=steps.length-1;   // Geraete verbinden ist die letzte Tafel (mit Start); die frueher doppelte Abschluss-Tafel 'Bereit' entfaellt
    const connHtml=()=>{const nC=click.devs.filter(x=>!x.lost).length;   // Kopplungsstatus aller Geraete gesammelt (Schritt "Geraete" und Abschluss)
      const it=(id,on,a,b)=>'<button id="'+id+'" class="nl-o'+(on?' sel':'')+'"><b>'+a+'</b>'+(b?'<small>'+b+'</small>':'')+'</button>';
      const tr=trainer.connected?it('trn2',1,'Trainer verbunden',trainer.name):it('trn2',0,'Trainer koppeln','')+it('trn3',0,'Dein Trainer wird nicht angezeigt?','alle Bluetooth-Geräte anzeigen');
      const ck=nC>=2?it('clk2',1,'Zwift Click verbunden','beide Hälften'):(nC===1&&click.connected?it('clk2',1,'Zwift Click verbunden','zweite Hälfte koppeln, das ist stabiler'):(click.devs.length?it('clk2',0,'Zwift Click getrennt','neu koppeln'):it('clk2',0,'Zwift Click koppeln','')));
      const hr=hrm.connected?it('hrb2',1,'Brustgurt verbunden',hrm.name+(hrm.live?' · '+hrm.bpm+' bpm':'')):it('hrb2',0,'Brustgurt koppeln','');
      const msg=trainer.connected?trainer.name+' · '+trainer.status+' · '+Math.round(trainer.power)+' W':!BLE_OK?(IOS?'Auf dem iPad die Seite in der App Bluefy öffnen, Safari kann kein Bluetooth.':'Bluetooth geht nur in Chrome oder Edge.'):'D100 oder KICKR einschalten, dann koppeln. Alle Geräte sind optional, ohne Trainer fährst du mit der Tastatur.';
      const note=msg+(bleMsg?'<br>'+bleMsg:'')+(click.connected?'<br>Click: kurz drücken = schwerer, gedrückt halten = leichter':'');
      return {list:'<div class="nl-list" style="--rows:'+(trainer.connected?3:4)+'">'+tr+ck+hr+'</div>',note};};
    const connBind=()=>{const ble=(btn,dev,nm)=>{if(!btn)return;btn.onclick=async()=>{bleMsg='';if(bleGuard())return;try{await dev.connect();}catch(e){if(dev===click)click.dbg('Koppeln fehlgeschlagen: '+(e&&e.name||'')+' '+(e&&e.message||e));bleMsg=(e&&e.name==='NotFoundError')?'Kein Gerät ausgewählt.':nm+': '+(e&&e.message||e);}R();};};
      ble(document.getElementById('trn2'),trainer,'Trainer');{const t3=document.getElementById('trn3');if(t3){const t2=document.getElementById('trn2');t3.onclick=()=>{trainer.all=true;t2.click();};}}ble(document.getElementById('clk2'),click,'Click');ble(document.getElementById('hrb2'),hrm,'Heart rate strap');};
    if(SAVED&&!WIZ.resumeDone){   // offene Fahrt erkannt: erst fragen, ob weitergefahren oder neu gestartet wird (ohne Hoehenprofil)
      const R2=()=>wizard(),km=m=>(m/1000).toFixed(1).replace('.',','),RN=String(RT.label).replace(/<[^>]*>/g,'').trim();
      PICK=SAVED.pos;
      ov.innerHTML='<div class="nl nl-resume"><div class="nl-logo"><b>MI</b><b>WO</b><b>RU</b><i>SURFIN<br>TRAILS</i></div><div class="nl-main"><div class="nl-line"></div>'+
        '<div class="nl-up"><div class="nl-row"><div class="nl-q">Weiterfahren oder neu starten?</div><div class="nl-a"><div class="nl-list" style="--rows:2"><button class="nl-o sel" id="rsgo"><b>Weiterfahren</b><small id="rskm">in '+RN+' · bei '+km(PICK)+' km</small></button><button class="nl-o" id="rsnew"><b>Neu starten</b><small>von vorn beginnen</small></button></div></div></div></div>'+
        '<div class="nl-s" style="margin-top:2.4vh">Hey, unsere Systeme erkennen noch einen offenen Ride. Willst du weiterfahren oder neu durchstarten?</div></div></div>';
      document.getElementById('rsgo').onclick=()=>{WIZ.resumeDone=true;WIZ.init=true;WIZ.step=999;WIZ.ret=false;R2();};   // direkt zur letzten Tafel (Geraete verbinden, Start), nicht durch die Einrichtung
      document.getElementById('rsnew').onclick=()=>{PICK=null;clearProg();WIZ.resumeDone=true;R2();};
      return;}
    if(!WIZ.init){WIZ.init=true;if(WIZ.done){WIZ.step=steps.indexOf('route');WIZ.ret=true;}else{WIZ.step=0;WIZ.ret=false;}}
    if(WIZ.step<0||WIZ.step>L)WIZ.step=L;
    const id=steps[WIZ.step],R=()=>wizard();
    const go=n=>{WIZ.rk=null;WIZ.step=Math.max(0,Math.min(L,n));R();};
    const adv=()=>{if(WIZ.ret){WIZ.ret=false;go(L);}else go(WIZ.step+1);};
    const kk=i=>{i.onkeyup=i.onkeypress=e=>e.stopPropagation();};
    const T=(arr,sel,rows)=>'<div class="nl-list" style="--rows:'+(rows||(arr.length<=5?arr.length:Math.ceil(arr.length/2)))+'">'+arr.map(o=>'<button class="nl-o'+(String(o[0])===String(sel)?' sel':'')+'" data-k="'+o[0]+'"><b>'+o[2]+'</b>'+(o[3]?'<small>'+o[3]+'</small>':'')+'</button>').join('')+'</div>';
    const tilePick=fn=>document.querySelectorAll('.nl-o').forEach(b=>b.onclick=()=>{fn(b.getAttribute('data-k'));document.querySelectorAll('.nl-o').forEach(x=>x.classList.toggle('sel',x===b));setTimeout(adv,260);});
    let q='',s='',body='',info='',infoB='',bind=()=>{},nextOk=null;
    if(id==='name'){q='Wie heißt du';const grp=WIZ.grp||!!GRP_CODE;s=grp?'Alle aus deiner Crew geben denselben Crewnamen ein und wählen dieselbe Strecke.':'Ein Spitzname genügt. Er erscheint bei Crewfahrten.';
      body='<input id="wzn" class="nl-in" type="text" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Dein Name" aria-label="Dein Name" value="'+NAME+'"><div class="nl-err" id="wzm"></div>'+
        '<div style="margin-top:4vh">'+T([['solo','','Allein'],['grp','','Crew']],grp?'grp':'solo',2)+'</div>'+(grp?'<input id="wzg" class="nl-in" style="font-size:min(5vh,3.2vw);margin-top:1.6vh" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Crewname" aria-label="Crewname" value="'+GRP_CODE+'"><div class="nl-err" id="wzm2"></div>':'');
      bind=()=>{const i=document.getElementById('wzn');kk(i);i.oninput=()=>setName(i.value);i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')document.getElementById('wzn2').click();};if(!grp)setTimeout(()=>i.focus(),60);
        document.querySelectorAll('.nl-o').forEach(b=>b.onclick=()=>{const k=b.getAttribute('data-k');setName(i.value);
          if(k==='solo'){WIZ.grp=false;GRP_CODE='';try{localStorage.setItem('miworu_group','');}catch(_){}grpJoin();if(grp)R();else document.querySelectorAll('.nl-o').forEach(x=>x.classList.toggle('sel',x===b));}
          else{WIZ.grp=true;if(!grp)R();}});
        const gi=document.getElementById('wzg');if(gi){kk(gi);gi.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')document.getElementById('wzn2').click();};setTimeout(()=>gi.focus(),60);}};
      nextOk=()=>{setName(document.getElementById('wzn').value);if(!NAME){document.getElementById('wzm').textContent='Bitte gib einen Namen ein';return false;}
        const gi=document.getElementById('wzg');if(!gi)return true;const c=gi.value.trim().toLowerCase().replace(/[^a-z0-9äöüß]+/g,'').slice(0,24);if(!c){document.getElementById('wzm2').textContent='Bitte gib einen Crewnamen ein, nur Buchstaben und Zahlen';return false;}GRP_CODE=c;try{localStorage.setItem('miworu_group',c);}catch(_){}grpJoin();return true;};}
    else if(id==='route'){q='Wähle deine Strecke';const rk=WIZ.rk||cur,rs=RSTAT[rk];
      body='<div class="nl-list nl-rl" style="--rows:7">'+RORD.map(k=>{const lk=LOCKED.indexOf(k)>=0&&!hasPass();return '<button class="nl-o'+(k===rk?' sel':'')+(lk?' lock':'')+'" data-rk="'+k+'">'+(VIDR[k]?'<span class="nl-pi" data-video="'+VIDR[k]+'" role="button" aria-label="Video abspielen"></span>':'')+'<b>'+RNM[k]+'</b>'+(lk?'<small>gesperrt</small>':'')+'</button>';}).join('')+'</div>';
      const infoOf=k=>{const r=RSTAT[k];return '<div>'+(r?'<span>'+r[0]+' km</span><span>'+r[1]+' hm</span>':'')+'</div><div><span>'+(RLND[RGN[k]]||'')+'</span><span>'+(RGN[k]||'')+'</span></div><div><span>'+(RTYP[k]||'Enduro')+'</span><span>'+CHR(k)+'</span></div>';};
      infoB='<div class="nl-info nl-ib" id="nlinfo">'+infoOf(rk)+'</div>';   // Rollover-Info steht unter der Linie: km, hm | Land, Region | Enduro oder Downhill, Untergrund
      bind=()=>{
        document.querySelectorAll('.nl-pi').forEach(pi=>{const go=e=>{e.stopPropagation();e.preventDefault();if(!document.querySelector('.vidmod'))openVideo(pi.getAttribute('data-video'));};pi.onclick=go;});   // Video startet erst beim Klick
        document.querySelectorAll('[data-rk]').forEach(b=>b.onclick=()=>{const k=b.getAttribute('data-rk');if(LOCKED.indexOf(k)>=0&&!hasPass()){showUnlock(k);return;}WIZ.rk=k;R();});
        const ib=()=>{document.querySelectorAll('#nlinfo [data-video]').forEach(b=>b.onclick=()=>openVideo(b.getAttribute('data-video')));};ib();
        const inf=document.getElementById('nlinfo');   // Rollover: rechts erscheinen Daten und Play-Knopf der Strecke unter dem Zeiger
        let hT=0,shown=rk;   // Anzeige bleibt stehen und wechselt erst nach kurzer Verweildauer, damit man mit der Maus zum Play-Knopf wandern kann
        document.querySelectorAll('[data-rk]').forEach(b=>{b.onmouseenter=()=>{const k=b.getAttribute('data-rk');clearTimeout(hT);if(k===shown)return;hT=setTimeout(()=>{shown=k;inf.innerHTML=infoOf(k);ib();},320);};b.onmouseleave=()=>clearTimeout(hT);});
        inf.onmouseenter=()=>clearTimeout(hT);};
      nextOk=()=>{const r=WIZ.rk||cur;if(r===cur&&!LITE)return true;   // Strecke wechseln = Seite neu laden (neuer Hintergrund); der Assistent macht danach beim naechsten Schritt weiter
        wizSave({done:WIZ.done,step:WIZ.ret?-1:WIZ.step+1,ret:WIZ.ret});releaseBle();setTimeout(()=>{location.href=location.pathname+'?route='+r;},450);return false;};}
    else if(id==='amb'){q=BK?'Ambiente und Tageszeit':'Wähle das Ambiente';
      const A=[['live','','Live-Wetter'],['sunny','','Sonnig'],['fix','','Regen'],['storm','','Gewitter'],['aut','','Herbst'],['snow','','Schnee']];if(MW)A.push(['moon','','Mondschein'],['noir','','Schwarzweiß']);
      const TD=BK?'<div id="wzt">'+T(TODN.map((n,i)=>[i,'',n,'']),TODM,TODN.length)+'</div>':'';
      body='<div style="display:flex;gap:min(6vw,110px);align-items:flex-end"><div id="wza">'+T(A,wxKey(),A.length)+'</div>'+TD+'</div>';
      bind=()=>{const grp=(sel,fn)=>document.querySelectorAll(sel+' .nl-o').forEach(b=>b.onclick=()=>{fn(b.getAttribute('data-k'));document.querySelectorAll(sel+' .nl-o').forEach(x=>x.classList.toggle('sel',x===b));});   // beide Gruppen auf einer Tafel, Weiter-Knopf statt Auto-Sprung
        grp('#wza',k=>{for(let i=0;i<10&&wxKey()!==k;i++)cycleWX();});if(BK)grp('#wzt',k=>todSet(+k));};
      nextOk=()=>true;}
    else if(id==='hub'){q='Freilaufgeräusch';s='Weniger Zähne klingen gröber und klickernder, 72 ist das feine Surren.';
      body=T([[0,'','Aus'],[16,'','16 Zähne'],[32,'','32 Zähne'],[56,'','56 Zähne'],[72,'','72 Zähne']],AUDIO.hub||0);
      bind=()=>tilePick(k=>{for(let i=0;i<6&&(AUDIO.hub||0)!==+k;i++)AUDIO.cycleHub();});}
    else if(id==='tod'){q='Tageszeit';
      body=T(TODN.map((n,i)=>[i,'',n,'']),TODM,3);bind=()=>tilePick(k=>todSet(+k));}
    else if(id==='diff'){q='Leistung';s='Die Stufe ändert den Widerstand am Trainer, das Tempo hängt nur von deinen Watt ab. Rennrad auf dem Trainer? Dann wähle deine Übersetzung, wir rechnen sie auf eine MTB-Übersetzung (10–51) um. Beim E-Bike hilft der Motor beim Treten bis 26 km/h.';
      const P=n=>' <span class="nl-pc">'+n+'</span>';
      body='<div class="nl-two2"><div id="dfl">'+T([[1,'','Leicht'+P('40 %')],[2,'','Normal'+P('100 %')],[3,'','Hardcore'+P('120 %')],[4,'','Eskalation'+P('135 %')]],diff)+'</div><div id="dfr">'+T([[0,'','Mountainbike','MTB-Übersetzung, voller Widerstand'],[1,'','Rennrad kompakt','50 34 mit 11 28, wie MTB 10 51, 52 Prozent Widerstand'],[2,'','Rennrad Berg','53 39 mit 11 25, wie MTB 10 51, 40 Prozent Widerstand']],RAT)+'</div><div id="dfe">'+T([[0,'','Bio-Bike','ohne Motor'],[1,'','E-Bike Eco','60 % Hilfe, max. 230 W'],[2,'','E-Bike Mid','100 % Hilfe, max. 270 W'],[3,'','E-Bike High','180 % Hilfe, max. 300 W']],EBM)+'</div></div>';
      bind=()=>{const grp=(id,fn)=>document.querySelectorAll('#'+id+' .nl-o').forEach(b=>b.onclick=()=>{fn(+b.getAttribute('data-k'));document.querySelectorAll('#'+id+' .nl-o').forEach(x=>x.classList.toggle('sel',x===b));});grp('dfl',setDiff);grp('dfr',setRat);grp('dfe',k=>setEbm(k));};}
    else if(id==='dev'){q='Verbinde deine Geräte';const cx=connHtml();body=cx.list;s=cx.note;
      bind=()=>{
        connBind();
        const c=document.getElementById('wzc');if(c)c.onclick=()=>{window.__classic=true;menu(title,sub);};
        const sv=document.getElementById('wzstv');if(sv)sv.onclick=async()=>{const r=await shareTCX(REC,{name:'MIWORU'});if(r==='abort')return;sv.textContent=r==='shared'?'Geteilt':'Datei gespeichert';};
        document.getElementById('wzgo').onclick=()=>{if(needName())return;wizSave({done:true});WIZ.init=false;(SAVED?startSaved:start)();};};}
    else if(id==='mode'){q='Fährst du alleine oder mit deiner Crew?';const grp=WIZ.grp||!!GRP_CODE;
      s=grp?'Alle aus deiner Crew geben denselben Crewnamen ein und wählen dieselbe Strecke.':'';
      body=T([['solo','','Allein'],['grp','','Crew']],grp?'grp':'solo')+(grp?'<input id="wzg" class="nl-in" style="font-size:min(5vh,3.2vw);margin-top:1.6vh" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Crewname" aria-label="Crewname" value="'+GRP_CODE+'"><div class="nl-err" id="wzm"></div>':'');
      bind=()=>{document.querySelectorAll('.nl-o').forEach(b=>b.onclick=()=>{const k=b.getAttribute('data-k');
          if(k==='solo'){WIZ.grp=false;GRP_CODE='';try{localStorage.setItem('miworu_group','');}catch(_){}grpJoin();setTimeout(adv,200);document.querySelectorAll('.nl-o').forEach(x=>x.classList.toggle('sel',x===b));}
          else{WIZ.grp=true;R();}});
        const gi=document.getElementById('wzg');if(gi){kk(gi);gi.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')document.getElementById('wzn2').click();};setTimeout(()=>gi.focus(),60);}};
      nextOk=()=>{const gi=document.getElementById('wzg');if(!gi)return true;const c=gi.value.trim().toLowerCase().replace(/[^a-z0-9äöüß]+/g,'').slice(0,24);if(!c){document.getElementById('wzm').textContent='Bitte gib einen Crewnamen ein, nur Buchstaben und Zahlen';return false;}GRP_CODE=c;try{localStorage.setItem('miworu_group',c);}catch(_){}grpJoin();return true;};}
    else{q='Bereit';
      const cx=connHtml();body=cx.list;s=cx.note;
      bind=()=>{
        connBind();
        const c=document.getElementById('wzc');if(c)c.onclick=()=>{window.__classic=true;menu(title,sub);};
        const sv=document.getElementById('wzstv');if(sv)sv.onclick=async()=>{const r=await shareTCX(REC,{name:'MIWORU'});if(r==='abort')return;sv.textContent=r==='shared'?'Geteilt':'Datei gespeichert';};
        document.getElementById('wzgo').onclick=()=>{if(needName())return;wizSave({done:true});WIZ.init=false;(SAVED?startSaved:start)();};};}
    const isGo=id==='dev';
    const segs=steps.map((x,i)=>'<i class="'+(i<WIZ.step?'on':i===WIZ.step?'cur':'')+'"></i>').join('');
    const extras=isGo?'<div class="nl-ex">'+(st&&st.done&&REC.length>1?'<button id="wzstv">Fahrt als Strava-Datei speichern</button>':'')+'<button id="wzc">Weitere Einstellungen: Grafik, Ton, Hilfe</button></div>':'';
    const copy=isGo?'<div class="nl-copy">© 2026 Lars Kröger. Alle Rechte vorbehalten. © OpenStreetMap-Mitwirkende · © Geobasis NRW · Datenquelle: Land Tirol - data.tirol.gv.at (CC BY 4.0) · <a href="/rechtliches.html" target="_blank" rel="noopener">Rechtliches</a></div>':'';
    ov.innerHTML='<div class="nl nl-'+id+'"><div class="nl-logo"><b>MI</b><b>WO</b><b>RU</b><i>SURFIN<br>TRAILS</i></div>'+
      '<div class="nl-main"><div class="nl-line"></div><div class="nl-up">'+(sub?'<div class="nl-sub">'+sub+'</div>':'')+'<div class="nl-row"><div class="nl-q">'+q+'</div><div class="nl-a">'+body+'</div>'+info+'</div></div>'+infoB+
      '<div class="nl-foot"><div class="nl-prog">'+segs+'</div><div class="nl-nav">'+(WIZ.step>0?'<button id="wzb" class="nl-back">Zurück</button>':'')+'<button id="'+(isGo?'wzgo':'wzn2')+'" class="nl-next">'+(isGo?'Start':'Weiter')+'</button></div></div>'+
      (s?'<div class="nl-s">'+s+'</div>':'')+extras+'</div>'+copy+'</div>';
    const bb=document.getElementById('wzb');if(bb)bb.onclick=()=>{WIZ.ret=false;go(WIZ.step-1);};
    const nb=document.getElementById('wzn2');if(nb)nb.onclick=()=>{if(nextOk&&!nextOk())return;adv();};
    bind();
  }
  bindMine();
  document.getElementById('fsb').onclick=()=>{toggleFS();setTimeout(()=>{const b=document.getElementById('fsb');if(b)b.textContent=isFS()?'Vollbild beenden':'Vollbild';},400);};
  document.getElementById('trn').onclick=async()=>{bleMsg='';if(bleGuard())return;try{await trainer.connect();}catch(e){bleMsg=(e&&e.name==='NotFoundError')?'Kein Gerät ausgewählt.':'Trainer: '+(e&&e.message||e);}menu(title,sub);};
  document.getElementById('hlp').onclick=showHelp;
  document.getElementById('dgb').onclick=()=>{   // Textdatei mit Trainer-/Tempo-Protokoll, geht nirgendwohin ausser in den Download-Ordner
    const head=['MIWORU Diagnose-Protokoll','Zeit: '+new Date().toISOString(),'Browser: '+navigator.userAgent,'Strecke: '+RT.label+' · Grafik '+qLabel()+' · FPS-Limit '+(FPSCAP||'frei'),'Trainer: '+(trainer.connected?trainer.name+' · Status: '+trainer.status+' · steuerbar: '+trainer.canControl+' · Bereich: '+trainer.minGrade+' .. '+trainer.maxGrade+' %':'nicht verbunden'),'Click: '+(click.connected?'verbunden':'nein')+' · Schwierigkeit '+DIFFN[diff]+' · Gang '+(gear+7)+'/12 · Uebersetzung '+RATN[RAT],'E-Bike: '+(EBIKE?'an':'aus')+' · Gruppe: '+((GRP.peer&&GRP_CODE)?GRP_CODE:'keine')+' · Eingabe: '+(trainer.connected?'Trainer':'Tastatur'),'Spalten: pos=Meter v=km/h W=Spiel/Trainer-Watt c=Kadenz tv=Trainer-Tempo gr=Steigung % s=Belag G=Gang d=Schwierigkeit r=Uebersetzung eg=Trainer-Steigung snt=gesendet u=Updates/s T/K=Trainer/Tastatur pf=Watt-Faktor P=wirksame Watt fl=Mindesttempo aktiv em=E-Bike-Motor kx=Tastatur-Reserve gp=Meter zur Gruppenmitte gn=Mitfahrer gv=Tempo Mitfahrer km/h',''];
    const txt=head.concat(DIAG.lines).join('\n'),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));a.download='miworu-diagnose-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.txt';
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
    const b=document.getElementById('dgb');if(b)b.textContent='Protokoll gespeichert ✓ ('+DIAG.lines.length+' Zeilen)';
    {   // zusaetzlich in die Zwischenablage (iPad/Bluefy: Datei oft schwer zu finden) -> in Mail/Nachrichten einfuegen
      const done=()=>{const bb=document.getElementById('dgb');if(bb)bb.textContent+=' · kopiert ✓ (einfuegen mit lang tippen)';};
      const fb=()=>{try{const ta=document.createElement('textarea');ta.value=txt;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,txt.length);const ok=document.execCommand('copy');ta.remove();if(ok)done();}catch(e){}};
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,fb);else fb();
    }
    {   // Kurzfassung (max. 2000 Zeichen) geht ueber die Problem-Meldung in die Tabelle: Verbindungsereignisse + letzte Fahrtzeilen
      const ev=DIAG.lines.filter(l=>l.indexOf(' s  F pos')<0&&l.indexOf('Steigung an Trainer')<0).slice(-14).join('\n'),fa=DIAG.lines.filter(l=>l.indexOf(' s  F pos')>=0).slice(-6).join('\n'),sn=DIAG.lines.filter(l=>l.indexOf('Steigung an Trainer')>=0).slice(-3).join('\n');
      const msg=('DIAGNOSE (F pos=Strecke m, v=km/h, W=Spiel/Trainer, c=Kadenz, tv=Trainer-Tempo, gr=Steigung %, s=Oberfl., G=Gang, d=Stufe, r=Uebers., eg=Widerstand gewollt %, snt=gesendet %, u=Rechenschritte/s, T/K=Trainer/Tastatur)\n'+head.slice(2,6).join('\n')+'\n'+ev+'\n'+sn+'\n'+fa).slice(0,2000);
      fetch('/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cat:'Trainer/Bluetooth',msg,contact:'',hp:'',meta:{route:RT.label,pos:(st.pos/1000).toFixed(2)+' km',device:navigator.userAgent.slice(0,110),gfx:QN[quality],trainer:trainer.connected?trainer.name:'nicht verbunden'}})}).then(r=>{const bb=document.getElementById('dgb');if(bb&&r.ok)bb.textContent+=' · gesendet ✓';}).catch(()=>{});
    }
  };
  document.getElementById('hrb').onclick=async()=>{bleMsg='';if(bleGuard())return;try{await hrm.connect();}catch(e){bleMsg=(e&&e.name==='NotFoundError')?'Kein Gerät ausgewählt.':'Brustgurt: '+(e&&e.message||e);}menu(title,sub);};
  const stv=document.getElementById('stv');if(stv)stv.onclick=async()=>{const r=await shareTCX(REC,{name:'MIWORU'});if(r==='abort')return;stv.textContent=r==='shared'?'Geteilt':'Datei gespeichert';};
  document.getElementById('clk').onclick=async()=>{bleMsg='';if(bleGuard())return;try{await click.connect();}catch(e){click.dbg('Koppeln fehlgeschlagen: '+(e&&e.name||'')+' '+(e&&e.message||e));bleMsg=(e&&e.name==='NotFoundError')?'Kein Gerät ausgewählt.':'Click: '+(e&&e.message||e);}menu(title,sub);};
  {const rn=document.getElementById('rname');rn.onkeydown=rn.onkeyup=rn.onkeypress=e=>e.stopPropagation();rn.oninput=()=>{setName(rn.value);const m=document.getElementById('nmmsg');if(m&&NAME)m.textContent='';};}
  document.getElementById('go').onclick=paused?resume:(SAVED?startSaved:start);
  const rst=document.getElementById('rst');if(rst)rst.onclick=()=>{PICK=null;start();};posBind();
}
// Pause + Hauptmenue (Esc oder Menue-Knopf oben rechts, z. B. fuer iPad ohne Tastatur)
function pauseGame(){if(!running)return;running=false;paused=true;trainer.setGrade(0,0.005,true);offEl.style.display='none';menu('Weiterfahren','');}
const menuBtn=document.getElementById('menuBtn');menuBtn.onclick=pauseGame;
hintEl.onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.getAttribute('data-act');if(a==='d1')setDiff(1);else if(a==='d2')setDiff(2);else if(a==='d3')setDiff(3);else if(a==='d4')setDiff(4);else if(a==='v')toggleFS();else if(a==='q')cycleQ();else if(a==='n'){AUDIO.cycleSound();hintHud.k=null;toastEl.textContent='Sound: '+AUDIO.label;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1100);}else if(a==='w')cycleWX();else if(a==='f'){const h=AUDIO.cycleHub();hintHud.k=null;toastEl.textContent='Freilauf: '+(h?h+' Zähne':'aus');toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1200);}};
function resume(){if(needName())return;if(PICK!=null){st.pos=PICK;try{st.v=0;}catch(e){}PICK=null;}logRide();if(GRP_CODE&&!GRP.peer)grpJoin();menuBtn.style.display='';paused=false;running=true;AUDIO.hold(false);ov.style.display='none';hudBox.style.display='block';}
let PICK=null;   // gewaehlte Position (m), wenn der Fahrer eine begonnene Fahrt an anderer Stelle fortsetzen will
function posHtml(p0){PICK=null;return '<div class="nl-pos"><span>Weiter bei <b id="posv">'+(p0/1000).toFixed(1).replace('.',',')+'</b> km</span><input id="posr" type="range" min="0" max="'+Math.floor(TOTAL/100)+'" step="1" value="'+Math.round(p0/100)+'" aria-label="Position auf der Strecke"></div>';}
function posBind(){const r=document.getElementById('posr'),v=document.getElementById('posv');if(!r)return;r.oninput=()=>{PICK=+r.value*100;v.textContent=(PICK/1000).toFixed(1).replace('.',',');};}
const PK='miworu_prog2_'+RKEY;let SAVED=null;   // prog2: alte Fortschritte gehoerten zu anderen Strecken
try{const o=JSON.parse(localStorage.getItem(PK)||'null');if(o&&o.pos>50&&Date.now()-o.ts<864e5)SAVED=o;}catch(e){}
setInterval(()=>{if(running&&st.pos>50&&!st.done)try{localStorage.setItem(PK,JSON.stringify({pos:st.pos,t:st.t,ts:Date.now()}));}catch(e){}},2000);
function clearProg(){SAVED=null;try{localStorage.removeItem(PK);}catch(e){}}
function startSaved(){if(needName())return;const o=SAVED,pk=PICK;start();if(o){st.pos=pk!=null?pk:o.pos;st.t=o.t;}}
function start(){if(needName())return;DIAG.add('START: Trainer '+(trainer.connected?'verbunden':'nicht verbunden')+', Click '+click.devs.length+', Brustgurt '+(hrm.connected?'verbunden':'nicht verbunden'));[2000,6000,15000].forEach(ms=>setTimeout(()=>DIAG.add('Nach Start +'+ms/1000+' s: Trainer '+(trainer.connected?'verbunden':'GETRENNT')+', Click '+(click.connected?'verbunden':'GETRENNT')+', Brustgurt '+(hrm.connected?'verbunden':'GETRENNT')),ms));logRide();AUDIO.init();if(GRP_CODE&&!GRP.peer)grpJoin();menuBtn.style.display='';clearProg();paused=false;reset();if(trainer.connected)trainer.setGrade(0,0.005,true);running=true;AUDIO.hold(false);lastSec=-1;ov.style.display='none';hudBox.style.display='block';}
setInterval(()=>{document.body.classList.toggle('riding',!!running&&!paused&&ov.style.display==='none');},150);   // Tachos nur waehrend der Fahrt (nicht in Setup, Menue, Pause, Auswertung)

// ================= Kamera & Render =================
const smp={x:0,y:0,z:0,h:0},smp2={x:0,y:0,z:0,h:0};
function sample(s,o){
  const e=s<0?s:0;s=clamp(s,0,TOTAL-0.001);
  const i=Math.floor(s/SEG),f=s/SEG-i;
  o.h=HS[i]+wrapA(HS[Math.min(i+1,N)]-HS[i])*f;
  o.x=lerp(PX[i],PX[i+1],f)+Math.sin(o.h)*e;o.y=lerp(PY[i],PY[i+1],f);o.z=lerp(PZ[i],PZ[i+1],f)+Math.cos(o.h)*e;
}
const lookT=new THREE.Vector3(),lookC=new THREE.Vector3(0,60,0),ctr=new THREE.Vector3();
let camInit=false,BRK=0,yawC=0;
const OR={cx:MCX,cz:MCZ,r:1000,h:420,ly:55,cr:260};
const RAIN_N=900,rainG=new THREE.BufferGeometry(),rainP=new Float32Array(RAIN_N*6),rainS=new Float32Array(RAIN_N*3);
for(let k=0;k<RAIN_N;k++){rainS[k*3]=(Math.random()-0.5)*26;rainS[k*3+1]=Math.random()*14;rainS[k*3+2]=(Math.random()-0.5)*26;}
rainG.setAttribute('position',new THREE.BufferAttribute(rainP,3));
const rainM=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:0xcfd8e0,transparent:true,opacity:0.28,depthWrite:false,fog:false}));rainM.frustumCulled=false;rainM.visible=false;scene.add(rainM);
function updateRain(dt){
  rainM.visible=WX===2;if(WX!==2)return;const wr=STORMFX?1:WXR;rainM.material.opacity=Math.min(0.5,(STORMFX?0.42:0.28)*(0.62+0.38*wr));rainG.setDrawRange(0,Math.round(RAIN_N*clamp(0.3+0.7*wr,0.3,1))*2);   // Regenstaerke: weniger/mehr und kraeftigere Striche
  const cx=camera.position.x,cy=camera.position.y-2,cz=camera.position.z,vv=(running?st.v:0);
  for(let k=0;k<RAIN_N;k++){
    rainS[k*3+1]-=dt*(STORMFX?13:9*(0.85+0.15*wr));let y=rainS[k*3+1];
    if(y<0){rainS[k*3+1]=y+14;rainS[k*3]=(Math.random()-0.5)*26;rainS[k*3+2]=(Math.random()-0.5)*26;y=rainS[k*3+1];}
    const x=cx+rainS[k*3],z=cz+rainS[k*3+2],yy=cy+y;
    rainP.set([x,yy,z,x+0.012*vv+WIND.x*0.05,yy+0.45,z+0.02*vv+WIND.z*0.05],k*6);
  }
  rainG.attributes.position.needsUpdate=true;
}
// Tropfen auf der "Linse": spritzen bei Pfuetzen auf, laufen leicht ab, verformen sich und verschwinden nach einigen Sekunden
const dropC=document.createElement('canvas');dropC.id='drops';dropC.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';document.getElementById('wrap').appendChild(dropC);
const dropX=dropC.getContext('2d'),DROPS=[];
function splashDrops(v){
  const W=dropC.width||window.innerWidth,H=dropC.height||window.innerHeight,n=Math.min(26,6+Math.round(v*1.6));
  for(let k=0;k<n;k++){const rr=(0.004+Math.random()*0.012)*Math.min(W,H);DROPS.push({x:W*(0.12+Math.random()*0.76),y:H*(0.25+Math.random()*0.7),r:rr,life:2.8+Math.random()*3.2,age:-Math.random()*0.15,vy:(2+Math.random()*7)*H/700});}
}
function drawDrops(dt){
  const W=window.innerWidth,H=window.innerHeight;if(dropC.width!==W||dropC.height!==H){dropC.width=W;dropC.height=H;}
  if(WX===2&&running&&Math.random()<dt*2.2*WXR)DROPS.push({x:W*Math.random(),y:H*(0.1+Math.random()*0.8),r:(0.003+Math.random()*0.007)*Math.min(W,H),life:2.5+Math.random()*3,age:0,vy:(1+Math.random()*4)*H/700});
  dropX.clearRect(0,0,W,H);if(!running)return;
  for(let i=DROPS.length-1;i>=0;i--){const d=DROPS[i];d.age+=dt;if(d.age<0)continue;const u=d.age/d.life;if(u>=1){DROPS.splice(i,1);continue;}
    const fin=Math.min(1,u/0.12),fout=u<0.55?1:1-(u-0.55)/0.45,al=fin*fout;if(u>0.35)d.y+=d.vy*dt*(u-0.2);
    const rx=d.r*(1-0.35*u*u),ry=d.r*(1+1.1*Math.max(0,u-0.3));   // wird mit der Zeit schmaler und laeuft nach unten aus
    const g=dropX.createRadialGradient(d.x-rx*0.25,d.y-ry*0.3,rx*0.1,d.x,d.y,Math.max(rx,ry));
    g.addColorStop(0,'rgba(255,255,255,'+(0.16*al).toFixed(3)+')');g.addColorStop(0.7,'rgba(210,225,235,'+(0.16*al).toFixed(3)+')');g.addColorStop(1,'rgba(20,28,36,'+(0.5*al).toFixed(3)+')');
    dropX.fillStyle=g;dropX.beginPath();dropX.ellipse(d.x,d.y,rx,ry,0,0,6.2832);dropX.fill();
    dropX.fillStyle='rgba(255,255,255,'+(0.8*al).toFixed(3)+')';dropX.beginPath();dropX.ellipse(d.x-rx*0.3,d.y-ry*0.4,rx*0.22,ry*0.16,0,0,6.2832);dropX.fill();}
}
// ================= Grafik+: Tageszeit (T), Jahreszeit (J), Partikel (Laub, Schnee, Staub), Tempo-Effekte =================
function softTex(kind){const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');
  if(kind==='leaf'){x.fillStyle='#fff';x.beginPath();x.ellipse(16,16,13,7,0.6,0,6.3);x.fill();}
  else{const g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.45,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);}
  return new THREE.CanvasTexture(c);}
const PTS_U={uScale:{value:600},uLit:{value:1}};
function mkPts(n,tex,additive){
  const g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),sz=new Float32Array(n),al=new Float32Array(n),col=new Float32Array(n*3);
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aSize',new THREE.BufferAttribute(sz,1));g.setAttribute('aAlpha',new THREE.BufferAttribute(al,1));g.setAttribute('aCol',new THREE.BufferAttribute(col,3));
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:tex},uScale:PTS_U.uScale,uLit:PTS_U.uLit},transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:'attribute float aSize,aAlpha;attribute vec3 aCol;uniform float uScale;varying float vA;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=min(160.0,aSize*uScale/max(0.1,-mv.z));vA=aAlpha;vC=aCol;}',
    fragmentShader:'uniform sampler2D map;uniform float uLit;varying float vA;varying vec3 vC;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC*uLit,t.a*vA);}'});
  const p=new THREE.Points(g,m);p.frustumCulled=false;p.visible=false;scene.add(p);
  return {p,g,pos,sz,al,col,n,m};}
const T_LEAF=softTex('leaf'),T_SOFT=softTex('soft');
const FALL=mkPts(1500,T_LEAF,false),FALL_PH=new Float32Array(1500).map(()=>Math.random()*6.283),FALL_REST=new Float32Array(1500);   // FALL_REST: Herbstlaub bleibt nach der Landung einige Sekunden auf dem Boden liegen
const DUST=mkPts(110,T_SOFT,false),DUST_V=new Float32Array(110*3),DUST_L=new Float32Array(110),DUST_A=new Float32Array(110);let dustI=0,dustAcc=0;
let SEAS=0,SPD=0;
// ---- Gewitter: Boeen (Wind), Blitz-Flash, Laub im Sturm ----
const WIND={k:0,g:0,x:0,z:0,dir:0,gt:0,dur:3,pk:1,next:2,lt:5};
const FLASH=document.createElement('div');FLASH.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:4;background:#e2e8ff;opacity:0;transition:opacity .07s linear';document.getElementById('wrap').appendChild(FLASH);
function stormSync(){   // schaltet die Laub-Partikel zwischen Sturm und Jahreszeit um
  const on=STORM();if(on===STORMFX)return;STORMFX=on;WIND.next=1.5;WIND.lt=10+Math.random()*15;WIND.gt=0;
  if(on){FALL.p.visible=false;const c=camera.position;   // Gewitter ohne fliegendes Laub
    for(let i=0;i<FALL.n;i++){FALL.pos[i*3]=c.x+(Math.random()-0.5)*18;FALL.pos[i*3+1]=c.y-4+Math.random()*16;FALL.pos[i*3+2]=c.z+(Math.random()-0.5)*18;
      const k=Math.random();FALL.col.set(k<0.3?[.62,.78,.28]:k<0.55?[.95,.8,.28]:k<0.8?[1,.58,.16]:[.85,.3,.1],i*3);FALL.al[i]=1;FALL.sz[i]=0.12+Math.random()*0.08;}
    FALL.g.attributes.aCol.needsUpdate=true;FALL.g.attributes.aAlpha.needsUpdate=true;FALL.g.attributes.aSize.needsUpdate=true;}
  else seasonSet(SEAS);
}
function lightning(){   // Blitz: mehrfaches Aufflackern, Donner kommt je nach Entfernung verzoegert; jeder dritte Blitz ist ein Einschlag in der Naehe (gleissend hell, Knall sofort, Rad wackelt)
  const heavy=Math.random()<0.34,dist=heavy?Math.random()*0.1:Math.random();
  const seq=heavy?[[0,1],[70,0.3],[140,1],[230,0.4],[310,0.9],[400,0.25],[520,0.6],[700,0]]:[[0,0.8],[90,0.2],[170,0.65],[330,0]];
  seq.forEach(([d,o])=>setTimeout(()=>{FLASH.style.opacity=(o*(1-dist*0.45)).toFixed(2);},d));
  setTimeout(()=>{AUDIO.thunder(dist,heavy);if(heavy){SHK.vy+=0.6;SHK.vr+=(Math.random()-0.5)*2.5;SHK.wv+=(Math.random()<0.5?-1:1)*90;}else if(dist<0.35){SHK.vy+=0.22;SHK.vr+=(Math.random()-0.5)*0.8;}},heavy?120+dist*800:300+dist*3200);}
function noirFlash(){   // leichter Blitz: kurzes, schwaches Aufflackern, ferner Donner, kein Wackeln
  const dist=0.55+Math.random()*0.45,seq=Math.random()<0.4?[[0,0.34],[80,0.08],[160,0.28],[300,0]]:[[0,0.3],[110,0]];
  seq.forEach(([d,o])=>setTimeout(()=>{FLASH.style.opacity=(o*(1-dist*0.4)).toFixed(2);},d));
  setTimeout(()=>{try{AUDIO.thunder(dist,false);}catch(e){}},500+dist*3200);}
function windFx(dt,t){
  if(!STORMFX){if(WIND.k||WIND.g){WIND.k=WIND.g=WIND.x=WIND.z=0;AUDIO.setWind(0,false);}return;}
  WIND.next-=dt;
  if(WIND.gt<=0&&WIND.next<=0){WIND.gt=WIND.dur=2.5+Math.random()*2.5;WIND.pk=0.7+Math.random()*0.3;WIND.dir=Math.random()*6.283;WIND.next=3+Math.random()*6;
    if(running){const sg=Math.random()<0.5?-1:1;SHK.vr+=sg*0.5*WIND.pk;SHK.wv+=sg*45*WIND.pk;}}   // Boe erfasst das Rad
  let g=0;if(WIND.gt>0){WIND.gt-=dt;const u=1-Math.max(0,WIND.gt)/WIND.dur;g=Math.pow(Math.sin(Math.PI*u),2)*WIND.pk;}
  WIND.g=g;WIND.k=Math.min(1,0.22+0.78*g);const sp=1.2+9*g;WIND.x=Math.cos(WIND.dir)*sp;WIND.z=Math.sin(WIND.dir)*sp;
  if(g>0.45&&running)SHK.vr+=(Math.random()-0.5)*0.05*g;
  AUDIO.setWind(WIND.k,true);
  WIND.lt-=dt;if(WIND.lt<=0&&running&&!paused){WIND.lt=105+Math.random()*30;lightning();}   // ein Blitz etwa alle 2 Minuten
}
function seasonSet(m){
  SEAS=m;try{localStorage.setItem('miworu_sea',m);}catch(e){}
  SEA.aut.value=m===1?1:0;SEA.win.value=m===2?1:0;
  let mn=1e9,mx=-1e9;for(let i=0;i<=N;i+=4){mn=Math.min(mn,PY[i]);mx=Math.max(mx,PY[i]);}
  SEA.snowY.value=(RT&&RT.alp)?mn+(mx-mn)*0.3:-1e5;SEA.snowK.value=(RT&&RT.alp)?1:0.56;   // ausserhalb der Alpen liegt nur leichter Schnee
  FALL.p.visible=m===2||(m===1&&SPEC!=='fir'&&!(RT&&RT.alp));   // Nadelwald (Tannen) und Alpen: kein Laubfall im Herbst
  FALL.m.uniforms.map.value=m===1?T_LEAF:T_SOFT;FALL_REST.fill(0);
  const c=camera.position;for(let i=0;i<FALL.n;i++){FALL.pos[i*3]=c.x+(Math.random()-0.5)*32;FALL.pos[i*3+1]=c.y-4+Math.random()*16;FALL.pos[i*3+2]=c.z+(Math.random()-0.5)*32;
    const k=Math.random();if(m===1){const a=k<0.3?[1,.62,.14]:k<0.58?[.95,.42,.08]:k<0.8?[.72,.17,.07]:[.86,.78,.22];FALL.col.set(a,i*3);}else FALL.col.set([.95,.97,1],i*3);FALL.al[i]=m===1?(i<380?0.92:0):0.85;FALL.sz[i]=m===1?0.15:0.07+Math.random()*0.05;}   // Winter: viel mehr Flocken (1500), Herbst weiter 380 Blaetter
  FALL.g.attributes.aCol.needsUpdate=true;FALL.g.attributes.aAlpha.needsUpdate=true;FALL.g.attributes.aSize.needsUpdate=true;
  if(BK)applySun(true);
}
function sunAltAt(utc){const d=new Date(),doy=Math.floor((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,0))/864e5);
  const phi=51.6*Math.PI/180,dec=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+doy)/365),H=(((utc+7.6/15)%24+24)%24-12)*15*Math.PI/180;
  return Math.asin(clamp(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H),-1,1))*180/Math.PI;}
function todSet(m){
  TODM=m;TODUTC=null;try{localStorage.setItem('miworu_tod',m);}catch(e){}
  if(NIGHT_AUTO){NIGHT_AUTO=false;if(!NIGHT_MAN){NIGHT=false;nightApply();}}
  if(m>0){let mx=-99,hm=12;for(let h=0;h<24;h+=0.05){const a=sunAltAt(h);if(a>mx){mx=a;hm=h;}}
    TODUTC=hm;
    if(m===1){const t=Math.min(8,mx*0.6);for(let h=hm;h>0;h-=0.05)if(sunAltAt(h)<t){TODUTC=h;break;}}
    else if(m===3){const t=Math.min(6,mx*0.45);for(let h=hm;h<24;h+=0.05)if(sunAltAt(h)<t){TODUTC=h;break;}}
    else if(m===4){for(let h=hm;h<24;h+=0.05)if(sunAltAt(h)<-3){TODUTC=h;break;}}
    else if(m===5){let mn=99;for(let h=0;h<24;h+=0.05){const a=sunAltAt(h);if(a<mn){mn=a;TODUTC=h;}}}}   // Nacht: Zeitpunkt mit dem tiefsten Sonnenstand
  if(BK)applySun(true);
}
function toastMsg(t){toastEl.textContent=t;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('on'),1600);}
const _gd=new THREE.Vector3(),_gs=new THREE.Vector3();
function updateFx(dt,now){
  PTS_U.uScale.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
  const hl=NIGHT?0.12:clamp(0.3+sun.intensity*0.3+hemi.intensity*0.2,0.3,1.0);PTS_U.uLit.value=hl;
  const c=camera.position,t=now*0.001,run=running&&!st.done;windFx(dt,t);
  if(FALL.p.visible){const sp=STORMFX?0.8:SEAS===1?1.0:1.3,p=FALL.pos,aut=SEAS===1&&!STORMFX;
    for(let i=0;i<FALL.n;i++){const ph=FALL_PH[i],j=i*3,al=aut&&i<380,rest=al&&FALL_REST[i]>0;
      if(rest){   // gelandetes Laub: liegt am Boden (folgt dem Gelaende), nach einigen Sekunden faellt ein neues Blatt von oben nach
        FALL_REST[i]-=dt;
        if(FALL_REST[i]<=0){FALL_REST[i]=0;p[j]=c.x+(Math.random()-0.5)*28;p[j+2]=c.z+(Math.random()-0.5)*28;p[j+1]=Math.max(c.y,gnd(p[j],p[j+2]))+3+Math.random()*7;}
        else{let dx=p[j]-c.x,dz=p[j+2]-c.z;if(dx>16)p[j]-=32;else if(dx<-16)p[j]+=32;if(dz>16)p[j+2]-=32;else if(dz<-16)p[j+2]+=32;p[j+1]=gnd(p[j],p[j+2])+0.03;FALL.sz[i]=0.12;}
        continue;}
      p[j]+=(Math.sin(t*1.3+ph)*(SEAS===1?0.7:0.3)+0.25)*dt;p[j+1]-=sp*dt*(0.7+0.3*Math.sin(ph*3));p[j+2]+=Math.cos(t*1.1+ph*1.7)*(SEAS===1?0.5:0.2)*dt;
      if(STORMFX){const lm=0.5+0.9*Math.abs(Math.sin(ph*5));p[j]+=WIND.x*lm*dt;p[j+2]+=WIND.z*lm*dt;p[j+1]+=WIND.g*dt*(1.2+2.8*Math.sin(ph*3+t*3.1));}   // Boeen wirbeln das Laub durch die Luft
      let dx=p[j]-c.x,dz=p[j+2]-c.z;const bw=STORMFX?9:16;if(dx>bw)p[j]-=bw*2;else if(dx<-bw)p[j]+=bw*2;if(dz>bw)p[j+2]-=bw*2;else if(dz<-bw)p[j+2]+=bw*2;   // Sturm: dichtere Wolke aus Laub um den Fahrer
      if(al){const gy=gnd(p[j],p[j+2])+0.03;if(p[j+1]<=gy){p[j+1]=gy;FALL_REST[i]=6+Math.random()*12;}else if(p[j+1]>c.y+12)p[j+1]-=16;}   // Herbstlaub landet auf dem Gelaende statt unter dem Rad weiterzufallen
      else if(p[j+1]<c.y-4)p[j+1]+=16;else if(p[j+1]>c.y+12)p[j+1]-=16;
      if(SEAS===1||STORMFX)FALL.sz[i]=(STORMFX?0.5:0.15)*(0.5+0.5*Math.abs(Math.sin(t*2.4+ph*7)));}
    FALL.g.attributes.position.needsUpdate=true;if(SEAS===1||STORMFX)FALL.g.attributes.aSize.needsUpdate=true;}
  // Staub und Spritzer auf Schotter/Trail
  const si=clamp(Math.round(st.pos/SEG),0,N),dusty=run&&SURF[si]!==0&&st.v>3.5&&WX!==2;
  if(dusty){camera.getWorldDirection(_gd);_gd.y=0;_gd.normalize();dustAcc+=dt*st.v*2.4;
    while(dustAcc>1){dustAcc-=1;const i=dustI++%DUST.n,j=i*3,fw=1.6+Math.random()*1.4,sd=(Math.random()-0.5)*1.5;
      const x=c.x+_gd.x*fw-_gd.z*sd,z=c.z+_gd.z*fw+_gd.x*sd;DUST.pos[j]=x;DUST.pos[j+1]=gnd(x,z)+0.08;DUST.pos[j+2]=z;
      DUST_V[j]=-_gd.x*st.v*0.12+(Math.random()-0.5)*0.8;DUST_V[j+1]=0.5+Math.random()*0.9;DUST_V[j+2]=-_gd.z*st.v*0.12+(Math.random()-0.5)*0.8;
      DUST_L[i]=0.7+Math.random()*0.8;DUST_A[i]=0;DUST.col.set([0.62,0.55,0.45],j);}
    DUST.g.attributes.aCol.needsUpdate=true;}
  let any=false;for(let i=0;i<DUST.n;i++){if(DUST_L[i]<=0){DUST.al[i]=0;continue;}any=true;const j=i*3;DUST_A[i]+=dt;const u=DUST_A[i]/DUST_L[i];
    if(u>=1){DUST_L[i]=0;DUST.al[i]=0;continue;}
    DUST.pos[j]+=DUST_V[j]*dt;DUST.pos[j+1]+=DUST_V[j+1]*dt;DUST.pos[j+2]+=DUST_V[j+2]*dt;DUST_V[j+1]*=1-dt*1.2;
    DUST.sz[i]=0.25+u*0.9;DUST.al[i]=0.4*Math.pow(1-u,1.4);}
  DUST.p.visible=any;if(any){DUST.g.attributes.position.needsUpdate=true;DUST.g.attributes.aSize.needsUpdate=true;DUST.g.attributes.aAlpha.needsUpdate=true;}
  // Tempo: Randunschaerfe und Vignette, Sonnenstrahlen (nur Stufe Hoch)
  SPD+=(0-SPD)*Math.min(1,dt*2.5);   // Tempogefuehl ab ca. 25 km/h (vorher erst ab 43), volle Staerke ab ca. 68 km/h; Rand-Unschaerfe und Vignette liegen schon im Nachbearbeitungs-Shader, kosten nichts extra
  if(FXon&&FXP){const U=FXP.uniforms;U.spd.value=SPD;
    camera.getWorldDirection(_gd);const fc=_gd.dot(SUN);let ray=0;
    if(BK&&fc>0.12&&!NIGHT&&WX!==2){_gs.copy(c).addScaledVector(SUN,1000).project(camera);U.sunUV.value.set(_gs.x*0.5+0.5,_gs.y*0.5+0.5);
      const alt=window.__sun?window.__sun.alt:30;ray=sstep(0.12,0.55,fc)*(0.4+0.6*(1-sstep(10,34,alt)))*(WX===1?0.45:1)*(TODM===2?0.5:1);}
    U.ray.value=ray;
    U.glr.value=(BK&&fc>0.7&&!NIGHT&&WX!==2)?sstep(0.7,0.98,fc)*(0.3+0.7*(1-sstep(12,40,window.__sun?window.__sun.alt:30)))*(WX===1?0.5:1):0;}
}

// Nightride-Lampe: sichtbarer Lichtkegel (additive Scheiben, von Baeumen verdeckt) und Insekten im Strahl; nur Stufe Hoch
const BEAM=new THREE.Group();BEAM.visible=false;scene.add(BEAM);
for(let k=0;k<14;k++){const d=3+k*3.2,m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:T_SOFT,color:0xfff1d6,transparent:true,opacity:0.02,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));m.position.z=-d;m.scale.setScalar(2*d*0.27);m.renderOrder=5;m.frustumCulled=false;m.userData.o=0.02*Math.exp(-d/26);BEAM.add(m);}
const INS=mkPts(22,T_SOFT,true),INS_W=new Float32Array(22*3),INS_P=new Float32Array(22).map(()=>Math.random()*6.28);INS.m.uniforms.uLit={value:1};
const _im=new THREE.Matrix4(),_iv=new THREE.Vector3();
function updateBeam(dt,now){
  const on=NIGHT&&quality>2;BEAM.visible=on;INS.p.visible=on;if(!on)return;
  const c=camera.position,t=now*0.001;
  BEAM.quaternion.copy(camera.quaternion);BEAM.position.set(0,-0.28,-0.3).applyQuaternion(camera.quaternion).add(c);
  const bm=1+(WX?1.8:0)+GF.value.x*2.5;BEAM.children.forEach(m=>{m.material.opacity=m.userData.o*bm;});
  camera.updateMatrixWorld();_im.copy(camera.matrixWorld).invert();
  for(let i=0;i<22;i++){const j=i*3;INS_W[j]+=(Math.random()-0.5)*dt*3.5;INS_W[j+1]+=(Math.random()-0.5)*dt*3.5;INS_W[j+2]+=(Math.random()-0.5)*dt*3.5;
    _iv.set(INS_W[j],INS_W[j+1],INS_W[j+2]).applyMatrix4(_im);
    if(_iv.z>-2||_iv.z<-26||Math.hypot(_iv.x,_iv.y+0.3)>-_iv.z*0.27){const z=-(6+Math.random()*18),r=Math.sqrt(Math.random())*0.25*-z,a=Math.random()*6.283;_iv.set(Math.cos(a)*r,Math.sin(a)*r-0.3,z).applyMatrix4(camera.matrixWorld);INS_W[j]=_iv.x;INS_W[j+1]=_iv.y;INS_W[j+2]=_iv.z;}
    INS.pos[j]=INS_W[j];INS.pos[j+1]=INS_W[j+1];INS.pos[j+2]=INS_W[j+2];INS.sz[i]=0.06;INS.al[i]=0.25+0.6*Math.abs(Math.sin(t*(7+INS_P[i])+INS_P[i]*9));INS.col.set([1,0.95,0.8],j);}
  INS.g.attributes.position.needsUpdate=true;INS.g.attributes.aAlpha.needsUpdate=true;INS.g.attributes.aSize.needsUpdate=true;INS.g.attributes.aCol.needsUpdate=true;
}
try{const q=new URLSearchParams(location.search);let a=({standard:0,herbst:1,winter:2})[q.get('jahreszeit')],b=({live:0,morgen:1,mittag:2,abend:3,daemmerung:4,nacht:5})[q.get('tageszeit')];
  if(a===undefined)a=+localStorage.getItem('miworu_sea')||0;if(b===undefined)b=+localStorage.getItem('miworu_tod')||0;
  if(a>0)seasonSet(a);if(b>0&&BK)todSet(b);}catch(e){}
function render(dt,now){
  updateRain(dt);drawDrops(dt);updateFx(dt,now);updateBeam(dt,now);
  sample(st.pos,smp);
  const rx=-Math.cos(smp.h),rz=Math.sin(smp.h);
  const bx=smp.x+rx*st.x,bz=smp.z+rz*st.x,by=smp.y+0.07+(running||st.done?tabH(st.pos):0);
  bike.position.set(bx,by,bz);
  const gi=Math.min(N-1,Math.floor(st.pos/SEG));
  st.pitch+=(-Math.atan(GR[gi]/100)-st.pitch)*Math.min(1,dt*5);
  bike.rotation.set(st.pitch,smp.h,st.lean);
  wheels[0].rotation.x=st.wheel;wheels[1].rotation.x=st.wheel;
  poseLegs(st.crank);
  const fp=running||st.done;
  bike.visible=!fp;
  cockpitEl.style.display=fp?'block':'none';if(!fp){FORK.style.display='none';if(LK3)for(const k in LKF)LKF[k].style.display='none';}document.body.classList.toggle('fpv',fp);
  if(fp){
    {const tg=clamp((-CKENV.gr-2)/5,0,1)*clamp(((running?st.v:0)-4)/4,0,1);STD+=(tg-STD)*(1-Math.exp(-dt*1.6));}
    const ey=by+1.3+STD*0.22,k=1-Math.exp(-dt*9);
    camera.position.set(bx+Math.sin(smp.h)*0.05+rx*Math.sin(st.crank)*0.011*Math.min(1,st.power/150),ey+Math.sin(st.wheel*0.9)*0.004*Math.min(1,st.v/4)+Math.abs(Math.sin(st.crank))*0.006*Math.min(1,st.power/150)-BRK*0.025+(running?(SHK.y+airH())*0.9+(SHK.buzz||0)*0.0055:0),bz+Math.cos(smp.h)*0.05);
    if(running&&SHK.buzz){camera.position.x+=rx*SHK.buzz*0.0022;camera.position.z+=rz*SHK.buzz*0.0022;}   // Rauschen des Untergrunds auch seitlich im Bild
    {const cx0=camera.position.x,cz0=camera.position.z,gm=Math.max(gnd(cx0,cz0),gnd(cx0-Math.sin(smp.h)*0.8,cz0-Math.cos(smp.h)*0.8),gnd(cx0+Math.sin(smp.h)*1.2,cz0+Math.cos(smp.h)*1.2));if(camera.position.y<gm+0.95)camera.position.y=gm+0.95;}   // Kamera nie unter oder in das Gelaende (Absatzkanten, Steilstuecke)
    sample(st.pos+9,smp2);
    lookT.set(smp2.x+rx*st.x*0.9,smp2.y+1.15,smp2.z+rz*st.x*0.9);
    {   // Blickrichtung als Winkel glaetten + Drehrate begrenzen: Spitzkehren schwenken weich wie ein Kopf, statt zu ruckeln
      const dx=lookT.x-camera.position.x,dz=lookT.z-camera.position.z,yT=Math.atan2(dx,dz),dist=Math.max(2,Math.hypot(dx,dz));
      if(!camInit){yawC=yT;lookC.copy(lookT);camInit=true;}
      else{let d=yT-yawC;d=Math.atan2(Math.sin(d),Math.cos(d));const mx=2.0*dt;d=clamp(d*(1-Math.exp(-dt*5)),-mx,mx);yawC+=d;
        lookC.x=camera.position.x+Math.sin(yawC)*dist;lookC.z=camera.position.z+Math.cos(yawC)*dist;lookC.y+=(lookT.y-lookC.y)*k;}
    }
    camera.fov+=((70+Math.min(12,st.v*0.9)+3*SPD+2.5*STD)-camera.fov)*Math.min(1,dt*3);camera.updateProjectionMatrix();   // bergab und schnell: Blickfeld weitet sich bis ca. +5,5 Grad (kostenlos, die Projektion wird ohnehin pro Bild gesetzt)
    if(SPD>0.02){camera.position.x+=(Math.random()-0.5)*0.004*SPD;camera.position.y+=(Math.random()-0.5)*0.004*SPD;camera.position.z+=(Math.random()-0.5)*0.004*SPD;}   // feines Windflattern der Kamera ab 25 km/h
    ctr.set(bx,by,bz);
  }else{
    const t=AUTOR?1.1:now*0.00006+0.6;
    const ox=OR.cx+Math.cos(t)*OR.r,oz=OR.cz+Math.sin(t)*OR.r,gC=gnd(OR.cx,OR.cz),oh=Math.max(OR.h,gnd(ox,oz)+300,gC+330),oly=Math.max(OR.ly,gC+40);   // Hochgebirge: Kamera ueber dem Gelaende, Blick auf die Strecke
    camera.position.set(ox,oh,oz);lookC.set(OR.cx,oly,OR.cz);
    camera.fov=50;camera.updateProjectionMatrix();camInit=false;
    ctr.set(OR.cx+Math.cos(t)*OR.cr,oly+2,OR.cz+Math.sin(t)*OR.cr);
  }
  camera.lookAt(lookC);
  if(fp){
    camera.rotateZ(-st.lean*0.55+SHK.r*0.5+Math.sin(st.crank)*0.006*Math.min(1,st.power/150));             // Neigung in Kurven + Ruppeln
    camera.rotateX((running?Math.atan(tabD(st.pos))*0.7:0)-BRK*0.03+SHK.y*0.9+(SHK.air?0.035*Math.cos(Math.PI*airU()):0));
    const deg=clamp(st.bar,-17,17);                     // Lenker dreht mit
    cockpitEl.style.transform='translate(-50%,'+((18.5+(LK3?0:Math.abs(deg))*0.062-(SHK.y+airH()*0.6)*70-(SHK.buzz||0)*0.12)*(LK3?0.52:1)).toFixed(2)+'%) rotate('+clamp((LK3?0:deg)+SHK.r*25+SHK.w+Math.sin(st.crank)*0.7*Math.min(1,st.power/150),-22,22).toFixed(2)+'deg)';
    {   // Eindruck 'im Stehen, von oben aufs Rad schauen': Lenkerbild nach vorn gekippt, Blick etwas nach unten
      const K=CK_STAND;
      cockpitEl.style.transform+=' translateY('+(STD*5*(LK3?0.52:1)).toFixed(2)+'%) scaleY('+(K[0]*(1-0.12*STD)).toFixed(3)+')';
      {const fc=forkComp(Math.min(0.05,Math.max(0.001,(now-(CKENV.t||now))/1000)));CKENV.t=now;FORK.style.display='block';FORK.style.transform=cockpitEl.style.transform;cockpitEl.style.transform+=' translateY('+(fc*7*(LK3?0.52:1)).toFixed(2)+'%)';}
      cockpitEl.style.transformOrigin='50% '+(LK3?((336+K[4]*3.64)/7).toFixed(2):K[4])+'%';CKW.style.transformOrigin=cockpitEl.style.transformOrigin;
      camera.rotateX(-(K[1]+STD*4)*Math.PI/180);
      updateCockFx(now,deg);
      if(LK3){const t=clamp(deg/7,-1,1),at=Math.abs(t)*6,i=Math.min(5,Math.floor(at)),f=at-i,sd=t<0?'l':'r';   // Position 0..4 zwischen Mitte und Foto, benachbarte Bilder weich ueberblendet
        for(const k in LKF){const e=LKF[k];e.style.display='none';}
        const lo=i===0?null:LKF[sd+i],hi=LKF[sd+(i+1)];
        const hOp=sstep(0.46,0.54,f);if(lo){lo.style.opacity=hOp>=0.999?'0':'1';}cockpitEl.style.opacity=i===0&&hOp<0.999?'1':'0';   // ist das naechste Bild voll sichtbar (z.B. voller Einschlag), darunter nichts mehr zeigen -> kein Doppelbild
        
        hi.style.opacity=hOp.toFixed(3);   // nur kurz im Grenzbereich ueberblenden, sonst Doppelbild
        for(const e of [lo,hi]){if(!e)continue;e.style.transform=cockpitEl.style.transform;e.style.transformOrigin=cockpitEl.style.transformOrigin;e.style.display='block';}
        FORK.style.display='none';
        const nm=at<0.5?'c':sd+Math.min(6,Math.round(at));   // Masken (Reifen, Matsch, Nässe, Glanz) folgen dem gerade gezeigten Bild
        if(nm!==LKMK){LKMK=nm;const ur=(x)=>'url('+x+')';
          for(const d of [CKT,CKP,CKM]){d.style.webkitMask=d.style.mask=ur('/assets/ui/cockpit3_tm_'+nm+'.png')+' 0 0/100% 100% no-repeat';}
          CKB.style.backgroundImage=ur('/assets/ui/cockpit3_dA_'+nm+'.webp');CKB2.style.backgroundImage=ur('/assets/ui/cockpit3_dB_'+nm+'.webp');   // Dreck ist im Bild verankert und wandert mit den Teilen
          for(const d of [CKB,CKB2]){d.style.backgroundSize='100% 100%';d.style.backgroundRepeat='no-repeat';d.style.backgroundPosition='0 0';}
          for(const d of [CKB,CKB2,CKH,CKS,CKG,CKD]){d.style.webkitMask=d.style.mask=ur('/assets/ui/cockpit3_'+nm+'.webp')+' 0 0/100% 100% no-repeat';}}
        CKW.style.aspectRatio='1500/700';}}
  }
  sky.position.copy(camera.position);sky.material.uniforms.time.value=now*0.001;nightFrame();
  if(BK)applySun();
  if(BK&&BIRDS.length){const t=now*0.001;BIRDS.forEach(b=>{
    const a=b.ph+b.w*t,x=b.cx+Math.cos(a)*b.r,z=b.cz+Math.sin(a)*b.r,y=b.y0+b.alt+Math.sin(t*0.23+b.ph)*3.5;
    const sg=Math.sign(b.w);b.g.position.set(x,y,z);b.g.rotation.set(0,Math.atan2(-Math.sin(a)*sg,Math.cos(a)*sg),0.28*sg);
    const cyc=((t+b.t0)%9)/9,flap=cyc<0.45?Math.sin(t*b.fp*2)*0.75:Math.sin(t*0.9+b.ph)*0.08;   // Fluegelschlag, dann Gleitphase
    b.L.rotation.z=flap;b.R.rotation.z=-flap;});}
  {   // Sonnenglanz (Lens-Glow) nur wenn man Richtung Sonne schaut
    camera.getWorldDirection(_cd);const fc=_cd.dot(SUN);
    if(fc>0.55&&!WX){_sv.copy(camera.position).addScaledVector(SUN,1000).project(camera);
      const o=clamp((fc-0.55)/0.4,0,1);glowEl.style.opacity=(o*0.85).toFixed(3);
      glowEl.style.background='radial-gradient(circle at '+((_sv.x*0.5+0.5)*100).toFixed(1)+'% '+((-_sv.y*0.5+0.5)*100).toFixed(1)+'%, rgba(255,226,170,.75) 0, rgba(255,190,110,.28) 9%, rgba(255,170,90,.10) 24%, transparent 48%)';
    }else if(glowOn){glowEl.style.opacity=0;glowOn=false;}
    if(fc>0.55&&!WX)glowOn=true;
  }
  // Schattenkarte nur neu rechnen, wenn noetig (Kamera ~1 m bewegt, Sonne/Modus geaendert, oder alle 6. Bild fuer bewegte Schattenwerfer; im Menue/Pause alle 30.).
  // Die Schattenkamera wird nur gemeinsam mit der Schattenkarte verschoben, sonst wuerden die Schatten zwischen den Updates wandern.
  const sc=running||st.done?1:3.2,act=running&&!st.done;
  const shSig=sc+'|'+SUN.x.toFixed(3)+'|'+SUN.y.toFixed(3)+'|'+SUN.z.toFixed(3)+'|'+sun.castShadow;
  shN++;
  const needSh=shSig!==shSigOld||Math.hypot(ctr.x-shX,ctr.z-shZ)>(act?1.0:3)||(shN%(act?6:30))===0;
  if(needSh){
    shSigOld=shSig;shX=ctr.x;shZ=ctr.z;
    sun.shadow.camera.left=-90*sc;sun.shadow.camera.right=90*sc;sun.shadow.camera.top=90*sc;sun.shadow.camera.bottom=-90*sc;sun.shadow.camera.far=520*sc;sun.shadow.camera.updateProjectionMatrix();
    sun.position.copy(ctr).addScaledVector(SUN,220*sc);sun.target.position.copy(ctr);sun.target.updateMatrixWorld();
  }
  if((tileN++%6)===0)updateTiles(camera.position);
  renderer.shadowMap.needsUpdate=needSh;
  PHX.tick(camera.position.x,camera.position.z);
  if(FXon&&composer){FXP.uniforms.exposure.value=renderer.toneMappingExposure;composer.render();}else renderer.render(scene,camera);
  if(running||st.done){hudAcc+=dt;if(hudAcc>=0.05){hudAcc=0;drawHud();}}   // Tacho & Co. 20-mal pro Sekunde reichen
}
let tileN=0,glowOn=true,shSigOld='',shX=1e9,shZ=1e9,hudAcc=1;
function updateTiles(cp){   // weit entfernte Kacheln nicht zeichnen, Schatten nur im Nahbereich (Schattenkarte deckt nur +-90 m ab)
  const orb=!(running||st.done),far=orb?Math.max(TREE_FAR[QE()],1100):TREE_FAR[QE()],far2=(far+130)*(far+130),pfO=(orb&&!IOSX&&QE()>=2)?1400*1400:0,sh2=(running||st.done?170:520)*(running||st.done?170:520);
  UFAR.value=UHN.value>0?far+24:0;   // Fichtenwald: Baeume loesen sich vor dem Kachelrand weich auf, statt als ganze Reihen zu ploppen
  for(let i=0;i<TILES.length;i++){const T=TILES[i],dx=T.x-cp.x,dz=T.z-cp.z,d2=dx*dx+dz*dz;T.m.visible=T.pf?(pfO?d2<pfO:d2<T.pf*T.pf):d2<far2;   // Menue-Kamerafahrt (Orbit, 1 km Abstand): Baeume sonst alle ausgeblendet
    if(T.sh)T.m.castShadow=d2<sh2;}
}
{   // Kleinobjekte aus OpenStreetMap: Zaeune, Mauern, Hecken, Leitplanken, Laternen, Baenke, Wegweiser, Masten, Stromleitungen
  if(OBJ_RAW&&!CUS){
    const O=OBJ_RAW,P=[],Cc=[],Nn=[];
    const ca=new THREE.Color(),lp=[];
    // Quader (Mitte, Groesse, Drehung um Y, Farbe) in einen gemeinsamen Puffer
    const box=(cx,cy,cz,sx,sy,sz,ry,hex,sh)=>{
      ca.setHex(hex);const c=Math.cos(ry),s=Math.sin(ry),r=ca.r*(sh||1),g=ca.g*(sh||1),b=ca.b*(sh||1);
      const F=[[[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],[[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],[[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],[[0,0,1],[[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]]],[[0,0,-1],[[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]]];
      F.forEach(f=>{const nx=f[0][0]*c+f[0][2]*s,nz=-f[0][0]*s+f[0][2]*c;
        [0,1,2,0,2,3].forEach(i=>{const v=f[1][i],lx=v[0]*sx,lz=v[2]*sz;P.push(cx+lx*c+lz*s,cy+v[1]*sy,cz-lx*s+lz*c);Nn.push(nx,f[0][1],nz);Cc.push(r,g,b);});});
    };
    const G=(x,z)=>gndM(x,z);
    const post=(x,z,h,w,hex)=>box(x,G(x,z)+h/2,z,w,h,w,0,hex);
    const beam=(x0,y0,z0,x1,y1,z1,w,hex)=>{   // beliebig geneigter Vierkantstab (Gittermast-Streben)
      let ax=x1-x0,ay=y1-y0,az=z1-z0;const L=Math.hypot(ax,ay,az)||1;ax/=L;ay/=L;az/=L;
      let ux=ay*0-az*1,uy=az*0-ax*0,uz=ax*1-ay*0;   // a x (0,1,0)
      let ul=Math.hypot(ux,uy,uz);if(ul<0.05){ux=1;uy=0;uz=0;ul=1;}ux/=ul;uy/=ul;uz/=ul;
      const vx=ay*uz-az*uy,vy=az*ux-ax*uz,vz=ax*uy-ay*ux,h=w/2;ca.setHex(hex);
      const C=[];for(let e=0;e<8;e++){const su=(e&1)?h:-h,sv=(e&2)?h:-h,t=(e&4)?1:0;C.push([(t?x1:x0)+ux*su+vx*sv,(t?y1:y0)+uy*su+vy*sv,(t?z1:z0)+uz*su+vz*sv]);}
      [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]].forEach(f=>{const A=C[f[0]],B=C[f[1]],D=C[f[2]];const e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[D[0]-A[0],D[1]-A[1],D[2]-A[2]];let nx=e1[1]*e2[2]-e1[2]*e2[1],ny=e1[2]*e2[0]-e1[0]*e2[2],nz=e1[0]*e2[1]-e1[1]*e2[0];const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
        [0,1,2,0,2,3].forEach(i=>{const q=C[f[i]];P.push(q[0],q[1],q[2]);Nn.push(nx,ny,nz);Cc.push(ca.r,ca.g,ca.b);});});
    };
    // Hochspannungsmasten: Richtung der Leitung bestimmen (Traversen quer dazu), Seile spaeter an den Traversen befestigen
    const PYH=40,PYL=O.nodes.filter(n=>n[0]==='pylon').map(n=>({x:n[1],z:n[2],a:null}));
    const pyAt=(x,z)=>{for(let i=0;i<PYL.length;i++)if(Math.hypot(PYL[i].x-x,PYL[i].z-z)<9)return PYL[i];return null;};
    O.lines.forEach(L=>{if(L[0]!=='line')return;const q=L[1];for(let i=0;i+3<q.length;i+=2){const a=pyAt(q[i],q[i+1]),b=pyAt(q[i+2],q[i+3]);if(a||b){const ang=Math.atan2(q[i+2]-q[i],q[i+3]-q[i+1]);if(a&&a.a===null)a.a=ang;if(b&&b.a===null)b.a=ang;}}});
    const RDV=O.lines.filter(L=>{const e=L[2]||{};return L[0]==='road'&&!e.u&&!e.br&&!/^(footway|cycleway|path|track|pedestrian|steps|service)$/.test(e.h||'');});
    const pushOff=(x,z)=>{   // Kleinmobiliar (Muelleimer, Baenke, Schilder ...) liegt in den OSM-Daten oft knapp an der Strassenlinie: aus der gerenderten Fahrbahn an den Rand schieben
      for(let it=0;it<2;it++){let bd=1e9,bx=0,bz=0,bw=6;
        RDV.forEach(L=>{const q=L[1],w=(L[2]&&L[2].w)||6;for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],dx=q[i+2]-ax,dz=q[i+3]-az,l2=dx*dx+dz*dz||1,t=clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1),px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz);if(d<w/2+0.6&&d<bd){bd=d;bx=px;bz=pz;bw=w;}}});
        if(bd>=1e8)break;const m=bw/2+0.9;let ux=x-bx,uz=z-bz,ul=Math.hypot(ux,uz);if(ul<0.05){ux=1;uz=0;ul=1;}x=bx+ux/ul*m;z=bz+uz/ul*m;}
      return [x,z];};
    PUSHOFF=pushOff;
    O.nodes.forEach(n=>{const k=n[0];let x=n[1],z=n[2];if(k==='bin'||k==='bench'||k==='sign'||k==='bollard'||k==='lamp'){const pp=pushOff(x,z);x=pp[0];z=pp[1];}const y=G(x,z),hh=n[3]||0,rot=rnd()*6.283;
      if(nearest(allHash,x,z)&&nD<(HW[nI]||2)+(k==='tree'||k==='pylon'||k==='mast'||k==='chimney'?0.9:1.6))return;   // nichts im Fahrbereich (Kleinmobiliar mit mehr Abstand)
      if(k==='lamp'){post(x,z,5.2,0.14,0x4a4d52);box(x+0.45,y+5.2,z,1.0,0.12,0.2,rot,0x4a4d52);box(x+0.9,y+5.1,z,0.5,0.12,0.3,rot,0xfff2c0,1.4);}
      else if(k==='bench'){box(x,y+0.45,z,1.7,0.07,0.5,rot,0x8a6a45);box(x-0.2*Math.sin(rot),y+0.8,z-0.2*Math.cos(rot),1.7,0.45,0.06,rot,0x8a6a45);post(x+0.7*Math.cos(rot),z-0.7*Math.sin(rot),0.45,0.1,0x3a3a3a);post(x-0.7*Math.cos(rot),z+0.7*Math.sin(rot),0.45,0.1,0x3a3a3a);}
      else if(k==='table'){box(x,y+0.76,z,2.0,0.06,0.8,rot,0x8a6a45);box(x,y+0.45,z+0.0,2.0,0.06,1.7,rot,0x8a6a45,0.9);post(x,z,0.7,0.12,0x5a4a35);}
      else if(k==='sign'){post(x,z,2.1,0.12,0x6a4a2e);box(x,y+1.9,z,0.9,0.5,0.06,rot,0xe8e2c8);}
      else if(k==='pole'){post(x,z,9.5,0.28,0x5b4636);box(x,y+9.2,z,2.2,0.12,0.12,rot,0x5b4636);}
      else if(k==='pylon'){const h=PYH,py=pyAt(x,z),ang=py&&py.a!==null?py.a:rot,cs=Math.cos(ang),sn=Math.sin(ang),col=0x8d949b;
        const at=(lx,lz,yy)=>[x+lx*cs+lz*sn,y+yy,z-lx*sn+lz*cs];   // lokal: lx quer zur Leitung, lz laengs
        const yW=h*0.58,yA1=h*0.62,yA2=h*0.78,yT=h*0.93,bw=3.4,ww=0.95;   // Fuss-, Taillen- und Kopfmasse
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(c=>{const f=at(c[0]*bw,c[1]*bw,0),w=at(c[0]*ww,c[1]*ww,yW),t=at(c[0]*ww*0.8,c[1]*ww*0.8,yT);beam(f[0],f[1],f[2],w[0],w[1],w[2],0.34,col);beam(w[0],w[1],w[2],t[0],t[1],t[2],0.3,col);});
        for(let k2=1;k2<=5;k2++){const t=k2/6,y0=yW*t,y1=yW*(t+1/6>1?1:t+1/6),wa=bw+(ww-bw)*t,wb=bw+(ww-bw)*Math.min(1,t+1/6);   // Querstreben + Diagonalen am Unterbau
          const sd=[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]];
          sd.forEach(e=>{const p0=at(e[0][0]*wa,e[0][1]*wa,y0),p1=at(e[1][0]*wa,e[1][1]*wa,y0);beam(p0[0],p0[1],p0[2],p1[0],p1[1],p1[2],0.13,col);
            const p2=at(e[1][0]*wb,e[1][1]*wb,y1);beam(p0[0],p0[1],p0[2],p2[0],p2[1],p2[2],0.1,col);});}
        const spl=(yy,half,ln)=>{const l=at(-half,0,yy),r=at(half,0,yy);beam(l[0],l[1],l[2],r[0],r[1],r[2],0.32,col);   // Traverse
          [-half,half].forEach(e=>{const tip=at(e,0,yy),up=at(e*0.5,0,yy+1.3),dn=at(e*0.97,0,yy-ln);beam(tip[0],tip[1],tip[2],up[0],up[1],up[2],0.12,col);beam(tip[0],tip[1],tip[2],dn[0],dn[1],dn[2],0.17,0xd7d2c6);});};   // Isolatorkette haengt herunter
        spl(yA1,6.6,1.9);spl(yA2,5.0,1.6);spl(yT,3.0,1.4);
        const tp=at(0,0,yT),pk=at(0,0,h);beam(tp[0],tp[1],tp[2],pk[0],pk[1],pk[2],0.3,col);}
      else if(k==='mast'){post(x,z,hh||24,0.5,0xb9bcc0);}
      else if(k==='chimney'){post(x,z,hh||30,2.6,0xb7a99a);}
      else if(k==='bollard'){post(x,z,0.9,0.18,0xd8d8d0);}
      else if(k==='gate'){post(x,z,1.2,0.14,0x6b6b6b);}
      else if(k==='shelter'){box(x,y+2.2,z,3.4,0.15,2.4,rot,0x6a4a2e);[[-1.5,-1],[1.5,-1],[-1.5,1],[1.5,1]].forEach(a=>post(x+a[0]*Math.cos(rot)+a[1]*Math.sin(rot),z-a[0]*Math.sin(rot)+a[1]*Math.cos(rot),2.2,0.14,0x6a4a2e));}
      else if(k==='bin'){post(x,z,0.9,0.4,0x3d5a45);}
    });
    const hedge=[],RP=[],RC=[],MP=[],MC=[],roadSegs=[],parkSegs=[];
    O.lines.forEach(L=>{const k=L[0],q=L[1];
      if(k==='road'){roadSegs.push(L);return;}
      if(k==='park'){parkSegs.push(L);return;}
      for(let i=0;i+3<q.length;i+=2){
        const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);if(len<0.3||len>400)continue;
        const ry=Math.atan2(dx,dz)-Math.PI/2;
        if(k==='line'){lp.push([ax,az,bx,bz,!!(pyAt(ax,az)&&pyAt(bx,bz))]);continue;}
        const stp=k==='hedge'?1.2:k==='wall'?2.5:3;
        const n=Math.max(1,Math.round(len/stp));
        for(let j=0;j<n;j++){
          const t0=j/n,t1=(j+1)/n,x0=ax+dx*t0,z0=az+dz*t0,x1=ax+dx*t1,z1=az+dz*t1,xm=(x0+x1)/2,zm=(z0+z1)/2,yg=Math.max(G(x0,z0),G(x1,z1)),sl=len/n+0.05;
          if(nearest(allHash,xm,zm)&&nD<(HW[nI]||2)+0.8)continue;
          if(k==='fence'){post(x0,z0,1.15,0.09,0x6b563c);box(xm,G(xm,zm)+0.95,zm,sl,0.07,0.03,ry,0x8a7350);box(xm,G(xm,zm)+0.6,zm,sl,0.07,0.03,ry,0x8a7350);}
          else if(k==='rail'){post(x0,z0,0.75,0.1,0x8b9097);box(xm,G(xm,zm)+0.62,zm,sl,0.28,0.05,ry,0xb9bcc0);}
          else if(k==='wall'){box(xm,yg-0.25+0.55,zm,sl,1.1,0.4,ry,0x8a8379,0.9+rnd()*0.2);}
          else if(k==='hedge'){hedge.push([xm,G(xm,zm),zm,sl,ry]);}
        }
      }
    });
    // Strassen (ohne die Strecke selbst): Asphaltband mit Mittellinie, Randlinien und Bordsteinen, auf das Gelaende gelegt
    roadSegs.forEach(L=>{   // Kreisverkehre: geschlossene, runde Strassenringe als Fahrbahnring mit Mittelinsel (Rasen) und Bordstein
      const q=L[1],ex=L[2]||{},n=q.length/2;if(n<8||ex.u||ex.br||Math.hypot(q[0]-q[q.length-2],q[1]-q[q.length-1])>1.5)return;
      let cx=0,cz=0;for(let i=0;i<q.length;i+=2){cx+=q[i];cz+=q[i+1];}cx/=n;cz/=n;
      const rr=[];for(let i=0;i<q.length;i+=2)rr.push(Math.hypot(q[i]-cx,q[i+1]-cz));const R=rr.reduce((a,b)=>a+b,0)/n;
      if(R<5||R>35||Math.max(...rr)>R*1.3||Math.min(...rr)<R*0.7)return;
      const w=Math.max(ex.w||6,6),ri=R-w/2,ro=R+w/2,M=28,lift=0.13;
      const ring=(r0,r1,y,col,P_,C_)=>{for(let m=0;m<M;m++){const a0=m/M*6.2832,a1=(m+1)/M*6.2832;
        const p=(r,a)=>[cx+Math.cos(a)*r,cz+Math.sin(a)*r],A=p(r0,a0),B=p(r1,a0),C=p(r0,a1),D=p(r1,a1);
        [[A],[B],[C],[B],[D],[C]].forEach(v=>{P_.push(v[0][0],G(v[0][0],v[0][1])+y,v[0][1]);C_.push(col[0]*(0.95+0.1*fbm(v[0][0]/3,v[0][1]/3)),col[1],col[2]);});}};
      ring(ri,ro,lift,[0.4,0.4,0.4],RP,RC);
      ring(0,ri-0.35,lift+0.12,[0.2,0.33,0.14],MP,MC);   // Mittelinsel mit Gras
      ring(ri-0.35,ri,lift+0.14,[0.6,0.6,0.58],MP,MC);   // Bordstein
      ring(ro,ro+0.3,lift+0.02,[0.55,0.55,0.53],MP,MC);  // aeusserer Randstein
      if(window.__counts)window.__counts.rb=(window.__counts.rb||0)+1;
    });
    const hrAt=i=>HW[i]*(SURF[i]===0?1:SURF[i]===1?1.5:1.7);
    const flat=(x0,z0,x1,z1,ww,col,y0,y1)=>{const ddx=x1-x0,ddz=z1-z0,ll=Math.hypot(ddx,ddz)||1,nn=[-ddz/ll*ww/2,ddx/ll*ww/2];
      [[x0+nn[0],y0,z0+nn[1]],[x0-nn[0],y0,z0-nn[1]],[x1+nn[0],y1,z1+nn[1]],[x0-nn[0],y0,z0-nn[1]],[x1-nn[0],y1,z1-nn[1]],[x1+nn[0],y1,z1+nn[1]]].forEach(v=>{MP.push(v[0],v[1],v[2]);MC.push(col[0],col[1],col[2]);});};
    roadSegs.forEach(L=>{
      const q=L[1],ex=L[2]||{},w=ex.w||5,hw=ex.h;
      if(ex.u||ex.br)return;
      const pts=[];for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(l/2));for(let t=(i?1:0);t<=n;t++)pts.push([ax+(bx-ax)*t/n,az+(bz-az)*t/n]);}
      const mid=(hw==='primary'||hw==='secondary'||hw==='tertiary'||hw==='trunk'||(hw==='unclassified'&&w>=5.4)),edge=(hw==='primary'||hw==='secondary'||hw==='trunk'),kerb=(hw==='residential'||hw==='living_street'||hw==='tertiary')&&w>=4;   // nur echte Strassen, keine Zufahrten
      const hrAt=i=>HW[i]*(SURF[i]===0?1:SURF[i]===1?1.5:1.7);
      const nearI=p=>{const f=nearest(allHash,p[0],p[1]);return f?{d:nD,i:nI}:null;};
      let dist=0;
      for(let i=0;i+1<pts.length;i++){
        const a=pts[i],b=pts[i+1],A=nearI(a),B=nearI(b);
        if(strIn&&/^(unclassified|service|track|path)$/.test(hw||'')){   // Nebenstrassen/Zufahrten nur dort zeichnen, wo es amtlich eine Strassenflaeche gibt, wo es amtlich auch eine Strassenflaeche gibt: keine schwebenden Fragmente im Gelaende
          const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,ex2=b[0]-a[0],ez2=b[1]-a[1],el=Math.hypot(ex2,ez2)||1,ox=-ez2/el*w*0.4,oz=ex2/el*w*0.4;
          if(!(strIn(mx,mz)||strIn(a[0],a[1])||strIn(b[0],b[1])||strIn(mx+ox,mz+oz)||strIn(mx-ox,mz-oz)))continue;}
        {   // parallel zur Strecke (dieselbe Strasse): auslassen; querende Strasse: bis an den Rand der Strecke durchziehen
          const sx=b[0]-a[0],sz=b[1]-a[1],sl=Math.hypot(sx,sz)||1,ni=A?A.i:(B?B.i:-1),par=ni>=0?Math.abs(sx*Math.sin(HS[ni])+sz*Math.cos(HS[ni]))/sl>0.8:false;
          if(par){if((A&&A.d<hrAt(A.i)+w/2+2.5)||(B&&B.d<hrAt(B.i)+w/2+2.5))continue;}
          else if((A&&A.d<hrAt(A.i)+0.15)||(B&&B.d<hrAt(B.i)+0.15))continue;}
        const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
        const ya=G(a[0],a[1]),yb=G(b[0],b[1]),lift=0.13;
        const cA=[a[0]+nx*w/2,a[1]+nz*w/2],dA=[a[0]-nx*w/2,a[1]-nz*w/2],cB=[b[0]+nx*w/2,b[1]+nz*w/2],dB=[b[0]-nx*w/2,b[1]-nz*w/2];
        const hA1=G(cA[0],cA[1])+lift,hA2=G(dA[0],dA[1])+lift,hB1=G(cB[0],cB[1])+lift,hB2=G(dB[0],dB[1])+lift;
        const sh=0.9+0.12*fbm(a[0]/4,a[1]/4),pth=(hw==='footway'||hw==='cycleway'||hw==='pedestrian'),cb=pth?0.5:0.46;   // Wege heller als Fahrbahnen
        {const lat=(P_,Q_,t)=>[P_[0]+(Q_[0]-P_[0])*t,P_[1]+(Q_[1]-P_[1])*t];
          const sa=[cA,lat(cA,dA,1/3),lat(cA,dA,2/3),dA],sb=[cB,lat(cB,dB,1/3),lat(cB,dB,2/3),dB],hh=(c)=>G(c[0],c[1])+lift;
          for(let m=0;m<3;m++){const a1=sa[m],a2=sa[m+1],b1=sb[m],b2=sb[m+1];
            [[a1],[a2],[b1],[a2],[b2],[b1]].forEach(v=>{RP.push(v[0][0],hh(v[0]),v[0][1]);RC.push(cb*sh,cb*sh,cb*sh*1.01);});}}
        const flat=(x0,z0,x1,z1,ww,col,y0,y1)=>{const ddx=x1-x0,ddz=z1-z0,ll=Math.hypot(ddx,ddz)||1,nn=[-ddz/ll*ww/2,ddx/ll*ww/2];
          [[x0+nn[0],y0,z0+nn[1]],[x0-nn[0],y0,z0-nn[1]],[x1+nn[0],y1,z1+nn[1]],[x0-nn[0],y0,z0-nn[1]],[x1-nn[0],y1,z1-nn[1]],[x1+nn[0],y1,z1+nn[1]]].forEach(v=>{MP.push(v[0],v[1],v[2]);MC.push(col[0],col[1],col[2]);});};
        if(mid&&((dist/6)|0)%2===0)flat(a[0],a[1],b[0],b[1],0.14,[0.85,0.85,0.8],ya+0.16,yb+0.16);
        if(edge){const o=w/2-0.35;flat(a[0]+nx*o,a[1]+nz*o,b[0]+nx*o,b[1]+nz*o,0.12,[0.8,0.8,0.76],G(a[0]+nx*o,a[1]+nz*o)+0.16,G(b[0]+nx*o,b[1]+nz*o)+0.16);flat(a[0]-nx*o,a[1]-nz*o,b[0]-nx*o,b[1]-nz*o,0.12,[0.8,0.8,0.76],G(a[0]-nx*o,a[1]-nz*o)+0.16,G(b[0]-nx*o,b[1]-nz*o)+0.16);}
        if(kerb&&i%1===0){/* flacher Bordstein: 3,5 cm hoch, 18 cm breit (vorher 20 x 25 cm = Klotzreihen) */const ang=Math.atan2(dx,dz)-Math.PI/2,ca=[a[0]+nx*(w/2+0.12),a[1]+nz*(w/2+0.12)],cb=[a[0]-nx*(w/2+0.12),a[1]-nz*(w/2+0.12)];
          box((ca[0]+b[0]+nx*(w/2+0.12))/2,Math.max(hA1,hB1)+0.005,(ca[1]+b[1]+nz*(w/2+0.12))/2,l+0.05,0.035,0.18,ang,0x86847f);
          box((cb[0]+b[0]-nx*(w/2+0.12))/2,Math.max(hA2,hB2)+0.005,(cb[1]+b[1]-nz*(w/2+0.12))/2,l+0.05,0.035,0.18,ang,0x86847f);}
        if(ex.sw&&!pth){   // Buergersteige (OSM sidewalk=*): hellgraue, leicht erhoehte Streifen mit Randstein
          [[1,nx,nz],[2,-nx,-nz]].forEach(([bit,sx,sz])=>{if(!(ex.sw&bit))return;const off=w/2+0.1+0.85,c0=[a[0]+sx*off,a[1]+sz*off],c1=[b[0]+sx*off,b[1]+sz*off];
            flat(c0[0],c0[1],c1[0],c1[1],1.7,[0.34,0.34,0.33],G(c0[0],c0[1])+0.2,G(c1[0],c1[1])+0.2);
            const ko=w/2+0.04;flat(a[0]+sx*ko,a[1]+sz*ko,b[0]+sx*ko,b[1]+sz*ko,0.16,[0.55,0.55,0.53],G(a[0]+sx*ko,a[1]+sz*ko)+0.21,G(b[0]+sx*ko,b[1]+sz*ko)+0.21);});}
        dist+=l;
      }
    });
    {   // Kreuzungen: Fahrbahnflaeche, wo mindestens drei Strassenenden/-knoten zusammentreffen (statt flacher Luecken zwischen den Baendern)
      const J=new Map();
      roadSegs.forEach((L,wi)=>{const e=L[2]||{};if(e.u||e.br||/^(footway|cycleway|path|track|pedestrian)$/.test(e.h||''))return;const q=L[1];
        for(let i=0;i<q.length;i+=2){const kx=Math.round(q[i]/0.8),kz=Math.round(q[i+1]/0.8),k=kx*100003+kz;let o=J.get(k);if(!o)J.set(k,o={x:q[i],z:q[i+1],ws:new Set(),w:0,end:0,n:q.length/2,rb:e.rb});
          o.ws.add(wi);o.w=Math.max(o.w,e.w||5);if(i===0||i===q.length-2)o.end++;}});
      J.forEach(o=>{if(o.ws.size<3&&!(o.ws.size===2&&o.end>=2&&false))return;
        if(strIn&&!strIn(o.x,o.z)&&o.w<=4.5)return;
        const f=nearest(allHash,o.x,o.z),nd=f?nD:99;if(f&&nd<hrAt(nI)*0.9)return;   // nicht auf der Strecke selbst
        const r=o.w/2*1.12+0.2,M2=22,y=G(o.x,o.z)+0.125;
        for(let m=0;m<M2;m++){const a0=m/M2*6.2832,a1=(m+1)/M2*6.2832;[[o.x,o.z,y],[o.x+Math.cos(a0)*r,o.z+Math.sin(a0)*r,G(o.x+Math.cos(a0)*r,o.z+Math.sin(a0)*r)+0.125],[o.x+Math.cos(a1)*r,o.z+Math.sin(a1)*r,G(o.x+Math.cos(a1)*r,o.z+Math.sin(a1)*r)+0.125]].forEach(v=>{RP.push(v[0],v[2],v[1]);RC.push(0.11,0.115,0.12);});}});
    }
    {   // Ampeln, Fussgaengeruebergaenge (Zebrastreifen) und Bushaltestellen: an der naechsten echten Strasse ausgerichtet
      const roadNear=(x,z,maxd)=>{let best=null,bd=maxd;
        roadSegs.forEach(L=>{const e=L[2]||{};if(e.u||e.br||/^(footway|cycleway|path|track|pedestrian|service)$/.test(e.h||''))return;const q=L[1];
          for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1),px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz);
            if(d<bd){bd=d;const l=Math.sqrt(l2);best={d:d,px:px,pz:pz,ux:dx/l,uz:dz/l,w:e.w||6,h:e.h};}}});
        return best;};
      O.nodes.forEach(n=>{const k=n[0];if(k!=='signal'&&k!=='xing'&&k!=='busstop')return;const r=roadNear(n[1],n[2],k==='xing'?4:14);if(!r)return;
        if(nearest(allHash,r.px,r.pz)&&nD<(HW[nI]||2)+0.9)return;   // nicht auf der Strecke selbst
        const nx=-r.uz,nz=r.ux,y=G(r.px,r.pz);
        if(k==='xing'){if(n[3]!==1&&!/^(primary|secondary|tertiary|trunk|unclassified)$/.test(r.h||''))return;
          const w=r.w,ang=Math.atan2(r.ux,r.uz)-Math.PI/2;
          for(let o=-w/2+0.5;o<=w/2-0.45;o+=1.0){const cx=r.px+nx*o,cz=r.pz+nz*o;flat(cx-r.ux*1.6,cz-r.uz*1.6,cx+r.ux*1.6,cz+r.uz*1.6,0.5,[0.9,0.9,0.86],G(cx-r.ux*1.6,cz-r.uz*1.6)+0.17,G(cx+r.ux*1.6,cz+r.uz*1.6)+0.17);}
          // Haltelinien vor dem Uebergang
          [-1,1].forEach(sg=>{const ox=r.px+r.ux*sg*3.2,oz=r.pz+r.uz*sg*3.2;flat(ox-nx*(w/2-0.2),oz-nz*(w/2-0.2),ox+nx*(w/2-0.2),oz+nz*(w/2-0.2),0.35,[0.88,0.88,0.84],G(ox,oz)+0.17,G(ox,oz)+0.17);});
          return;}
        let side=(((n[1]*7.3+n[2]*3.1)|0)%2)?1:-1;
        const onRt=(sg)=>{const qx=r.px+nx*sg*(r.w/2+0.9),qz=r.pz+nz*sg*(r.w/2+0.9);return !!(nearest(allHash,qx,qz)&&nD<(HW[nI]||2)+1.6);};   // Mast/Schild darf nicht auf der Fahrstrecke landen (Strecke laeuft oft neben der OSM-Strasse)
        if(onRt(side)){if(onRt(-side))return;side=-side;}
        let ox=r.px+nx*side*(r.w/2+0.9),oz=r.pz+nz*side*(r.w/2+0.9);{const pp=pushOff(ox,oz);if(Math.hypot(pp[0]-ox,pp[1]-oz)>2.5)return;ox=pp[0];oz=pp[1];}   // nicht auf einer kreuzenden Strasse stehen lassen
        const oy=G(ox,oz),face=Math.atan2(-nx*side,-nz*side);
        if(k==='signal'){   // Ampelmast mit dreifeldigem Signalgeber (rot/gelb/gruen), Blickrichtung zur Fahrbahn
          box(ox,oy+1.75,oz,0.14,3.5,0.14,0,0x3b3d40);box(ox-nx*side*0.3,oy+3.2,oz-nz*side*0.3,0.34,1.05,0.28,face,0x232527);
          [[2.95,0xd23a2e],[3.2,0xe0b030],[3.45,0x3aa84a]].forEach(c=>box(ox-nx*side*0.46,oy+c[0],oz-nz*side*0.46,0.2,0.2,0.04,face,c[1]));}
        else{box(ox,oy+1.4,oz,0.07,2.8,0.07,0,0x5a5d60);box(ox,oy+2.7,oz,0.55,0.55,0.05,face,0xf2c500);box(ox,oy+2.7,oz,0.12,0.3,0.06,face,0x1b5e2a);}   // Haltestellenschild (gelb, grosses H)
      });
    }
    parkSegs.forEach(L=>{   // Parkplaetze (OSM amenity=parking): Flaeche aus Asphalt/Schotter, Randstein und Stellplatzlinien
      const q=L[1],ex=L[2]||{},n=q.length/2;if(n<4)return;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,area=0;for(let i=0;i<n;i++){x0=Math.min(x0,q[i*2]);x1=Math.max(x1,q[i*2]);z0=Math.min(z0,q[i*2+1]);z1=Math.max(z1,q[i*2+1]);const j=(i+1)%n;area+=q[i*2]*q[j*2+1]-q[j*2]*q[i*2+1];}
      area=Math.abs(area)/2;if(area<140||x1-x0>250||z1-z0>250)return;   // kleine Flaechen (Einfahrten, Stellplatz am Haus) weglassen
      const inP=(x,z)=>{let c=false;for(let u=0,w=n-1;u<n;w=u++){if((q[u*2+1]>z)!==(q[w*2+1]>z)&&x<(q[w*2]-q[u*2])*(z-q[u*2+1])/(q[w*2+1]-q[u*2+1])+q[u*2])c=!c;}return c;};
      const col=ex.u?[0.3,0.27,0.22]:[0.34,0.34,0.35],cs=1.6,lift=0.1;   // Asphaltgrau statt Schwarz
      if(!DOP_RAW)for(let x=x0;x<x1;x+=cs)for(let z=z0;z<z1;z+=cs){if(!inP(x+cs/2,z+cs/2))continue;   // mit Luftbild: kein schwarzer Fuellflaeche, das Foto zeigt den echten Belag
        if(nearest(allHash,x+cs/2,z+cs/2)&&nD<HW[nI]+1.2)continue;   // nicht ueber die eigene Strecke legen: dort bleibt der Weg sichtbar, keine schwarzen Keile ueber dem Asphaltweg
        const sh=0.92+0.1*fbm(x/5,z/5),P4=[[x,z],[x+cs,z],[x,z+cs],[x+cs,z],[x+cs,z+cs],[x,z+cs]];
        P4.forEach(v=>{RP.push(v[0],G(v[0],v[1])+lift,v[1]);RC.push(col[0]*sh,col[1]*sh,col[2]*sh);});}
      // kein Randstein: die hellen Klötze an der Kante sahen auf Haengen wie Treppenstufen aus
      if(!ex.u&&area>150){   // Stellplatzlinien: ausgerichtet an der laengsten Kante, Reihen 5 m tief, 6 m Fahrgasse
        let bl=0,ang=0;for(let i=0;i<n;i++){const j=(i+1)%n,dx=q[j*2]-q[i*2],dz=q[j*2+1]-q[i*2+1],l=Math.hypot(dx,dz);if(l>bl){bl=l;ang=Math.atan2(dz,dx);}}
        const ux=Math.cos(ang),uz=Math.sin(ang),vx=-uz,vz=ux,cx=(x0+x1)/2,cz=(z0+z1)/2,R=Math.hypot(x1-x0,z1-z0)/2+2;
        for(let rv=-R;rv<R;rv+=16){   // eine Doppelreihe je 16 m: 5 m Stellplaetze | 6 m Fahrgasse | 5 m Stellplaetze
          for(const [v0,dir] of [[rv,1],[rv+16-0,-1]]){const vv0=v0;
            for(let uu=-R;uu<R;uu+=2.5){const ax=cx+ux*uu+vx*vv0,az=cz+uz*uu+vz*vv0,bx=ax+vx*5*dir,bz=az+vz*5*dir;
              if(!(inP(ax,az)&&inP(bx,bz)&&inP((ax+bx)/2,(az+bz)/2)))continue;
              flat(ax,az,bx,bz,0.1,[0.8,0.8,0.78],G(ax,az)+lift+0.05,G(bx,bz)+lift+0.05);}}}
      }
    });
    const mkRibbon=(arr,carr,off,tex)=>{if(!arr.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
      if(tex){const uv=new Float32Array(arr.length/3*2);for(let i=0;i<arr.length/3;i++){uv[i*2]=arr[i*3]*0.16;uv[i*2+1]=arr[i*3+2]*0.16;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));}g.setAttribute('color',new THREE.Float32BufferAttribute(carr,3));g.computeVertexNormals();g.computeBoundingSphere();
      const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,map:tex||null,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:off,polygonOffsetUnits:off}));m.receiveShadow=true;scene.add(m);};
    const texRoad=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#8a8a8c';g.fillRect(0,0,w,h);speckle(g,w,h,14000,['#6c6c6e','#a0a0a2','#b2b2b4','#5e5e60','#939395'],1,2.6);},true);
    mkRibbon(RP,RC,-2,texRoad);mkRibbon(MP,MC,-4);
    if(window.__counts)window.__counts.objV=P.length/3;
    if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));
      g.computeBoundingSphere();const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.castShadow=false;m.receiveShadow=true;scene.add(m);}
    if(hedge.length){   // Hecken: dichte Gruenquader mit Blatttextur
      const hg=new THREE.BoxGeometry(1,1,1),hm=new THREE.MeshLambertMaterial({map:(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#35592a';g.fillRect(0,0,64,64);for(let i=0;i<260;i++){g.fillStyle='hsl('+(85+Math.random()*35)+','+(35+Math.random()*25)+'%,'+(14+Math.random()*24)+'%)';g.beginPath();g.arc(Math.random()*64,Math.random()*64,1+Math.random()*3,0,6.3);g.fill();}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t;})(),color:0x9fb08a});
      const im=new THREE.InstancedMesh(hg,hm,hedge.length),D=new THREE.Object3D();
      hedge.forEach((h,i)=>{const hh=1.3+rnd()*0.7;D.position.set(h[0],h[1]+hh/2,h[2]);D.rotation.set(0,h[4],0);D.scale.set(h[3]+0.1,hh,0.9+rnd()*0.4);D.updateMatrix();im.setMatrixAt(i,D.matrix);});
      im.castShadow=false;im.frustumCulled=false;scene.add(im);}
    if(lp.length){   // Stromleitungen: durchhaengende Seile; Hochspannung an den Traversen der Masten, Niederspannung in 9 m Hoehe
      const pts=[];
      const cab=(ax,ay,az,bx,by,bz,sag)=>{let px=ax,py=ay,pz=az;for(let i=1;i<=6;i++){const t=i/6,x=ax+(bx-ax)*t,z=az+(bz-az)*t,y=ay+(by-ay)*t-Math.sin(t*Math.PI)*sag;pts.push(px,py,pz,x,y,z);px=x;py=y;pz=z;}};
      lp.forEach(l=>{
        if(!l[4]){const h0=9,sag=0.8;cab(l[0],G(l[0],l[1])+h0,l[1],l[2],G(l[2],l[3])+h0,l[3],sag);return;}
        const dx=l[2]-l[0],dz=l[3]-l[1],len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len,gA=G(l[0],l[1]),gB=G(l[2],l[3]),sag=Math.min(12,len*0.025+1.5);
        [[6.6,PYH*0.62-1.9],[-6.6,PYH*0.62-1.9],[5.0,PYH*0.78-1.6],[-5.0,PYH*0.78-1.6],[3.0,PYH*0.93-1.4],[-3.0,PYH*0.93-1.4]].forEach(o=>{cab(l[0]+nx*o[0],gA+o[1],l[1]+nz*o[0],l[2]+nx*o[0],gB+o[1],l[3]+nz*o[0],sag);});
        cab(l[0],gA+PYH,l[1],l[2],gB+PYH,l[3],sag*0.8);   // Erdseil an der Mastspitze
      });
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.computeBoundingSphere();
      scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x2a2c2e})));}
  }
}
const BIRDS=[];
if(BK){   // Voegel: kreisen und gleiten um die Strecke, schlagen zwischendurch mit den Fluegeln
  const bm=new THREE.MeshBasicMaterial({color:0x1c1c1e,side:THREE.DoubleSide});
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-0.12,1,0,-0.2,1,0,0.2,0,0,-0.12,1,0,0.2,0,0,0.16],3));wg.computeVertexNormals();
  const bg=new THREE.BoxGeometry(0.14,0.12,0.5);
  const nB=Math.min(46,Math.floor(N/18));
  for(let k=0;k<nB;k++){
    const i=Math.floor((k+rnd()*0.8)/nB*(N-4))+2,r=40+rnd()*110,alt=22+rnd()*45,sp=7+rnd()*5,dir=rnd()<0.5?1:-1;
    const grp=new THREE.Group(),L=new THREE.Mesh(wg,bm),R=new THREE.Mesh(wg,bm),body=new THREE.Mesh(bg,bm);
    R.scale.x=-1;[L,R,body].forEach(m=>{m.frustumCulled=false;grp.add(m);});
    const sz=1.5+rnd()*0.8;grp.scale.set(sz,sz,sz);scene.add(grp);
    BIRDS.push({g:grp,L:L,R:R,cx:PX[i]+(rnd()-0.5)*80,cz:PZ[i]+(rnd()-0.5)*80,r:r,alt:alt,w:dir*sp/r,ph:rnd()*6.283,fp:6+rnd()*3,t0:rnd()*40,y0:0});
    BIRDS[k].y0=gnd(BIRDS[k].cx,BIRDS[k].cz);
  }
}
// Lars' Van: parkt am Strassenrand und faehrt vorbei - nur auf Asphalt im Bereich von Haeusern (feste Strecken)
var VANS=[],vanWait=14;
// Fremdmodelle (Sketchfab, siehe #credits): GLB-Dateien, Front +z, auf echte Groesse skaliert; Hersteller-Laden erst wenn geladen
const CARS={
  pv5:{hl:2.2,url:null,sc:[3.1,3.9,4.1],hw:0.98},            // Kia PV5, teenlin3, CC BY
  ae86:{hl:2.1,url:null,sc:[0.01,0.01,0.01],hw:0.85},       // Toyota AE86 Trueno
  gmc:{hl:4.2,url:null,sc:[0.9,0.9,0.9],hw:1.45},            // GMC Motorhome
  c10:{hl:2.4,url:null,sc:[0.01,0.01,0.01],hw:1.05},         // Chevrolet C10 1963
  jeep:{hl:2.45,url:null,sc:[0.97,0.97,0.97],hw:1.1},        // Jeep Wrangler Rubicon 4xe
  ranger:{hl:2.7,url:null,sc:[0.96,0.96,0.96],rot:Math.PI,hw:1.07},   // Ford Ranger Offroad (Front war -z)
  volvo740:{hl:2.4,url:null,sc:[1.73,1.73,1.73],rot:Math.PI,hw:1.05},   // Volvo 740 (Front war -z)
  amazon:{hl:2.2,url:null,sc:[4.45,4.45,4.45],hw:0.99},    // Volvo Amazon Kombi (stilisiert)
  santana:{hl:1.95,url:null,sc:[1,1,1],rot:-Math.PI/2,hw:0.99},      // Santana S3 (Front war +x)
  ram:{hl:3.0,url:null,sc:[0.92,0.92,0.92],hw:1.15},        // Ram 2500 Power Wagon (Front +z)
};
const shadowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,6,32,32,32);gr.addColorStop(0,'rgba(0,0,0,0.75)');gr.addColorStop(0.7,'rgba(0,0,0,0.35)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
if(false)Object.keys(CARS).forEach(k=>{const C=CARS[k];C.tpl=null;C.wait=[];
  new GLTFLoader().load(C.url,gl=>{const m=gl.scene;m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=true;const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(q=>{q.roughness=Math.max(q.roughness||0,0.38);q.metalness=Math.min(q.metalness||0,0.45);q.envMapIntensity=0.9;q.userData.keepEnv=true;if(q.map)q.map.anisotropy=8;if(q.normalMap)q.normalMap.anisotropy=4;});}});
    const b=bbLegacy(m),c=b.getCenter(new THREE.Vector3());m.position.set(-c.x,-b.min.y,-c.z);   // mittig auf den Boden stellen
    const r=new THREE.Group();r.add(m);r.rotation.y=C.rot||0;const w=new THREE.Group();w.add(r);w.scale.set(...C.sc);C.tpl=w;C.wait.forEach(g=>g.add(w.clone(true)));C.wait.length=0;},undefined,()=>{});});
const makeCar=k=>{const C=CARS[k],g=new THREE.Group();g.userData.wheels=[];g.userData.hw=C.hw;g.userData.hl=C.hl;
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(C.hw*2.5,C.hl*2.3),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));sh.rotation.x=-Math.PI/2;sh.position.y=0.05;sh.renderOrder=1;g.add(sh);   // weicher Kontaktschatten
  if(C.tpl)g.add(C.tpl.clone(true));else C.wait.push(g);return g;};
let carDeck=[];   // ausgewogen: alle Modelle gemischt, jedes kommt erst wieder, wenn alle einmal dran waren
const pickCar=rnd=>{if(!carDeck.length){carDeck=Object.keys(CARS);for(let k=carDeck.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[carDeck[k],carDeck[j]]=[carDeck[j],carDeck[k]];}}return makeCar(carDeck.pop());};
var VANS=[],vanWait=14;
const nearHouse=(()=>{if(!BK||!OSM)return null;
  const H=new Map(),K=(x,z)=>Math.floor(x/30)*10000+Math.floor(z/30);
  OSM.buildings.forEach(b=>{const p=b.p;let cx=0,cz=0;for(let i=0;i<p.length;i+=2){cx+=p[i];cz+=p[i+1];}cx/=p.length/2;cz/=p.length/2;const k=K(cx,cz);(H.get(k)||H.set(k,[]).get(k)).push(cx,cz);});
  return (x,z,r,n)=>{let c=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=H.get(K(x+a*30,z+b*30));if(!l)continue;for(let i=0;i<l.length;i+=2)if(Math.hypot(l[i]-x,l[i+1]-z)<r)c++;}return c>=n;};})();
let GRND=null;const grc=new THREE.Raycaster();grc.ray.direction.set(0,-1,0);
// nur kleine Gelaendekacheln (<30000 Dreiecke): riesige Netze (Gebaeude, Grobgelaende) wuerden jeden Strahl sekundenlang ausbremsen
const groundY=(x,z)=>{   // Hoehe des tatsaechlich gezeichneten Bodens (Gelaende, Wege): Strahl von knapp ueber dem Boden nach unten
  const g0=gnd(x,z);
  if(!GRND)GRND=TERR;
  grc.far=6;grc.ray.origin.set(x,g0+2.5,z);const h=grc.intersectObjects(GRND,false);
  for(const k of h)if(Math.abs(k.point.y-g0)<2)return k.point.y;return g0;};
const vanPose=(v,x,z,h,fwd)=>{   // Auto aufs Gelaende setzen: Ebene durch 4 Radpunkte (Nick und Rollen), Hoehe so, dass kein Rad im Boden steckt
  const H=fwd>0?h:h+Math.PI,hl=(v.g.userData.hl||2.6)*0.75,hw=(v.g.userData.hw||1)*0.85,fx=Math.sin(H),fz=Math.cos(H),rx=Math.cos(H),rz=-Math.sin(H);   // Modell: Front +z, rechts +x
  const q=(a,b)=>groundY(x+fx*a+rx*b,z+fz*a+rz*b),fl=q(hl,-hw),fr=q(hl,hw),bl=q(-hl,-hw),br=q(-hl,hw),mean=(fl+fr+bl+br)/4;
  const pitch=((fl+fr)-(bl+br))/2/(2*hl),roll=((fr+br)-(fl+bl))/2/(2*hw);
  const dev=Math.max(fl-(mean+pitch*hl-roll*hw),fr-(mean+pitch*hl+roll*hw),bl-(mean-pitch*hl-roll*hw),br-(mean-pitch*hl+roll*hw),0);
  v.g.position.set(x,mean+dev*0.5-0.02,z);v.g.rotation.order='YXZ';v.g.rotation.y=H;v.g.rotation.x=-Math.atan(pitch);v.g.rotation.z=Math.atan(roll);
};
const vanFast=(v,x,z,h,fwd,dt)=>{   // fahrende Autos: guenstige Pose aus gnd() plus alle 0,3 s gemessener Versatz zum gezeichneten Boden
  const H=fwd>0?h:h+Math.PI,hl=(v.g.userData.hl||2.2)*0.75,fx=Math.sin(H),fz=Math.cos(H);
  v.pt=(v.pt||0)-dt;if(v.pt<=0||v.off===undefined){v.pt=0.3;v.off=groundY(x,z)-gnd(x,z);}
  const a=gnd(x+fx*hl,z+fz*hl),b=gnd(x-fx*hl,z-fz*hl),pitch=(a-b)/(2*hl);
  v.g.position.set(x,(a+b)/2+v.off-0.02,z);v.g.rotation.order='YXZ';v.g.rotation.y=H;v.g.rotation.x=-Math.atan(pitch);v.g.rotation.z=0;
};
const vanPos=(s,lat,o)=>{sample(s,o);return [o.x-Math.cos(o.h)*lat,o.z+Math.sin(o.h)*lat];};
const carInHouse=(()=>{   // Grundrisse (OSM und LOD2): kein Auto in oder unter einem Haus
  const polys=[];if(OSM)OSM.buildings.forEach(b=>polys.push(b.p));
  if(LOD2)LOD2.b.forEach(poly=>poly.forEach(f=>{if(f[0]==='g'){const q=f[1],a=[];for(let i=0;i<q.length/3;i++)a.push(q[i*3],q[i*3+2]);polys.push(a);}}));
  const G=new Map(),K=(x,z)=>Math.floor(x/25)*10000+Math.floor(z/25);
  polys.forEach(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+1]);z1=Math.max(z1,p[i+1]);}
    const o={p:p,x0:x0-1.5,x1:x1+1.5,z0:z0-1.5,z1:z1+1.5};for(let cx=Math.floor(o.x0/25);cx<=Math.floor(o.x1/25);cx++)for(let cz=Math.floor(o.z0/25);cz<=Math.floor(o.z1/25);cz++){const k=cx*10000+cz;(G.get(k)||G.set(k,[]).get(k)).push(o);}});
  return (x,z,m)=>{const l=G.get(K(x,z));if(!l)return false;
    for(const o of l){if(x<o.x0||x>o.x1||z<o.z0||z>o.z1)continue;const P=o.p;let c=false;
      for(let u=0,w=P.length-2;u<P.length;w=u,u+=2){if((P[u+1]>z)!==(P[w+1]>z)&&x<(P[w]-P[u])*(z-P[u+1])/(P[w+1]-P[u+1])+P[u])c=!c;}
      if(c)return true;
      for(let i=0;i<P.length;i+=2){const ax=P[i],az=P[i+1],bx=P[(i+2)%P.length],bz=P[(i+3)%P.length],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),ex=ax+dx*t-x,ez=az+dz*t-z;if(ex*ex+ez*ez<m*m)return true;}}
    return false;};})();
const carRoad=(()=>{   // nur echte Autostrassen aus OSM (keine Wirtschaftswege, Zufahrten, Radwege, Unbefestigtes): Asphalt allein heisst nicht Autostrasse
  if(!OBJ_RAW)return ()=>false;
  const OK=/^(trunk|primary|secondary|tertiary|unclassified|residential|living_street)$/,G=new Map(),K=(x,z)=>Math.floor(x/20)*10000+Math.floor(z/20);
  OBJ_RAW.lines.forEach(L=>{if(L[0]!=='road')return;const e=L[2]||{};if(e.u||e.br||!OK.test(e.h||''))return;const q=L[1],r=(e.w||5)/2+3;
    for(let i=0;i+3<q.length;i+=2){const a=[q[i],q[i+1],q[i+2],q[i+3],r],l=Math.hypot(a[2]-a[0],a[3]-a[1]),n=Math.max(1,Math.ceil(l/10));
      for(let t=0;t<=n;t++){const k=K(a[0]+(a[2]-a[0])*t/n,a[1]+(a[3]-a[1])*t/n);(G.get(k)||G.set(k,new Set()).get(k)).add(a);}}});
  return (x,z)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c=G.get(K(x+a*20,z+b*20));if(!c)continue;
    for(const g of c){const dx=g[2]-g[0],dz=g[3]-g[1],l2=dx*dx+dz*dz||1,t=clamp(((x-g[0])*dx+(z-g[1])*dz)/l2,0,1);if(Math.hypot(x-g[0]-dx*t,z-g[1]-dz*t)<g[4])return true;}}return false;};})();
if(false&&nearHouse){
  const o={x:0,y:0,z:0,h:0};let rs=Math.random;let seed=7;rs=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const cand=[];for(let s=30;s<TOTAL-30;s+=5){const i=Math.floor(s/SEG);if(SURF[i]!==0)continue;sample(s,o);if(nearHouse(o.x,o.z,55,1)&&carRoad(o.x,o.z))cand.push(s);}
  const spacing=42;let lastS=-1e9,clu=0,cluN=0,prevC=-1e9;   // gleichmaessig verteilt: mindestens 85 m Abstand, je Siedlungsabschnitt hoechstens 4 Autos
  for(const s of cand){
    if(s-prevC>150){clu++;cluN=0;}prevC=s;
    if(s-lastS<spacing||cluN>=9)continue;
    const i=Math.floor(s/SEG);sample(s,o);
    const side=rs()<0.5?1:-1,g=pickCar(rs),fwd=side>0?1:-1;let ok=false,x=0,z=0;
    for(let ex=0;ex<=2.4&&!ok;ex+=0.4){   // seitlich nach aussen schieben, bis das ganze Auto (Ecken, Seitenmitte) Abstand zur Strecke hat
      const lat=side*(HW[i]+0.6+(g.userData.hw||1)+ex);[x,z]=vanPos(s,lat,o);
      const H=fwd>0?o.h:o.h+Math.PI,hl=g.userData.hl||2.2,hw=g.userData.hw||1;ok=true;
      for(const [a,b] of [[hl,-hw],[hl,hw],[-hl,-hw],[-hl,hw],[0,-hw],[0,hw],[hl,0],[-hl,0]]){
        const px=x+Math.sin(H)*a+Math.cos(H)*b,pz=z+Math.cos(H)*a-Math.sin(H)*b;
        for(let j=0;j<=N&&ok;j++){const hr=HW[Math.min(N-1,j)]*(SURF[Math.min(N-1,j)]===0?1:SURF[Math.min(N-1,j)]===1?1.5:1.7);if(Math.hypot(PX[j]-px,PZ[j]-pz)<hr+0.6)ok=false;}
        if(ok&&carInHouse(px,pz,1.2))ok=false;
        if(!ok)break;}
      if(ok){   // nur auf ebenem Boden parken: Hoehenunterschied unter den Raedern klein
        const hl2=hl*0.75,hw2=hw*0.85,hs=[[hl2,-hw2],[hl2,hw2],[-hl2,-hw2],[-hl2,hw2]].map(([a,b])=>groundY(x+Math.sin(H)*a+Math.cos(H)*b,z+Math.cos(H)*a-Math.sin(H)*b));
        if(Math.max(...hs)-Math.min(...hs)>0.32)ok=false;}
    }
    if(!ok){scene.remove(g);continue;}
    const v={g:g,parked:true,s:s};vanPose(v,x,z,o.h,fwd);scene.add(v.g);VANS.push(v);lastS=s;cluN++;
  }
  if(window.__counts)window.__counts.vans=VANS.length;
  for(let k=0;k<5;k++){const g=pickCar(rs),v={g:g,parked:false,active:false,s:0,dir:-1,v:0,cruise:0,lat:0};g.visible=false;scene.add(g);VANS.push(v);}
}

// ================= Bergkamen: Asphaltdetails, Altglascontainer, parkende Autos an Wohnstrassen =================
if(MW&&OBJ_RAW){
  let sd=777001;const rs=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
  const HCg=new Map(),HK=(x,z)=>Math.floor(x/40)*10000+Math.floor(z/40),hc=window.__hc||[];
  for(let i=0;i<hc.length;i+=2){const k=HK(hc[i],hc[i+1]);(HCg.get(k)||HCg.set(k,[]).get(k)).push(hc[i],hc[i+1]);}
  NT.houseNear=null;const houseNear=(x,z,r)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=HCg.get(HK(x+a*40,z+b*40));if(!l)continue;for(let i=0;i<l.length;i+=2)if(Math.hypot(l[i]-x,l[i+1]-z)<r)return true;}return false;};
  NT.houseNear=houseNear;
  const DP=[],DC=[];
  const tri=(a,b,c,col,y)=>{[a,b,c].forEach(v=>{DP.push(v[0],gnd(v[0],v[1])+y,v[1]);DC.push(col[0],col[1],col[2]);});};
  const rect=(cx,cz,ux,uz,hl,hw,col,y)=>{const vx=-uz,vz=ux,A=[cx+ux*hl+vx*hw,cz+uz*hl+vz*hw],B=[cx+ux*hl-vx*hw,cz+uz*hl-vz*hw],C=[cx-ux*hl+vx*hw,cz-uz*hl+vz*hw],D=[cx-ux*hl-vx*hw,cz-uz*hl-vz*hw];tri(A,B,C,col,y);tri(B,D,C,col,y);};
  const disc=(cx,cz,r,col,y)=>{const M=10;for(let m=0;m<M;m++){const a0=m/M*6.2832,a1=(m+1)/M*6.2832;tri([cx,cz],[cx+Math.cos(a0)*r,cz+Math.sin(a0)*r],[cx+Math.cos(a1)*r,cz+Math.sin(a1)*r],col,y);}};
  const manhole=(x,z,y)=>{disc(x,z,0.42,[0.2,0.2,0.2],y);disc(x,z,0.34,[0.045,0.045,0.05],y+0.004);rect(x,z,1,0,0.2,0.05,[0.16,0.16,0.17],y+0.008);rect(x,z,0,1,0.2,0.05,[0.16,0.16,0.17],y+0.008);};
  const gully=(x,z,ux,uz,y)=>{rect(x,z,ux,uz,0.3,0.2,[0.17,0.17,0.17],y);rect(x,z,ux,uz,0.25,0.15,[0.03,0.03,0.035],y+0.004);};
  const patch=(x,z,ux,uz,L,W,y)=>{const dk=rs()<0.6;rect(x,z,ux,uz,L/2+0.06,W/2+0.06,[0.035,0.035,0.04],y);rect(x,z,ux,uz,L/2,W/2,dk?[0.07,0.07,0.075]:[0.15,0.15,0.15],y+0.004);};
  // 1) Strecke selbst: Kanaldeckel, Flicken, Gullys an bebauten Asphaltabschnitten
  for(let i=6;i<N-6;){const x=PX[i],z=PZ[i];i+=Math.max(6,Math.round((30+rs()*34)/SEG));
    if(SURF[i-3]!==0||!houseNear(x,z,70))continue;
    const h=HS[i],fx=Math.sin(h),fz=Math.cos(h),rx=Math.cos(h),rz=-Math.sin(h),hw=HW[i],kind=rs();
    if(kind<0.4)manhole(x+rx*(rs()-0.5)*hw*1.1,z+rz*(rs()-0.5)*hw*1.1,0.04);
    else if(kind<0.8){const o=(rs()-0.5)*hw*1.2;patch(x+rx*o,z+rz*o,fx,fz,1.6+rs()*2.4,0.8+rs()*0.9,0.04);}
    else{const sg=rs()<0.5?-1:1;gully(x+rx*sg*(hw-0.3),z+rz*sg*(hw-0.3),fx,fz,0.04);}}
  // 2) OSM-Wohnstrassen: Kanaldeckel, Gullys, Flicken, Haltelinien; abgesenkte Bordsteine an Fussgaengeruebergaengen; Altglascontainer
  const ROAD=[],VK=new Map(),EK=(x,z)=>Math.round(x/1.2)*100003+Math.round(z/1.2);
  OBJ_RAW.lines.forEach(L=>{if(L[0]!=='road')return;const e=L[2]||{};if(e.u||e.br||!/^(residential|living_street|tertiary|unclassified)$/.test(e.h||''))return;ROAD.push(L);const q=L[1];
    for(let i=0;i<q.length;i+=2){const k=EK(q[i],q[i+1]);let o=VK.get(k);if(!o)VK.set(k,o={e:0,n:0});if(i===0||i===q.length-2)o.e++;else o.n++;}});
  const isJn=(x,z)=>{const o=VK.get(EK(x,z));return !!o&&(o.e+o.n>=3||(o.e>=1&&o.n>=1));};
  const offRoute=(x,z,w)=>{const f=nearest(allHash,x,z);return !(f&&nD<(HW[nI]||2)+w/2+2.5);};
  ROAD.forEach(L=>{const q=L[1],e=L[2]||{},w=e.w||5.5;if(w<4)return;
    let run=0,nM=15+rs()*20,nP=30+rs()*40,nG=20+rs()*20;
    for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],l=Math.hypot(bx-ax,bz-az);if(l<0.5)continue;const ux=(bx-ax)/l,uz=(bz-az)/l,vx=-uz,vz=ux;
      for(;;){const m=Math.min(nM,nP,nG);if(m>=run+l)break;const t=m-run,x=ax+ux*t,z=az+uz*t,ok=offRoute(x,z,w)&&houseNear(x,z,60);
        if(m===nM){if(ok)manhole(x+vx*(rs()-0.5)*w*0.4,z+vz*(rs()-0.5)*w*0.4,0.17);nM+=22+rs()*26;}
        else if(m===nP){if(ok){const o=(rs()-0.5)*w*0.5;patch(x+vx*o,z+vz*o,ux,uz,1.6+rs()*2.6,0.9+rs()*1.0,0.17);}nP+=38+rs()*50;}
        else{if(ok)[-1,1].forEach(sg=>{if(rs()<0.8)gully(x+vx*sg*(w/2-0.28),z+vz*sg*(w/2-0.28),ux,uz,0.17);});nG+=24+rs()*14;}}
      run+=l;}
    // Haltelinien (rechte Fahrbahnhaelfte, kurz vor dem Ende) und Eck-Bordabsenkungen an Einmuendungen
    [[q.length-4,q.length-2],[2,0]].forEach(([ia,ib])=>{const ex=q[ib],ez=q[ib+1];if(!isJn(ex,ez))return;
      const ax=q[ia],az=q[ia+1],l=Math.hypot(ex-ax,ez-az);if(l<9)return;const d=[(ex-ax)/l,(ez-az)/l];
      const px=ex-d[0]*3.4,pz=ez-d[1]*3.4;if(!offRoute(px,pz,w)||!houseNear(px,pz,70))return;
      const rx=d[1],rz=-d[0];rect(px+rx*w/4,pz+rz*w/4,rx,rz,w/4-0.2,0.15,[0.86,0.86,0.82],0.17);
      [-1,1].forEach(sg=>{const kx=ex-d[0]*5+rx*sg*(w/2+0.55),kz=ez-d[1]*5+rz*sg*(w/2+0.55);rect(kx,kz,d[0],d[1],0.5,0.45,[0.7,0.68,0.56],0.21);});});
  });
  // Altglascontainer: drei Iglus (weiss, gruen, braun) an wenigen Haltepunkten
  const GL=[];{let gacc=0;ROAD.forEach(L=>{const q=L[1],e=L[2]||{},w=e.w||5.5;if(w<5)return;for(let i=0;i+3<q.length;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],l=Math.hypot(bx-ax,bz-az);if(l<6)continue;gacc+=l;if(gacc<230)continue;
    const ux=(bx-ax)/l,uz=(bz-az)/l,mx=(ax+bx)/2,mz=(az+bz)/2,sg=rs()<0.5?-1:1,cx=mx-uz*sg*(w/2+2.2),cz=mz+ux*sg*(w/2+2.2);
    if(!offRoute(mx,mz,w)||!houseNear(mx,mz,50)||carInHouse(cx,cz,1.5)||inBuilding(cx,cz))continue;gacc=0;
    [[0xe8e8e2,-1.4],[0x3f8a4a,0],[0x8a5a2e,1.4]].forEach(([c,o])=>GL.push({x:cx+ux*o,z:cz+uz*o,c:c,ry:Math.atan2(ux,uz)}));}});}
  if(GL.length){const g=new THREE.CylinderGeometry(0.62,0.62,1.5,10,1),m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.7}),GL.length),D=new THREE.Object3D(),cc=new THREE.Color();
    GL.forEach((a,k)=>{D.position.set(a.x,gnd(a.x,a.z)+0.75,a.z);D.rotation.set(0,a.ry,0);D.updateMatrix();m.setMatrixAt(k,D.matrix);cc.setHex(a.c);m.setColorAt(k,cc);});m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);}
  if(DP.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(DP,3));g.setAttribute('color',new THREE.Float32BufferAttribute(DC,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:THREE.DoubleSide}));m.receiveShadow=true;m.frustumCulled=false;scene.add(m);}
  // 3) parkende Autos an Wohnstrassen (auch ohne OSM-Parkinfo): einfache Instanz-Modelle am Fahrbahnrand, nur bei Haeusern, nie auf der Strecke
  {let n=0;const MAXC=60,CP=[],COL=[0x8c9094,0x1d1f22,0xd8d8d2,0x6e1d1d,0x24406b,0x3a4a3e,0x5b5f64,0x6b4a2e,0xa9acb0,0x2a2a2e,0x9a2a22,0x14304f];
    ROAD.forEach(L=>{const q=L[1],e=L[2]||{},w=e.w||5.5;if(w<5||!/^(residential|living_street|unclassified)$/.test(e.h||''))return;let tl=0;for(let i=0;i+3<q.length;i+=2)tl+=Math.hypot(q[i+2]-q[i],q[i+3]-q[i+1]);
      let run=0,nx=8+rs()*10;
      for(let i=0;i+3<q.length&&n<MAXC;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],l=Math.hypot(bx-ax,bz-az);if(l<1)continue;const ux=(bx-ax)/l,uz=(bz-az)/l;
        while(nx<run+l&&n<MAXC){const t=nx-run,at=nx;nx+=11+rs()*12;
          if(at<8||tl-at<8||rs()<0.45)continue;
          const x0=ax+ux*t,z0=az+uz*t;if(!houseNear(x0,z0,34))continue;
          const typ=rs(),sc=0.94+rs()*0.14,hl=(typ<0.2?2.35:2.05)*sc,hw=0.9*sc,sg=rs()<0.5?-1:1,lat=w/2-hw*0.9+0.15,x=x0-uz*sg*lat,z=z0+ux*sg*lat;
          const H=Math.atan2(ux,uz)+(sg>0?0:Math.PI);let ok=offRoute(x,z,w)&&offRoute(x+ux*hl,z+uz*hl,w)&&offRoute(x-ux*hl,z-uz*hl,w);
          if(ok)for(const [a,b] of [[hl,-hw],[hl,hw],[-hl,-hw],[-hl,hw],[0,-hw],[0,hw]]){const px=x+ux*a-uz*b,pz=z+uz*a+ux*b;if(carInHouse(px,pz,1.0)||inBuilding(px,pz)){ok=false;break;}}
          if(!ok)continue;
          const fx=Math.sin(H),fz=Math.cos(H),rx=Math.cos(H),rz=-Math.sin(H),a=hl*0.75,b=hw*0.85,gf=(da,db)=>gnd(x+fx*da+rx*db,z+fz*da+rz*db),
            fl=gf(a,-b),fr=gf(a,b),bl=gf(-a,-b),br=gf(-a,b),mean=(fl+fr+bl+br)/4;
          if(Math.max(fl,fr,bl,br)-Math.min(fl,fr,bl,br)>0.4)continue;
          CP.push({x:x,z:z,y:mean,H:H,pitch:-Math.atan(((fl+fr)-(bl+br))/2/(2*a)),roll:Math.atan(((fr+br)-(fl+bl))/2/(2*b)),hl:hl,hw:hw,typ:typ,c:COL[(rs()*COL.length)|0]});n++;}
        run+=l;}});
    if(CP.length){   // Fantasieautos mit Seitenprofil: abgerundete Karosserie (Extrusion), getoentes Fensterband, Raeder mit Felgen, Front-/Rueckleuchten
      const TY=[
        {hl:2.25,wz:1.38,zf:2.14,zr:-2.25,yh:0.66,yt:0.86,body:[[-2.2,0.22],[-2.26,0.7],[-2.2,1.3],[-2.05,1.48],[0.1,1.52],[0.85,1.04],[1.2,0.96],[2.05,0.82],[2.15,0.62],[2.1,0.22]],
         glass:[[[-2.05,1.06],[-2.02,1.4],[-1.9,1.44],[-0.42,1.44],[-0.42,1.06]],[[-0.24,1.06],[-0.24,1.44],[0.1,1.44],[0.8,1.08]]]},
        {hl:2.05,wz:1.25,zf:2.04,zr:-2.05,yh:0.66,yt:0.78,body:[[-2.0,0.22],[-2.06,0.7],[-1.95,0.98],[-1.45,1.42],[-1.2,1.5],[0.2,1.5],[0.95,1.0],[1.15,0.95],[1.95,0.8],[2.05,0.62],[2.0,0.22]],
         glass:[[[-1.8,1.04],[-1.4,1.38],[-1.15,1.43],[-0.42,1.43],[-0.42,1.04]],[[-0.24,1.04],[-0.24,1.43],[0.12,1.43],[0.82,1.06]]]},
        {hl:2.25,wz:1.4,zf:2.19,zr:-2.25,yh:0.64,yt:0.8,body:[[-2.2,0.22],[-2.26,0.65],[-2.18,1.0],[-1.7,1.03],[-1.2,1.48],[-0.9,1.52],[0.1,1.52],[0.85,1.03],[1.2,0.97],[2.1,0.8],[2.2,0.62],[2.15,0.22]],
         glass:[[[-1.62,1.07],[-1.2,1.42],[-0.95,1.46],[-0.42,1.46],[-0.42,1.07]],[[-0.24,1.07],[-0.24,1.46],[0.08,1.46],[0.8,1.07]]]}];
      const W=1.76,chaikin=(pts,it)=>{for(let k=0;k<it;k++){const o=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];o.push([a[0]*0.75+b[0]*0.25,a[1]*0.75+b[1]*0.25],[a[0]*0.25+b[0]*0.75,a[1]*0.25+b[1]*0.75]);}pts=o;}return pts;},mkShape=(pts,it)=>{pts=chaikin(pts,it);const sh=new THREE.Shape();pts.forEach((q,i)=>i?sh.lineTo(q[0],q[1]):sh.moveTo(q[0],q[1]));sh.closePath();return sh;};
      const orient=g=>{g.rotateY(-Math.PI/2);return g;};
      TY.forEach(T=>{
        const bt=0.07;let g=new THREE.ExtrudeGeometry(mkShape(T.body,2),{depth:W-2*bt,bevelEnabled:true,bevelThickness:bt,bevelSize:0.07,bevelSegments:2,curveSegments:1});g.translate(0,0,-(W-2*bt)/2);T.bg=orient(g);
        const gs=[];T.glass.forEach(pl=>{const q=new THREE.ExtrudeGeometry(mkShape(pl,1),{depth:W+0.03,bevelEnabled:false});q.translate(0,0,-(W+0.03)/2);gs.push(orient(q));});T.gg=gs;});
      const wrap=(geo,tint,cnt,rough,met)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:rough,metalness:met}),cnt);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m;};
      const NT=[0,0,0],tOf=a=>a.typ<0.35?0:a.typ<0.7?1:2;CP.forEach(a=>{a.t=tOf(a);a.k=NT[a.t]++;});
      const bx=new THREE.BoxGeometry(1,1,1),cy=new THREE.CylinderGeometry(1,1,1,12),NB=CP.length;
      const MT=TY.map((T,t)=>({b:wrap(T.bg,0,Math.max(1,NT[t]),0.3,0.2),g:T.gg.map(q=>wrap(q,0,Math.max(1,NT[t]),0.15,0.2))}));
      const Mtire=wrap(cy,0,NB*4,0.9,0),Mrim=wrap(cy,0,NB*4,0.35,0.7),Mhl=wrap(bx,0,NB*2,0.3,0),Mtl=wrap(bx,0,NB*2,0.4,0),Mund=wrap(bx,0,NB,0.9,0),March=wrap(cy,0,NB*4,0.95,0),Mtrim=wrap(bx,0,NB*16,0.6,0.1);
      const P=new THREE.Object3D(),L_=new THREE.Object3D(),cc=new THREE.Color(),M4=new THREE.Matrix4(),I=new THREE.Matrix4();
      const put=(M,idx,col,px,py,pz,sx,sy,sz,rz_)=>{L_.position.set(px,py,pz);L_.rotation.set(0,0,rz_||0);L_.scale.set(sx,sy,sz);L_.updateMatrix();M4.multiplyMatrices(P.matrix,L_.matrix);M.setMatrixAt(idx,M4);cc.setHex(col);M.setColorAt(idx,cc);};
      CP.forEach((a,ci)=>{const T=TY[a.t],m=MT[a.t],k=a.k,sc=a.sc||1;P.position.set(a.x,a.y,a.z);P.rotation.order='YXZ';P.rotation.set(a.pitch,a.H,a.roll);P.scale.set(1,1,1);P.updateMatrix();
        put(m.b,k,a.c,0,0,0,1,1,1);m.g.forEach(q=>put(q,k,0x1c252d,0,0,0,1,1,1));
        put(Mund,ci,0x101010,0,0.2,0,1.5,0.1,T.hl*1.8);
        [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([sx,sz],wi)=>{const id=ci*4+wi;put(Mtire,id,0x141414,sx*0.84,0.33,sz*T.wz,0.33,0.2,0.33,Math.PI/2);put(Mrim,id,0xaab0b6,sx*0.94,0.33,sz*T.wz,0.2,0.2,0.2,Math.PI/2);});
        [-1,1].forEach((sx,wi)=>{put(Mhl,ci*2+wi,0xf4f1e2,sx*0.62,T.yh,T.zf-0.01,0.42,0.12,0.07);put(Mtl,ci*2+wi,0xb41a1a,sx*0.66,T.yt,T.zr+0.01,0.4,0.13,0.07);});});
      CP.forEach((a,ci)=>{const T=TY[a.t];P.position.set(a.x,a.y,a.z);P.rotation.order='YXZ';P.rotation.set(a.pitch,a.H,a.roll);P.scale.set(1,1,1);P.updateMatrix();
        [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([sx,sz],wi)=>put(March,ci*4+wi,0x0b0b0c,sx*0.885,0.34,sz*T.wz,0.43,0.025,0.43,Math.PI/2));
        let ti=ci*16;const tr=(col,px,py,pz,sx,sy,sz)=>put(Mtrim,ti++,col,px,py,pz,sx,sy,sz);
        [-1,1].forEach(sx=>{tr(0x0e0e0f,sx*0.885,0.88,-0.33,0.012,0.5,0.015);tr(0x0e0e0f,sx*0.885,0.88,0.55,0.012,0.5,0.015);   // Tuerfugen
          tr(0x15181b,sx*0.97,1.12,T.zf-1.2,0.12,0.09,0.2);   // Aussenspiegel
          tr(0x1a1a1c,sx*0.86,0.27,0,0.05,0.12,T.hl*1.25);});   // Seitenschweller
        tr(0x111214,0,0.62,T.zf-0.01,0.78,0.16,0.06);   // Kuehlergrill
        tr(0x16171a,0,0.33,T.zf-0.04,1.62,0.2,0.14);tr(0x16171a,0,0.34,T.zr+0.04,1.62,0.2,0.14);   // Stossfaenger
        tr(0xe8e6dc,0,0.5,T.zr-0.02,0.52,0.12,0.02);   // Kennzeichen hinten
        while(ti<ci*16+16)tr(0x000000,0,-5,0,0.001,0.001,0.001);});
      const fin=M=>{M.instanceMatrix.needsUpdate=true;if(M.instanceColor)M.instanceColor.needsUpdate=true;};
      MT.forEach(m=>{fin(m.b);m.g.forEach(fin);});[Mtire,Mrim,Mhl,Mtl,Mund,March,Mtrim].forEach(fin);}
    if(window.__counts)window.__counts.mwcars=n;window.__mwcars=n;window.__cp=CP;}
  // Nachtbeleuchtung: zusaetzliche Laternen an Wohnstrassen (alle ~42 m, wechselseitig) und weiche Lichtflecken unter allen Laternen
  {const L2=[];
    ROAD.forEach(L=>{const q=L[1],e=L[2]||{},w=e.w||5.5;if(w<5||!/^(residential|living_street|tertiary|unclassified)$/.test(e.h||''))return;let runL=0,nx=15+rs()*20;
      for(let i=0;i+3<q.length&&L2.length<90;i+=2){const ax=q[i],az=q[i+1],bx=q[i+2],bz=q[i+3],l=Math.hypot(bx-ax,bz-az);if(l<1)continue;const ux=(bx-ax)/l,uz=(bz-az)/l;
        while(nx<runL+l&&L2.length<90){const t=nx-runL;nx+=42;const x0=ax+ux*t,z0=az+uz*t;if(!offRoute(x0,z0,w)||!houseNear(x0,z0,45))continue;
          const sg=(L2.length%2?1:-1),px=x0-uz*sg*(w/2+1.3),pz=z0+ux*sg*(w/2+1.3);if(carInHouse(px,pz,0.8)||inBuilding(px,pz))continue;
          if(PUSHOFF){const pp=PUSHOFF(px,pz);if(Math.hypot(pp[0]-px,pp[1]-pz)>0.3)continue;}   // Laterne nicht auf eine kreuzende Strasse
          L2.push({x:px,z:pz,hx:px+uz*sg*1.3,hz:pz-ux*sg*1.3,a:Math.atan2(ux,uz)});}
        runL+=l;}});
    if(L2.length){const pm=new THREE.MeshStandardMaterial({color:0x4a4d52,roughness:0.7,metalness:0.4}),hm=new THREE.MeshStandardMaterial({color:0xfff2c0,emissive:0xffe9a8,emissiveIntensity:NIGHT?3.2:0.35,roughness:0.6});hm.userData.dI=0.35;hm.userData.nI=3.2;NT.emi.push(hm);
      const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06,0.09,5.6,8),pm,L2.length),head=new THREE.InstancedMesh(new THREE.BoxGeometry(0.9,0.14,0.32),hm,L2.length),D=new THREE.Object3D();
      L2.forEach((l,k)=>{const y=gnd(l.x,l.z);D.rotation.set(0,0,0);D.position.set(l.x,y+2.8,l.z);D.updateMatrix();pole.setMatrixAt(k,D.matrix);D.rotation.set(0,l.a,0);D.position.set(l.hx,y+5.5,l.hz);D.updateMatrix();head.setMatrixAt(k,D.matrix);NT.lampPts.push([l.hx,l.hz]);});
      [pole,head].forEach(m=>{m.castShadow=true;m.frustumCulled=false;scene.add(m);});}
    if(NT.lampPts.length){   // Lichtflecken folgen dem Gelaende (Netz statt flacher Platte): keine harten Abrisskanten, wo die Platte vom Hang geschnitten wurde
      const R=8.5,S=14,PP=[],UU=[],II=[];let vb=0;
      NT.lampPts.forEach(p=>{for(let a=0;a<=S;a++)for(let b=0;b<=S;b++){const x=p[0]+(a/S*2-1)*R,z=p[1]+(b/S*2-1)*R;PP.push(x,gnd(x,z)+0.24,z);UU.push(a/S,b/S);}
        for(let a=0;a<S;a++)for(let b=0;b<S;b++){const i0=vb+a*(S+1)+b;II.push(i0,i0+1,i0+S+1,i0+1,i0+S+2,i0+S+1);}vb+=(S+1)*(S+1);});
      const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(PP,3));pg.setAttribute('uv',new THREE.Float32BufferAttribute(UU,2));pg.setIndex(II);
      const pl=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({map:NT.poolTex,color:0xffd49a,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
      pl.frustumCulled=false;pl.visible=NIGHT;scene.add(pl);NT.pools.push(pl);}
    if(NIGHT)nightApply();}
}
window.__vans=VANS;
const vo={x:0,y:0,z:0,h:0};
// ---- Nachtwild: schemenhaft Wildschwein, Hirsch und Reh im dunklen Wald (nur Nightride), nur ab und zu. Echte 3D-Koerper (kein Bild),
// kaum beleuchtet, tauchen aus der Dunkelheit auf und verschwinden wieder. Die Augen reflektieren das Licht der Stirnlampe (Katzenaugen-Effekt).
const WL={list:[],wait:10+Math.random()*16,pool:{},eyeTex:null,get a(){return this.list[0]||null;}};
const wlS={x:0,y:0,z:0,h:0},_wv=V3(0,0,0),_wc=V3(0,0,0),_wd=V3(0,0,0);
function wlEyeTex(){
  if(WL.eyeTex)return WL.eyeTex;
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,255,235,1)');r.addColorStop(0.22,'rgba(215,255,170,.9)');r.addColorStop(0.55,'rgba(130,210,90,.25)');r.addColorStop(1,'rgba(100,180,70,0)');
  g.fillStyle=r;g.fillRect(0,0,64,64);return WL.eyeTex=new THREE.CanvasTexture(c);
}
function wlBlob(){   // Kugel mit leichter Unregelmaessigkeit (Fell, Muskeln): wirkt weniger wie ein Klotz
  const g=new THREE.SphereGeometry(1,18,13),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+0.06*Math.sin(x*5.1+y*3.3)*Math.cos(z*4.7+x*2.1)+0.03*Math.sin(y*9+z*7.3);p.setXYZ(i,x*n,y*n,z*n);}
  g.computeVertexNormals();return g;
}
function wlLoadDeer(){   // Reh als 3D-Modell (Tripo, auf ~11k Dreiecke reduziert; zeigt ein Paar Ricke + Bock). Bis es geladen ist, wird der Prozedur-Koerper benutzt.
  new GLTFLoader().load(ASSETS+'models/reh2.glb',gl=>{let map=null;gl.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.map)map=o.material.map;});WL.deerM=gl.scene;WL.deerMap=map;},undefined,()=>{});
}
wlLoadDeer();
function wlBuildDeer(){
  const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group();root.add(body);body.add(head);
  return wlRigAnimal('doe',WL.deerM,WL.deerMap,{wrapY:-0.911,axis:[0.79,0,0.613],sc0:1.42,color:0xc4c4c4,legs:[['tripo0_Left_Limb_0',0],['tripo1_Right_Limb_0',0],['tripo0_Right_Limb_0',1],['tripo1_Left_Limb_0',1]],head:'tripoHead_1',tail:'bone_20',eyeBone:'tripoHead_1',eyeAt:[0.32,0.9,0.05],boar:false});
}
function wlRigAnimal(kind,src,map,o){   // Tier mit Skelett (Tripo): Beine, Kopf und Schwanz werden ueber Knochen-Drehungen bewegt, Licht nur ueber das Szenenlicht (kaum Eigenleuchten)
  const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group(),wrap=new THREE.Group();root.add(body);body.add(head);body.add(wrap);wrap.rotation.y=o.wrapY||0;
  const m=SkeletonUtils.clone(src);wrap.add(m);
  const mat=new THREE.MeshLambertMaterial({map:map,color:o.color,emissive:0x070504,transparent:true,opacity:0});
  m.traverse(x=>{if(x.isMesh){x.material=mat;x.frustumCulled=false;}});
  if(kind==='doe'){root.updateMatrixWorld(true);straightenLegs(m,o.legs.map(l=>l[0]));}   // Modell steht in Schrittpose (wirkt wie gebrochene X-Beine): Beine senkrecht stellen
  const AX=new THREE.Vector3(...o.axis).normalize(),AY=new THREE.Vector3(0,1,0),tq=new THREE.Quaternion();
  const prep=n=>{const b=m.getObjectByName(n);if(!b)return null;const pq=new THREE.Quaternion(),ch=[];for(let x=b.parent;x&&x!==m;x=x.parent)ch.unshift(x);ch.forEach(x=>pq.multiply(x.quaternion));return {b:b,q0:b.quaternion.clone(),pq:pq,pi:pq.clone().invert()};};
  const put=(r,ax,th)=>{if(!r)return;tq.setFromAxisAngle(ax,th);r.b.quaternion.copy(r.pi).multiply(tq).multiply(r.pq).multiply(r.q0);};
  const legs=o.legs.map(([n,g])=>({r:prep(n),g:g})),HD=prep(o.head),TL=prep(o.tail);
  root.updateMatrixWorld(true);
  const eb=m.getObjectByName(o.eyeBone),eyes=[1,-1].map(s=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:wlEyeTex(),color:0xe6ffc0,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity:0}));
    if(eb){const P=new THREE.Vector3(o.eyeAt[0],o.eyeAt[1],o.eyeAt[2]*s);sp.position.copy(eb.worldToLocal(P));eb.add(sp);}sp.scale.setScalar(0.1);return sp;});
  const rig=(a,moving,pitch,dt)=>{
    a.amp=(a.amp||0)+((moving?(a.fl?0.3:0.17):0)-(a.amp||0))*Math.min(1,dt*7);const w=a.t*(a.fl?7:5),A=a.amp,hs=Math.abs(A)<0.02;   // kleine Beinausschlaege: die Beine hängen nur an einem Gelenk, grosse Winkel lassen sie wegknicken
    if(!hs||a.hsp){legs.forEach(l=>put(l.r,AX,(l.g?-1:1)*A*Math.sin(w)));a.hsp=!hs;}
    put(HD,AX,kind==='doe'?0:pitch*1.1);   // Reh haelt den Kopf gerade (kein schraeger Kopf)
put(TL,AY,0.25*Math.sin(a.t*(moving?9:1.6)+a.x));
  };
  root.visible=false;scene.add(root);
  return {kind:kind,g:root,body:body,head:head,legs:[],eyes:eyes,mat:mat,boar:!!o.boar,glb:true,rig:rig,sc0:o.sc0};
}
function wlLoadFrisch(){   // Frischling (Tripo-Modell mit Skelett, auf ~0,4 MB reduziert): Wildschweine und Frischlinge, Beine/Kopf/Schwanz werden per Code bewegt
  new GLTFLoader().load(ASSETS+'models/frischling.glb',gl=>{let map=null;gl.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.map)map=o.material.map;});WL.fM=gl.scene;WL.fMap=map;
    try{const im=map.image,cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const cx=cv.getContext('2d');   // Erwachsene: dunkelbraunes, kaum gestreiftes Fell aus derselben Textur (Frischlings-Streifen nur noch schwach)
      cx.fillStyle='#2e1f16';cx.fillRect(0,0,cv.width,cv.height);cx.globalAlpha=0.3;cx.drawImage(im,0,0);
      const t=new THREE.CanvasTexture(cv);t.flipY=false;t.colorSpace=map.colorSpace;t.anisotropy=map.anisotropy;WL.fMapAd=t;}catch(e){}},undefined,()=>{});
}
wlLoadFrisch();
function wlBuildFrisch(kind){
  const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group();root.add(body);body.add(head);
  const m=SkeletonUtils.clone(WL.fM);m.updateMatrixWorld(true);
  const adult=kind==='boar',mat=new THREE.MeshLambertMaterial({map:adult&&WL.fMapAd?WL.fMapAd:WL.fMap,color:adult?0xffffff:0xc8c8c8,emissive:0x070504,transparent:true,opacity:0});
  m.traverse(o=>{if(o.isMesh){o.material=mat;o.frustumCulled=false;}});body.add(m);
  const prep=n=>{const b=m.getObjectByName(n);if(!b)return null;const pq=new THREE.Quaternion();const ch=[];for(let o=b.parent;o&&o!==m;o=o.parent)ch.unshift(o);ch.forEach(o=>pq.multiply(o.quaternion));   // Orientierung des Elternknotens im Modellraum
    return {b:b,q0:b.quaternion.clone(),pq:pq,pi:pq.clone().invert()};};
  const FL=prep('bone_17'),FR=prep('bone_23'),HL=prep('tripo0_Right_Limb_2'),HR=prep('bone_40'),HD=prep('tripoHead_0'),TL=prep('bone_31');
  const AZ=new THREE.Vector3(0,0,1),AY=new THREE.Vector3(0,1,0),tq=new THREE.Quaternion();
  const put=(r,ax,th)=>{if(!r)return;tq.setFromAxisAngle(ax,th);r.b.quaternion.copy(r.pi).multiply(tq).multiply(r.pq).multiply(r.q0);};   // Drehung um eine Achse im Modellraum (Z = seitlich: Bein/Kopf vor und zurueck)
  const hb=m.getObjectByName('tripoHead_1');
  const eyes=[1,-1].map(s=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:wlEyeTex(),color:0xffd9a0,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity:0}));
    if(hb)sp.position.copy(hb.worldToLocal(new THREE.Vector3(0.37,0.455,s*0.075)));hb.add(sp);sp.scale.setScalar(0.12);return sp;});
  const rig=(a,moving,pitch,dt)=>{
    a.amp=(a.amp||0)+((moving?(a.speed>5?0.78:0.55):0)-(a.amp||0))*Math.min(1,dt*7);
    const w=a.t*(a.speed>5?15:11),A=a.amp,hs=Math.abs(A)<0.02;
    if(!hs||a.hsp){put(FL,AZ,A*Math.sin(w));put(HR,AZ,A*Math.sin(w));put(FR,AZ,-A*Math.sin(w));put(HL,AZ,-A*Math.sin(w));a.hsp=!hs;}   // Kreuzgang: diagonale Beinpaare gleichzeitig
    put(HD,AZ,pitch*0.9+(moving?0.12*Math.sin(w*2):0));
    put(TL,AY,0.5*Math.sin(a.t*(moving?9:2.2)+a.x));
  };
  root.visible=false;scene.add(root);
  return {kind:kind,g:root,body:body,head:head,legs:[],eyes:eyes,mat:mat,boar:true,glb:true,rig:rig,sc0:adult?1.35:0.62};
}
function wlBuild(kind){
  if((kind==='boar'||kind==='piglet')&&WL.fM)return wlBuildFrisch(kind);
  if(kind==='doe'&&WL.deerM)return wlBuildDeer();
  const mat=new THREE.MeshLambertMaterial({color:0x040303,emissive:0x05070a,transparent:true,opacity:0}),root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const ell=(par,rx,ry,rz,x,y,z,rz2)=>{const m=new THREE.Mesh(wlBlob(),mat);m.scale.set(rx,ry,rz);m.position.set(x,y,z);if(rz2)m.rotation.z=rz2;par.add(m);return m;};
  const limb=(par,a,b,r0,r1)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length(),m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,L,7,1),mat);
    m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());par.add(m);return m;};
  const boar=kind==='boar'||kind==='piglet',stag=kind==='stag',head=new THREE.Group(),legs=[];
  let eyeX,eyeY,eyeZ,legH,legX,legZ;
  if(boar){
    // Wildschwein: hohe, keilfoermige Schulter, nach hinten abfallender Ruecken, kraeftiger Nacken, langer Keilkopf, Borstenkamm
    ell(body,0.6,0.3,0.28,-0.02,0.6,0);ell(body,0.4,0.36,0.31,0.3,0.7,0);ell(body,0.34,0.27,0.26,-0.42,0.56,0);ell(body,0.28,0.3,0.27,0.58,0.64,0);
    for(let i=0;i<16;i++){const u=i/15,c=new THREE.Mesh(new THREE.ConeGeometry(0.02+0.012*(1-u),0.1+0.13*(1-Math.abs(u-0.25)*1.2),5),mat);
      c.position.set(0.52-u*1.0,0.98-u*0.2,(Math.random()-0.5)*0.05);c.rotation.z=-0.55+u*0.2;c.rotation.x=(Math.random()-0.5)*0.3;body.add(c);}   // Borstenkamm
    limb(body,[-0.74,0.62,0],[-0.9,0.5,0],0.035,0.015);
    head.position.set(0.84,0.52,0);ell(head,0.24,0.16,0.14,0.1,0,0);limb(head,[0.2,0.0,0],[0.5,-0.1,0],0.115,0.05);ell(head,0.05,0.045,0.06,0.5,-0.1,0);
    ell(head,0.045,0.09,0.03,-0.02,0.15,0.09,0.35);ell(head,0.045,0.09,0.03,-0.02,0.15,-0.09,-0.35);
    limb(head,[0.3,-0.1,0.05],[0.36,-0.16,0.06],0.012,0.008);limb(head,[0.3,-0.1,-0.05],[0.36,-0.16,-0.06],0.012,0.008);   // kleine Hauer
    eyeX=0.2;eyeY=0.05;eyeZ=0.09;legH=0.46;legX=[0.42,-0.4];legZ=0.17;
  }else if(kind==='doe'){   // Reh: kompakt, Hinterhand hoeher als der Widerrist, kurzer Hals, kleiner Kopf mit grossen Lauschern, duenne Laeufe
    ell(body,0.46,0.21,0.17,0,0.74,0);ell(body,0.27,0.22,0.17,0.3,0.78,0);ell(body,0.25,0.25,0.19,-0.3,0.8,0);ell(body,0.2,0.2,0.16,-0.46,0.78,0);
    limb(body,[0.36,0.82,0],[0.62,1.06,0],0.1,0.058);
    limb(body,[-0.62,0.8,0],[-0.68,0.74,0],0.03,0.02);
    head.position.set(0.7,1.1,0);ell(head,0.15,0.075,0.062,0.07,-0.02,0);limb(head,[0.16,-0.03,0],[0.27,-0.06,0],0.045,0.03);
    ell(head,0.035,0.115,0.022,-0.04,0.1,0.075,0.75);ell(head,0.035,0.115,0.022,-0.04,0.1,-0.075,-0.75);
    eyeX=0.1;eyeY=0.025;eyeZ=0.058;legH=0.58;legX=[0.36,-0.4];legZ=0.11;
  }else{
    ell(body,0.68,0.3,0.25,0,1.12,0);ell(body,0.36,0.3,0.24,0.38,1.15,0);
    limb(body,[-0.62,1.2,0],[-0.7,1.0,0],0.04,0.025);
    limb(body,[0.55,1.2,0],[0.92,1.62,0],0.13,0.08);
    head.position.set(1.0,1.68,0);ell(head,0.22,0.11,0.09,0.1,-0.04,0);limb(head,[0.24,-0.06,0],[0.4,-0.1,0],0.07,0.05);
    ell(head,0.05,0.11,0.03,-0.03,0.1,0.11,0.5);ell(head,0.05,0.11,0.03,-0.03,0.1,-0.11,-0.5);
    if(stag)[1,-1].forEach(s=>{      // Geweih
      const P=[[0,0.08,s*0.05],[-0.12,0.36,s*0.12],[-0.22,0.62,s*0.1],[-0.14,0.9,s*0.13]];
      for(let i=0;i<3;i++)limb(head,P[i],P[i+1],0.02,0.014);
      limb(head,P[1],[0.06,0.52,s*0.22],0.015,0.01);limb(head,P[2],[0.04,0.86,s*0.22],0.015,0.01);limb(head,P[2],[-0.34,0.84,s*0.05],0.014,0.01);limb(head,P[3],[0.02,1.08,s*0.18],0.012,0.008);
    });
    eyeX=0.12;eyeY=0.02;eyeZ=0.08;legH=0.84;legX=[0.45,-0.45];legZ=0.14;
  }
  body.add(head);
  legX.forEach(x=>[1,-1].forEach(z=>{const lg=new THREE.Group();lg.position.set(x,legH,z*legZ);if(boar){limb(lg,[0,0,0],[0.0,-legH*0.55,0],0.06,0.036);limb(lg,[0,-legH*0.55,0],[0.01,-legH,0],0.034,0.024);ell(lg,0.034,0.03,0.03,0.025,-legH,0);}else{const r0=kind==='doe'?0.042:0.05,r1=kind==='doe'?0.017:0.022;limb(lg,[0,0,0],[-0.05,-legH*0.5,0],r0,r1*1.5);limb(lg,[-0.05,-legH*0.5,0],[0.02,-legH,0],r1*1.5,r1);ell(lg,0.032,0.028,0.026,0.03,-legH,0);}body.add(lg);legs.push(lg);}));
  const eyes=[1,-1].map(s=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:wlEyeTex(),color:boar?0xffd9a0:0xe6ffc0,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity:0}));sp.position.set(eyeX,eyeY,s*eyeZ);head.add(sp);return sp;});
  root.scale.setScalar(kind==='piglet'?0.4:1);root.visible=false;scene.add(root);
  return {kind:kind,g:root,body:body,head:head,legs:legs,eyes:eyes,mat:mat,boar:boar};
}
function wlPlace(kind,x,z,grp,delay,sc){
  const pl=WL.pool[kind]||(WL.pool[kind]=[]);let T=pl.find(q=>!q.on);if(!T){T=wlBuild(kind);if(!T.glb)T.mat.color.setHex(kind==='boar'||kind==='piglet'?0x0b0907:0x120e0b);pl.push(T);}   // alle als dunkle Schemen im Lampenkegel
  T.on=true;T.called=false;T.panic=false;T.grp=grp;WL.list.push(T);T.x=x;T.z=z;T.t=-delay;T.ph='in';T.stand=grp.stand+(Math.random()-0.5);T.speed=0;T.blink=1.5+Math.random()*3;
  T.willCall=kind==='piglet'?false:true;T.callAt=Math.random()*0.9;
  T.yaw=Math.atan2(-(camera.position.z-z),camera.position.x-x)+(Math.random()-0.5)*1.1;
  T.g.position.set(x,gnd(x,z),z);T.g.rotation.y=T.yaw;T.g.visible=true;T.mat.opacity=0;if(T.glb)T.g.scale.setScalar((T.sc0||1)*(sc||(T.sc0?0.9+Math.random()*0.2:1)));return T;   // sc: Rehkitze sind kleiner
}
function wlSpawnAt(kind,s,o){   // Einzeltier (auch fuer Tests)
  sample(s,wlS);const x=wlS.x-Math.cos(wlS.h)*o,z=wlS.z+Math.sin(wlS.h)*o;
  return wlPlace(kind,x,z,{stand:4+Math.random()*6,panic:false},0);
}
function wlSpawnGroup(kind,x,z){   // Wildschweine kommen in Rotten: 2-3 Bachen mit 2-4 Frischlingen; Hirsch/Reh einzeln oder als kleines Paar
  const grp={stand:kind==='boar'?0.5+Math.random()*1.2:4+Math.random()*6,panic:false};   // Wildschweine stehen naeher am Weg: sie muessen frueher rufen, sonst fliehen sie vor dem Ruf
  if(kind==='boar'){
    const nb=2+((Math.random()*3)|0),np=3+((Math.random()*3)|0);
    for(let i=0;i<nb;i++)wlPlace('boar',x+(Math.random()-0.5)*5,z+(Math.random()-0.5)*5,grp,i*0.5+Math.random()*0.6);
    for(let i=0;i<np;i++)wlPlace('piglet',x+(Math.random()-0.5)*4,z+(Math.random()-0.5)*4,grp,0.3+Math.random()*1.4);
  }else{
    if(kind==='doe'&&WL.deerM){   // Rehe: einzeln, zu zweit oder zu dritt (ca. 35/30/35 %), an verschiedenen Stellen, oft mit kleineren Kitzen
      const q=Math.random(),nx=q<0.35?0:q<0.65?1:2;
      wlPlace(kind,x,z,grp,0,0.95+Math.random()*0.15);
      for(let k=0;k<nx;k++){const a=Math.random()*6.283,rr=3.5+Math.random()*5;wlPlace(kind,x+Math.cos(a)*rr,z+Math.sin(a)*rr,grp,0.4+k*0.5+Math.random()*0.5,Math.random()<0.55?0.62+Math.random()*0.13:0.9+Math.random()*0.15);}
    }else{
    wlPlace(kind,x,z,grp,0);
    const nx=(Math.random()<0.45?1:0)+(Math.random()<0.22?1:0)+(Math.random()<0.1?1:0);
    for(let k=0;k<nx;k++)wlPlace(kind,x+(2+Math.random()*3)*(k%2?-1:1),z+(Math.random()-0.5)*4,grp,0.5+k*0.4);}
  }
  return grp;
}
function wlSpawnTry(){
  for(let t=0;t<24;t++){
    const kind=Math.random()<0.34?'boar':'doe',bo=kind==='boar';   // Rotten bestehen aus 5-9 Tieren, Rehgruppen aus 1-3: damit beide Arten gleich oft zu sehen sind, kommt eine Rotte seltener   // Wildschweine sind niedrig und dunkel: sie stehen naeher und mittiger im Lampenkegel, sonst sieht man sie nie
    const s=st.pos+(bo?26+Math.random()*22:30+Math.random()*32);if(s>TOTAL-60)break;
    const si=Math.min(N-1,Math.floor(s/SEG)),asp=SURF[si]===0;
    if(GR[si]>-2&&Math.random()<0.7)continue;   // Schwerpunkt bergab: auf Anstiegen und flachen Stuecken nur selten
    sample(s,wlS);const o=(Math.random()<0.5?-1:1)*(bo?8.5+Math.random()*4:10+Math.random()*7),x=wlS.x-Math.cos(wlS.h)*o,z=wlS.z+Math.sin(wlS.h)*o;   // 10-17 m vom Weg (auf Distanz), beim Wegrennen nie ueber ~30 m
    if(forestD(x,z)<(asp?0.55:0.38)||inBuilding(x,z))continue;   // auch an Asphaltwegen (z. B. Hemstein), dann aber nur im dichteren Wald
    if(WL.list.some(q=>Math.hypot(q.x-x,q.z-z)<25))continue;
    wlSpawnGroup(kind,x,z);return true;
  }
  return false;
}
function wlEnd(a){a.g.visible=false;a.on=false;a.eyes.forEach(e=>e.material.opacity=0);const i=WL.list.indexOf(a);if(i>=0)WL.list.splice(i,1);}
function wlUpdateOne(a,dt){
  const cp=camera.position;a.t+=dt;
  const dx=cp.x-a.x,dz=cp.z-a.z,dist=Math.hypot(dx,dz);
  if(a.kind==='doe'){   // Rehe bleiben stehen, schauen dem Fahrer nach, rufen ggf. einmal und verblassen erst, wenn er vorbei ist
    a.grp.panic=false;a.panic=false;if(a.md===undefined)a.md=dist;a.md=Math.min(a.md,dist);
    if(a.nw===undefined)a.nw=3+Math.random()*6;
    if(!(a.wk>0)&&a.ph==='stand'&&a.t>a.nw&&dist>14&&dist<90){a.wk=3+Math.random()*4;a.wy=Math.atan2(dz,-dx)+(Math.random()-0.5)*1.4;a.nw=a.t+a.wk+6+Math.random()*10;}   // ab und zu ein paar ruhige Schritte vom Weg weg (kein Fluchtlauf)
    if(!a.fl&&a.ph!=='in'&&dist<38){a.fl=1;a.wk=7+Math.random()*3;a.wy=Math.atan2(dz,-dx)+(Math.random()-0.5)*0.8;}   // Fahrer kommt naeher: das Reh trabt ruhig vom Weg weg
    if(a.wk>0){a.wk-=dt;let d=a.wy-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));a.yaw+=Math.max(-1.4*dt,Math.min(1.4*dt,d*2));const sp=(a.fl?2.3:1.0)*Math.max(0,Math.cos(d));a.x+=Math.cos(a.yaw)*sp*dt;a.z-=Math.sin(a.yaw)*sp*dt;}
    else{const want=Math.atan2(-dz,dx);let d=want-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));a.yaw+=Math.max(-1.1*dt,Math.min(1.1*dt,d*0.8));}
    if(a.ph==='in'){a.mat.opacity=Math.max(0,Math.min(1,a.t/1.8));if(a.t>=1.8)a.ph='stand';}
    else{
      if(a.ph==='stand'&&(a.t>1.8+a.stand||dist>110)){a.ph='call';a.ct=0;}
      if(a.ph==='call'){a.ct+=dt;
        if(!a.called&&a.ct>=a.callAt){a.called=true;if(a.willCall&&!a.grp.called){a.grp.called=true;const me=camera.matrixWorld.elements,pn=Math.max(-1,Math.min(1,((a.x-cp.x)*me[0]+(a.z-cp.z)*me[2])/Math.max(8,dist)));NOIR||AUDIO.call(a.kind,Math.max(0,Math.min(1,1.15-dist/110)),pn);}}
        if(a.ct>1.7)a.ph='stand';}
      if(dist>a.md+25||dist>150){a.fo=(a.fo||0)+dt;a.mat.opacity=Math.max(0,1-a.fo/1.5);if(a.fo>1.5){wlEnd(a);return;}}else a.mat.opacity=1;
    }
  }else{
  if(dist<10)a.grp.panic=true;   // naeher als 10 m: die ganze Rotte haut sofort ab
  if(a.ph==='in'){a.mat.opacity=Math.max(0,Math.min(1,a.t/1.8));if(a.t>=1.8)a.ph='stand';if(a.grp.panic&&a.t>0){a.panic=true;a.ph='go';a.gt=0;a.speed=a.boar?6.5:6;a.away=Math.atan2(dz,-dx)+(Math.random()-0.5)*0.9;}}
  else if(a.ph==='stand'||a.ph==='call'){
    a.mat.opacity=1;
    const want=Math.atan2(-dz,dx);let d=want-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));a.yaw+=Math.max(-1.1*dt,Math.min(1.1*dt,d*0.8));   // schaut dem Fahrer nach
    if(a.grp.panic){a.panic=true;a.ph='go';a.gt=0;a.speed=a.boar?6.5:6;a.away=Math.atan2(dz,-dx)+(Math.random()-0.5)*0.9;}
    else if(a.ph==='stand'&&(a.t>1.8+a.stand||dist>110)){a.ph='call';a.ct=0;}
    if(a.ph==='call'){
      a.ct+=dt;
      if(!a.called&&a.ct>=a.callAt){a.called=true;if(a.willCall&&!a.grp.called){a.grp.called=true;const me=camera.matrixWorld.elements,pn=Math.max(-1,Math.min(1,((a.x-cp.x)*me[0]+(a.z-cp.z)*me[2])/Math.max(8,dist)));NOIR||AUDIO.call(a.kind,Math.max(0,Math.min(1,1.15-dist/110)),pn);}}   // jedes Tier ruft hoechstens einmal, leise
      if(a.ct>(a.kind==='stag'?2.1:1.7)){a.ph='go';a.gt=0;a.speed=a.boar?4.6:4.2;a.away=Math.atan2(dz,-dx)+(Math.random()-0.5)*0.9;}
    }
  }else{
    a.gt+=dt;let d=a.away-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));a.yaw+=Math.max(-3.5*dt,Math.min(3.5*dt,d*2.5));
    a.x+=Math.cos(a.yaw)*a.speed*dt;a.z-=Math.sin(a.yaw)*a.speed*dt;
    a.mat.opacity=a.panic?Math.max(0,1-Math.max(0,a.gt-0.15)/0.95):Math.max(0,1-Math.max(0,a.gt-0.6)/1.4);   // verschwinden in der Dunkelheit
    if(a.gt>(a.panic?1.3:2.2)){wlEnd(a);return;}
  }
  }
  if(a.uA){a.uA.value=a.t;const lt=(a.ph==='call'?1:(dist<36?0.55:0));a.uL.value+=(lt-a.uL.value)*Math.min(1,dt*1.6);}   // Reh hebt den Kopf, wenn es ruft oder der Fahrer naeher kommt
  const moving=a.ph==='go'||a.wk>0,sw=moving?Math.sin(a.t*11)*0.55:0;
  a.g.position.set(a.x,gnd(a.x,a.z),a.z);a.g.rotation.y=a.yaw;
  a.legs.forEach((l,i)=>{l.rotation.z=((i%3===0)?1:-1)*sw;});
  a.body.position.y=moving?Math.abs(Math.sin(a.t*11))*0.06:Math.sin(a.t*1.6)*0.006;
  let pitch=a.boar?-0.32+0.12*Math.sin(a.t*0.8):0.06+0.14*Math.sin(a.t*0.7)-(Math.sin(a.t*0.23)>0.9?0.5:0);
  if(a.ph==='call')pitch=a.kind==='stag'?0.55:a.boar?0.3:0.4;   // Kopf hoch beim Rufen
  a.head.rotation.z=pitch;a.head.rotation.y=0.22*Math.sin(a.t*0.5)*(a.ph==='call'?0.3:1);
  if(a.rig)a.rig(a,moving,pitch,dt);   // Skelett-Tiere (Frischling): Beine, Kopf, Schwanz
  // Augen: Katzenaugen-Reflexion nur, wenn das Tier den Fahrer ansieht UND vom Lampenkegel getroffen wird
  camera.getWorldDirection(_wd);
  const hy=a.yaw+a.head.rotation.y,fx=Math.cos(hy),fz=-Math.sin(hy),blink=(a.t%a.blink)<0.14?0.1:1;
  a.eyes.forEach(e=>{
    e.getWorldPosition(_wv);_wc.set(cp.x-_wv.x,cp.y-_wv.y,cp.z-_wv.z);const D=_wc.length();_wc.multiplyScalar(1/(D||1));
    const al=Math.max(0,fx*_wc.x+fz*_wc.z),la=-(_wd.x*_wc.x+_wd.y*_wc.y+_wd.z*_wc.z);
    const sh=Math.pow(al,2)*Math.max(0,Math.min(1,(la-0.86)/0.1))*Math.max(0,1-D/110)*a.mat.opacity*blink;
    e.material.opacity=sh;const sz=(0.07+0.005*D)*(0.6+0.4*sh);e.scale.set(sz,sz,1);
  });
}
function updateWildlife(dt){
  if(!MW||!NIGHT||(RT&&RT.alp)){while(WL.list.length)wlEnd(WL.list[0]);return;}   // Tiere auf allen Strecken ausser Soelden
  WL.list.slice().forEach(a=>wlUpdateOne(a,dt));
  WL.wait-=dt/1.21;
  if(WL.wait>0||st.v<2||st.lift)return;
  const ng=new Set(WL.list.map(q=>q.grp)).size;if(ng>=2){WL.wait=6;return;}
  if(wlSpawnTry())WL.wait=(ng<1&&Math.random()<0.45)?4+Math.random()*8:12+Math.random()*28;   // halb so oft wie vorher   // oefter: alle ~15-45 s, manchmal zwei kurz nacheinander
  else WL.wait=1.5;
}
function updateVans(dt){   // fahrende Autos: kommen entgegen, bremsen rechtzeitig bis zum Stand und warten, bis der Fahrer vorbei ist. Nie Kontakt.
  if(!nearHouse)return;
  const mv=VANS.filter(v=>!v.parked);if(!mv.length)return;
  mv.forEach(v=>{
    if(!v.active)return;
    const gap=v.s-st.pos;   // Auto liegt vor dem Fahrer (gap>0) und faehrt ihm entgegen
    const tgt=gap>0?v.cruise*clamp((gap-14)/26,0,1):v.cruise;   // ab ca. 40 m Abstand abbremsen, bei 14 m Stillstand
    v.v=v.v>tgt?Math.max(tgt,v.v-7*dt):Math.min(tgt,v.v+2.5*dt);
    v.s+=v.dir*v.v*dt;
    if(v.s<st.pos+9&&v.v>0.01&&gap>0)v.s=Math.max(v.s,st.pos+9);   // Sicherung: nie naeher als 9 m heranruecken, solange es vor dem Fahrer steht
    const i=Math.floor(clamp(v.s,0,TOTAL-1)/SEG);
    sample(v.s,vo);
    v.g.userData.wheels&&v.g.userData.wheels.forEach(w=>{w.rotation.x+=v.v*dt/0.41;});
    if(v.s<6||v.s>TOTAL-10||SURF[i]!==0||st.pos-v.s>25||Math.abs(v.s-st.pos)>260||!carRoad(vo.x,vo.z)||carInHouse(vo.x,vo.z,3.5)){v.active=false;v.g.visible=false;return;}
    const lat=-Math.max(HW[i]-(v.g.userData.hw||1)-0.15,0.95);
    vanFast(v,vo.x-Math.cos(vo.h)*lat,vo.z+Math.sin(vo.h)*lat,vo.h,v.dir,dt);
  });
  vanWait-=dt;
  if(vanWait<=0){
    const v=mv.find(q=>!q.active);vanWait=3;if(!v)return;
    const s=st.pos+50+Math.random()*50;   // nur dort starten, wo die Strasse auf den naechsten 50 m durchgehend befahrbar ist
    if(s<8||s>TOTAL-30)return;
    for(let d=0;d<=40;d+=10){const q=s-d,qi=Math.floor(q/SEG);if(q<st.pos+8)break;if(qi<0||SURF[qi]!==0){return;}sample(q,vo);if(!carRoad(vo.x,vo.z)||carInHouse(vo.x,vo.z,3.5))return;}
    if(VANS.some(q=>q.parked&&Math.abs(q.s-s)<8))return;
    v.s=s;v.dir=-1;v.cruise=6+Math.random()*2.5;v.v=v.cruise;v.off=undefined;v.active=true;v.g.visible=true;vanWait=8+Math.random()*16;
  }
}
await BOOT('Autos und Fahrer werden platziert',95);
// ================= Gruppenfahrt: farbige Punkte der Mitfahrer =================
const GRP=makeGroup(),GRP_ROUTE=RKEY||'tour2';
let GRP_CODE='';try{GRP_CODE=localStorage.getItem('miworu_group')||'';}catch(e){}
const DOTK=(window.matchMedia&&matchMedia('(pointer:coarse)').matches&&Math.max(innerWidth,innerHeight)<=1400)?2.4:1;   // iPad/Tablet: Mitfahrer-Punkt groesser
const DOT_RANGE=500;   // ab dieser Entfernung (m) verschwindet der Punkt im Sichtfeld (nur noch in Minikarte und Profil)
const dotTex=[0,1,2,3].map(l=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=[22,22,22,22][l];
  if(l===0){g.fillStyle='rgba(0,0,0,0.85)';g.beginPath();g.arc(32,32,r+4,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(32,32,r,0,7);g.fill();}   // scharfer Punkt mit dunklem Rand
  else{const bl=[0,5,10,16][l],gr=g.createRadialGradient(32,32,Math.max(0,r-bl-2),32,32,r+bl+4);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);}   // je weiter weg, desto unschaerfer
  return new THREE.CanvasTexture(c);});
const dotSp=[];for(let k=0;k<8;k++){const m=new THREE.SpriteMaterial({map:dotTex[0],color:new THREE.Color(GROUP_COLORS[k]),transparent:true,depthWrite:false,fog:false,toneMapped:false});const sp=new THREE.Sprite(m);sp.visible=false;sp.renderOrder=9;scene.add(sp);dotSp.push(sp);}
const grpO={x:0,y:0,z:0,h:0};
window.__grp=GRP;GRP.name=NAME;
const nameTex=new Map();   // Namensschilder (Canvas-Textur je Name, zwischengespeichert)
function nameTexFor(n){
  let o=nameTex.get(n);if(o)return o;
  const c=document.createElement('canvas'),g=c.getContext('2d'),F='700 34px system-ui,-apple-system,sans-serif';g.font=F;
  const w=Math.max(60,Math.ceil(g.measureText(n).width)+26);c.width=w;c.height=52;g.font=F;g.textBaseline='middle';
  g.fillStyle='rgba(0,0,0,0.6)';g.beginPath();if(g.roundRect)g.roundRect(0,4,w,44,12);else g.rect(0,4,w,44);g.fill();
  g.fillStyle='#fff';g.fillText(n,13,27.5);
  o={t:new THREE.CanvasTexture(c),a:w/52};nameTex.set(n,o);
  if(nameTex.size>40){const k=nameTex.keys().next().value;nameTex.get(k).t.dispose();nameTex.delete(k);}
  return o;
}
const nameSp=[];for(let k=0;k<8;k++){const m=new THREE.SpriteMaterial({map:nameTexFor(' ').t,transparent:true,depthWrite:false,fog:false,toneMapped:false});const sp=new THREE.Sprite(m);sp.visible=false;sp.renderOrder=10;scene.add(sp);nameSp.push(sp);}
function grpJoin(){if(GRP_CODE)GRP.join(GRP_CODE,GRP_ROUTE);else GRP.leave();}
function updateGroup(dt){
  GRP.update(dt,st.pos,st.x,st.v,running);
  dotSp.forEach(sp=>sp.visible=false);nameSp.forEach(sp=>sp.visible=false);
  GRP.live().forEach(r=>{
    const sp=dotSp[r.k%8];if(!sp||!isFinite(r.d))return;
    sample(clamp(r.d,0,TOTAL-1),grpO);const x=grpO.x-Math.cos(grpO.h)*r.x,z=grpO.z+Math.sin(grpO.h)*r.x,y=gnd(x,z)+1.45;
    const d=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z);
    if(d>DOT_RANGE||d<1.2)return;
    const t=d/DOT_RANGE,lv=t<0.08?0:t<0.25?1:t<0.55?2:3;   // je weiter weg, desto unschaerfer
    sp.material.map=dotTex[lv];sp.material.opacity=1-t*0.6;sp.scale.setScalar(Math.max(0.3,d*0.012)*(1+lv*0.35)*DOTK);sp.position.set(x,y,z);sp.visible=true;
    if(r.n){const ns=nameSp[r.k%8],nt=nameTexFor(r.n),hh=Math.max(0.3,d*0.034)*(DOTK>1?1.4:1);   // Namensschild ueber dem Punkt, gleichbleibend lesbare Groesse
      if(ns.material.map!==nt.t){ns.material.map=nt.t;}
      ns.scale.set(hh*nt.a,hh,1);ns.position.set(x,y+sp.scale.y*0.5+hh*0.62,z);ns.material.opacity=1-t*0.45;ns.visible=true;}
  });
}
{   // Luftbilder laden und in den Spielfarben verwenden
  if(DOP_RAW&&!CUS&&DOPHOOK.length){
    const M=DOP_RAW,res=M.res||1,ids=M.tiles.map(t=>{const k=Object.keys(DOP_I).find(q=>q.split('/').pop()===t.f);return k?DOP_I[k]:null;});
    const E0=Math.min(...M.tiles.map(t=>t.e0)),E1=Math.max(...M.tiles.map(t=>t.e0+t.w*res)),N1=Math.max(...M.tiles.map(t=>t.n1)),N0=Math.min(...M.tiles.map(t=>t.n1-t.h*res));
    const W=Math.ceil((E1-E0)/res),H=Math.ceil((N1-N0)/res),cv=document.createElement('canvas');cv.width=W;cv.height=H;const cx=cv.getContext('2d',{willReadFrequently:true});
    Promise.all(M.tiles.map((t,i)=>new Promise(ok=>{if(!ids[i])return ok();const im=new Image();im.onload=()=>{cx.drawImage(im,Math.round((t.e0-E0)/res),Math.round((N1-t.n1)/res),t.w,t.h);ok();};im.onerror=()=>ok();im.src=ids[i];}))).then(()=>{
      let D;try{D=cx.getImageData(0,0,W,H).data;}catch(e){return;}
      const a=M.aff;
      dopAt=(x,z,r)=>{const E=a.E0+a.ex*x+a.ez*z,N=a.N0+a.nx*x+a.nz*z,px=Math.round((E-E0)/res),py=Math.round((N1-N)/res);
        let R=0,G=0,B=0,c=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const X=px+i,Y=py+j;if(X<0||Y<0||X>=W||Y>=H)continue;const o=(Y*W+X)*4;if(D[o+3]<250)continue;R+=D[o];G+=D[o+1];B+=D[o+2];c++;}
        return c?[R/c/255,G/c/255,B/c/255]:null;};
      DOPHOOK.forEach(f=>{try{f();}catch(e){console.warn('DOP',e);}});
    });
  }
}
let last=performance.now(),drsAcc=0,drsN=0;
function drsTick(dt){if(!running||paused){drsAcc=drsN=0;return;}
  if(FXon){if(DRS!==1){DRS=1;applyQ();}drsAcc=drsN=0;return;}   // mit Nachbearbeitung (Hoch): keine dynamische Aufloesung, jeder Wechsel baut die Puffer neu auf und liess schwarze Flaechen aufblitzen (r160)
  drsAcc+=dt;drsN++;if(drsAcc<2.5)return;const ft=drsAcc/drsN;drsAcc=drsN=0;
  const slow=FPSCAP===30;   // bei 30-fps-Limit liegt die Frame-Zeit ohnehin bei ~33 ms
  if(ft>(slow?0.042:0.029)&&DRS>0.7){DRS=Math.max(0.7,+(DRS-0.1).toFixed(2));applyQ();}else if(ft<(slow?0.0365:0.0185)&&DRS<1){DRS=Math.min(1,+(DRS+0.05).toFixed(2));applyQ();}}
function loop(now){
  const idleCap=AUTOR&&!running?3:(!running||paused||st.done)?20:FPSCAP;   // Menue, Pause, Fahrtende: 20 Bilder/s genuegen (spart viel Energie, wenn die App offen bleibt)
  if(idleCap&&now-last<1000/idleCap-3){requestAnimationFrame(loop);return;}   // Bildrate begrenzen (spart Akku und Waerme)
  const el=clamp((now-last)/1000,0,0.25);last=now;   // bis 0,25 s echte Zeit pro Bild: laeuft ein Rechner unter 20 fps, wuerde das Spiel sonst langsamer als die Uhr laufen (Tacho zeigt z. B. 7 km/h, Landschaft bewegt sich wie bei 2)
  const ns=Math.max(1,Math.ceil(el/0.05)),dt=el/ns;
  for(let k=0;k<ns;k++)update(dt);
  render(dt,now);drsTick(el);
  requestAnimationFrame(loop);
}
{   // Tacho unten links (Sportuhr-Stil; Matsch, Regen und Spritzwasser wirken wie am Rad): Puls (echt vom Brustgurt, sonst aus den Watt geschaetzt), Ø-Puls, Kalorien, Wasser, Uhrzeit. Antippen wechselt zur Streckenkarte.
  const vit=document.createElement('div');vit.id='vit';vit.className='tw';mini.parentNode.appendChild(vit);
  let mapOn=false;try{mapOn=localStorage.getItem('miworu_vitmap')==='1';}catch(e){}
  const sync=()=>document.body.classList.toggle('vitw',!mapOn);sync();
  vit.onclick=()=>{mapOn=true;try{localStorage.setItem('miworu_vitmap','1');}catch(e){}sync();};
  mini.addEventListener('click',()=>{if(!mapOn)return;mapOn=false;try{localStorage.setItem('miworu_vitmap','0');}catch(e){}sync();});
  const IC={
    heart:'<svg viewBox="0 0 24 24"><path d="M12 21.500C5 16.600 1.500 12.600 1.500 8.600 1.500 5.600 3.800 3.500 6.600 3.500c2 0 3.900 1 5.400 3 1.500-2 3.400-3 5.400-3 2.800 0 5.100 2.100 5.100 5.100 0 4-3.500 8-10.500 12.900z" fill="#ff4458"/></svg>',
    bt:'<svg viewBox="0 0 24 24"><path d="M6.500 7.500l11 9-5.500 4.500V3l5.500 4.500-11 9" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fl:'<svg viewBox="0 0 24 24"><path d="M12.500 2c.5 3.500 5 6 5 11.200A5.500 5.500 0 0 1 12 19a5.500 5.500 0 0 1-5.500-5.800c0-2 1-3.300 2.200-4.300.2 1.800 1 2.800 2 3C10.200 8.500 10.800 5 12.500 2z" fill="#ff9a3c"/></svg>',
    dr:'<svg viewBox="0 0 24 24"><path d="M12 2.500s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 9.500 12 2.500 12 2.500z" fill="#4fb3e8"/></svg>'};
  vit.innerHTML='<div class="vcase"><div class="vscr">'+
    '<div class="vtl vt1"><div class="vh"><span>PULS</span><i class="ih">'+IC.heart+'</i><em></em><i class="ib">'+IC.bt+'</i></div><div class="vn1"><b>--</b><small>BPM</small></div></div>'+
    '<div class="vrow"><div class="vtl va"><span>Ø BPM</span><b>–</b></div><div class="vtl vk"><span>KCAL<i>'+IC.fl+'</i></span><b>0</b></div></div>'+
    '<div class="vtl vw"><span>WASSER<i>'+IC.dr+'</i></span><b>0,00 L</b><div class="vbar"><u></u></div></div>'+
    '<div class="vdirt"><i class="vm"></i><i class="vm2"></i><i class="vwd"></i><i class="vsp"></i></div></div><i class="vgr"></i></div>';
  const q=k=>vit.querySelector(k),eBpm=q('.vn1 b'),eClk=q('.vh em'),eBt=q('.ib'),eHi=q('.ih'),eAvg=q('.va b'),eKc=q('.vk b'),eW=q('.vw b'),eBar=q('.vbar u'),eGr=q('.vgr'),eDm=q('.vm'),eDm2=q('.vm2'),eDw=q('.vwd'),eSp=q('.vsp');
  eGr.style.backgroundImage=GRAINS[1];   // statisches Filmkorn wie am Lenker (steht still, flimmert nicht)
  let kcal=0,water=0,hrE=72,drift=0,nz=0,hrS=0,hrN=0,last=performance.now(),lastT=0,lastBeat='',lastClk='';
  setInterval(()=>{
    const now=performance.now(),dt=Math.min(2,(now-last)/1000);last=now;
    if(!st)return;
    if(st.t<lastT-1){kcal=0;water=0;hrS=0;hrN=0;hrE=72;drift=0;nz=0;}lastT=st.t;
    const P=Math.max(0,st.power||0),on=running&&!paused;
    document.body.classList.toggle('vitoff',!(on&&!st.done));   // nur waehrend der Fahrt (nicht in Menues, Pause, Fahrtende)
    // Kalorien: mechanische Arbeit (kJ) entspricht bei ~24 % Wirkungsgrad etwa gleich vielen kcal, dazu Grundumsatz (~0,7 kcal/min) auf dem Rad. Wasser: Schweiss ~0,3 L/h plus 3 ml/h je Watt
    if(on){kcal+=P*dt/1000+0.012*dt;water+=(P>20?300+3*P:100)*dt/3600;}
    const real=hrm.connected&&hrm.live&&hrm.bpm>30;
    if(on&&!real){   // Pulsschaetzung: ~114 bei 100 W, ~150 bei 200 W, ~168 bei 250 W, ab da flacher; traege (Anstieg ~20 s, Abfall ~45 s), langsame Drift nach oben (~+0,8/min, max +10) und leichtes natuerliches Schwanken
      const base=P<8?84:Math.min(184,78+0.37*P-(P>250?(P-250)*0.12:0));
      drift=Math.max(0,Math.min(10,drift+(P>80?dt/60*0.8:-dt/150)));
      const tgt=Math.min(186,base+drift*Math.min(1,P/150));
      hrE+=(tgt-hrE)*(1-Math.exp(-dt/(tgt>hrE?22:45)));
      nz=nz*Math.exp(-dt/7)+(Math.random()-0.5)*dt*1.6;
    }
    const bpm=real?Math.round(hrm.bpm):Math.round(hrE+nz+Math.sin(now/1000*0.9)*0.7);
    if(on&&bpm>30){hrS+=bpm*dt;hrN+=dt;}
    VIT.hr=bpm;VIT.kcal=kcal;
    const clk=new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
    eBpm.textContent=bpm;eAvg.textContent=hrN>5?Math.round(hrS/hrN):'–';eKc.textContent=Math.round(kcal).toLocaleString('de-DE');
    eW.textContent=(water/1000).toFixed(2).replace('.',',')+' L';eBar.style.width=Math.max(0,Math.min(100,water/25)).toFixed(1)+'%';   // Balken: Ziel 2,5 L
    if(clk!==lastClk){lastClk=clk;eClk.textContent=clk;}
    eBt.style.color=hrm.connected?'#8dff9a':'#4a525a';eBt.style.filter=hrm.connected?'drop-shadow(0 0 3px rgba(141,255,154,.7))':'none';   // hellgruen = Brustgurt verbunden
    const beat=(60/Math.max(40,bpm)).toFixed(2)+'s';if(beat!==lastBeat){lastBeat=beat;eHi.style.animationDuration=beat;}
    eDm.style.opacity=Math.min(0.5,CKBD*0.6).toFixed(2);eDm2.style.opacity=Math.min(0.4,Math.max(0,(CKBD-0.55)*1.5)).toFixed(2);eDw.style.opacity=Math.min(0.55,CKWET*0.6).toFixed(2);eSp.style.opacity='0';   // wenige, grobe Flecken und Tropfen; wachsen mit Matsch (CKBD) und Regen (CKWET), bleiben dezent
  },500);
}
{   // Tacho rechts (gleicher Stil wie links): E-Bike, Zeit, Tempo, Watt, Steigung, Hoehe, Strecke. Schmutz und Regen wie am linken Tacho.
  const v2=document.createElement('div');v2.id='vit2';v2.className='tw';mini.parentNode.appendChild(v2);
  const I2={
    gauge:'<svg viewBox="0 0 24 24"><path d="M3.500 18.500a9 9 0 1 1 17 0" fill="none" stroke="#8fdc3c" stroke-width="2.200" stroke-linecap="round"/><path d="M12 15l3.800-5.200" stroke="#8fdc3c" stroke-width="2.200" stroke-linecap="round"/></svg>',
    bolt:'<svg viewBox="0 0 24 24"><path d="M13.500 2L5 13.500h6L10 22l9-12.500h-6z" fill="currentColor"/></svg>',
    slope:'<svg viewBox="0 0 24 24"><path d="M3 20h18V5.500z" fill="currentColor"/></svg>',
    trainer:'<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="6.200" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="1.900" fill="currentColor"/><path d="M5 21.500h14M12 16.200v5.300" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    click:'<svg viewBox="0 0 24 24"><rect x="4.500" y="2.500" width="15" height="19" rx="4.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6.500v5M9.500 9h5M9.500 16h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mtn:'<svg viewBox="0 0 24 24"><path d="M2 19.500l7-11 4 6 3-4 6 9z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"/></svg>'};
  v2.innerHTML='<div class="vcase"><div class="vscr">'+
    '<div class="vrow r2"><div class="vtl t-ic"><i class="ic ic-eb" title="E-Bike">'+I2.bolt+'</i><i class="ic ic-tr" title="Trainer">'+I2.trainer+'</i><i class="ic ic-ck" title="Zwift Click">'+I2.click+'</i></div><div class="vtl t-zt"><span>ZEIT</span><b>00:00:00</b></div></div>'+
    '<div class="vtl t-kmh"><span>KM/H</span><div class="vn1"><b>0,0</b><i>'+I2.gauge+'</i><small>km/h</small></div></div>'+
    '<div class="vrow r3"><div class="vtl t-w"><span>WATT<i>'+I2.bolt+'</i></span><div class="vn2"><b>0</b><small>W</small></div></div><div class="vtl t-g"><span>GANG</span><div class="vn2"><b>–</b><small>/12</small></div></div></div>'+
    '<div class="vrow r4"><div class="vtl t-st"><span>STEIGUNG<i>'+I2.slope+'</i></span><div class="vn2"><b>0</b><small>%</small></div></div><div class="vtl t-h"><span>HÖHE<i>'+I2.mtn+'</i></span><div class="vn2"><b>0</b><small>m</small></div></div></div>'+
    '<div class="vtl t-s"><div class="sl"><span>STRECKE</span><em>0 von 0 km</em></div><div class="vbar"><u></u></div></div>'+
    '<div class="vdirt"><i class="vm"></i><i class="vm2"></i><i class="vwd"></i></div></div><i class="vgr"></i></div>';
  const q2=k=>v2.querySelector(k);vit2El=v2;
  q2('.vgr').style.backgroundImage=GRAINS[2];
  v2.querySelector('.ic-eb').onclick=e=>{e.stopPropagation();toggleEbike();};
  TW2={kmh:q2('.t-kmh b'),w:q2('.t-w b'),gr:q2('.t-st b'),alt:q2('.t-h b'),t:q2('.t-zt b'),d:q2('.t-s em'),bar:q2('.t-s .vbar u'),eb:q2('.ic-eb'),tr:q2('.ic-tr'),ck:q2('.ic-ck'),gg:q2('.t-g b'),dm:q2('.vm'),dm2:q2('.vm2'),dw:q2('.vwd')};
  setInterval(()=>{TW2.dm.style.opacity=Math.min(0.5,CKBD*0.6).toFixed(2);TW2.dm2.style.opacity=Math.min(0.4,Math.max(0,(CKBD-0.55)*1.5)).toFixed(2);TW2.dw.style.opacity=Math.min(0.55,CKWET*0.6).toFixed(2);},500);
}
window.__dbg={get BE(){return {e:bumpE(),n:BUMPS.length,km:N*SEG/1000,g:bumpGain()};},get PXZ(){return {ANL:ANL,PX:PX,PZ:PZ,SEG:SEG,GR:GR,SURF:SURF};},get REC(){return REC;},showSummary:showSummary,get LIFTS(){return LIFTS;},get WL(){return WL;},updateWildlife:updateWildlife,wlSpawnAt:wlSpawnAt,forestD:forestD,splash:splashDrops,PUDH:PUDH,AUDIO:AUDIO,renderer:renderer,scene:scene,SHK:SHK,BUMPS:BUMPS,gnd:gnd,HS:HS,PX:PX,PZ:PZ,HW:HW,KV:KV,ROUTE:true,SURF:SURF,cam:camera,groundY:groundY,TABS:TABS,tabH:tabH,get st(){return st;},set pos(v){st.pos=v;camInit=false;},N:N,TOTAL:TOTAL,SEC:SEC,PY:PY,GR:GR,forestD:forestD,lu:(k,x,z)=>LU?lu(LU[k],x,z):-1};
if(SAVED)menu('Weiterfahren bei '+(SAVED.pos/1000).toFixed(2).replace('.',',')+' km','');else menu('Start');
if(location.hash==='#go'&&!PAYWALL)start();
if(PAYWALL)showUnlock(PAYWALL);
{   // Aufwaermen: alles einmal zeichnen (Geometrien, Texturen, Shader hochladen), solange der Ladebildschirm steht - sonst werden Baeume, Boden und Texturen waehrend der Fahrt nach und nach nachgeladen und blenden sichtbar ein
  try{if(!IOSX&&!window.matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)>=600&&!(navigator.deviceMemory&&navigator.deviceMemory<8)){await BOOT('Bild wird aufgebaut',98);   // nur grosse Rechner: auf Handys/Tablets wuerde das Vorzeichnen den Speicher sprengen
    const sv=[];scene.traverse(o=>{if(o.isLight)return;sv.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
    {const cp=camera.position;TILES.forEach(T=>{const dx=T.x-cp.x,dz=T.z-cp.z;T.m.visible=dx*dx+dz*dz<700*700;});}   // Baum-/Buschkacheln nur im Umkreis, nicht die ganze Strecke
    try{renderer.render(scene,camera);}finally{sv.forEach(a=>{a[0].visible=a[1];a[0].frustumCulled=a[2];});}
    updateTiles(camera.position);}}catch(e){}
}
requestAnimationFrame(loop);
requestAnimationFrame(()=>{const b=document.getElementById('boot');if(b){b.classList.add('off');setTimeout(()=>b.remove(),700);}});

// Vollbild: Mauszeiger verschwindet nach 2,5 s Ruhe und kommt bei jeder Mausbewegung oder jedem Klick wieder
{let ct=0;const show=()=>{document.body.classList.remove('nocur');clearTimeout(ct);if(isFS())ct=setTimeout(()=>{if(isFS())document.body.classList.add('nocur');},2500);};
 ['mousemove','mousedown','wheel','touchstart'].forEach(ev=>document.addEventListener(ev,show,{passive:true}));
 ['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,show));}

// Nach dem Neuladen: zuletzt gekoppelten Trainer und Click automatisch wieder verbinden (ohne Auswahlfenster, wenn der Browser es erlaubt)
function releaseBle(){   // Funkverbindungen vor dem Neuladen/Verlassen sauber trennen (sonst haelt der Trainer die alte Verbindung noch einige Sekunden und ist fuer die neue Seite unsichtbar)
  try{if(trainer.dev&&trainer.dev.gatt&&trainer.dev.gatt.connected)trainer.dev.gatt.disconnect();}catch(_){}
  try{click.devs.forEach(d=>{try{d.dev.gatt.disconnect();}catch(_){}});}catch(_){}
  try{if(hrm.dev&&hrm.dev.gatt&&hrm.dev.gatt.connected)hrm.dev.gatt.disconnect();}catch(_){}
}
addEventListener('pagehide',e=>{try{sessionStorage.setItem('miworu_ph',JSON.stringify({t:Date.now(),p:!!e.persisted,tr:!!trainer.connected,ck:click.devs.length}));}catch(_){}if(!e.persisted)releaseBle();});
try{const o=JSON.parse(sessionStorage.getItem('miworu_ph')||'null');if(o)DIAG.add('SEITE NEU GELADEN: vorige Seite verlassen vor '+Math.round((Date.now()-o.t)/1000)+' s (Trainer war '+(o.tr?'verbunden':'nicht verbunden')+', Click-Haelften '+o.ck+')');sessionStorage.removeItem('miworu_ph');}catch(_){}
document.addEventListener('visibilitychange',()=>DIAG.add('Seite '+(document.hidden?'verborgen':'sichtbar')));
{let bleBusy=false;   // Trainer/Click nach Neuladen oder Abbruch immer wieder still verbinden (statt nur einmal 1,5 s nach dem Laden): direkt nach dem Reload sendet das Geraet oft noch nicht wieder
 let bleTry=0,bleWas=false;   // hoechstens 8 stille Versuche, danach Ruhe (staendiges Funk-Suchen kostet Leistung); nach einem Abriss gibt es wieder 8
 const bleKeep=async()=>{if(bleBusy||document.hidden)return;const now=trainer.connected||click.devs.length>0;if(now)bleWas=true;else if(bleWas){bleWas=false;bleTry=0;}if(now&&(trainer.connected||!localStorage.getItem('miworu_trn_id'))&&(click.devs.length||!localStorage.getItem('miworu_clk_ids')))return;if(bleTry>=14)return;bleTry++;bleBusy=true;try{
   if(!trainer.connected&&localStorage.getItem('miworu_trn_id'))await trainer.reconnect();
   if(!click.devs.length&&localStorage.getItem('miworu_clk_ids'))await click.reconnect();
 }catch(_){}bleBusy=false;};
 setTimeout(bleKeep,800);setInterval(bleKeep,4000);}
if(!(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)))setTimeout(()=>{hrm.reconnect();},9000);   // am iPad (Bluefy) kein stilles Wiederverbinden des Gurts: dort per Knopf koppeln   // Brustgurt erst nach Trainer und Click verbinden, damit sich die Bluetooth-Suchen nicht gegenseitig stoeren

// E-Bike-Schalter auch in der oberen Leiste (neben Nightride): Kopie des Nightride-Knopfes, wird nach jedem Neuaufbau der Leiste ergaenzt
{const one=(act,key,text,on)=>{   // Knopf als Kopie des Nightride-Knopfes anlegen bzw. Beschriftung aktualisieren
   const src=hintEl.querySelector('[data-act="l"]');if(!src)return;
   let b=hintEl.querySelector('[data-act="'+act+'"]');
   if(!b){b=src.cloneNode(true);b.style.display='';b.setAttribute('data-act',act);hintEl.querySelector('[data-act="'+(act==='t'?'l':'e')+'"]')?.after(b);if(!b.parentNode)src.after(b);}
   const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),tn=[];while(w.nextNode())if(w.currentNode.nodeValue.trim())tn.push(w.currentNode);
   if(tn.length>=2){if(tn[0].nodeValue!==key)tn[0].nodeValue=key;if(tn[1].nodeValue!==text)tn[1].nodeValue=text;}
   else if(tn.length===1){const v=key+' '+text;if(tn[0].nodeValue!==v)tn[0].nodeValue=v;}
   b.classList.toggle('on',!!on);
 };
 const diffOne=()=>{   // Schwierigkeit: vier Knoepfe zu einem zusammenfassen, der beim Klick durchschaltet (wie Grafik)
   ['d1','d3','d4'].forEach(a=>{const x=hintEl.querySelector('[data-act="'+a+'"]');if(x&&x.style.display!=='none')x.style.display='none';});
   const b=hintEl.querySelector('[data-act="d2"]');if(!b)return;
   const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),tn=[];while(w.nextNode())if(w.currentNode.nodeValue.trim())tn.push(w.currentNode);
   const key='S',text='Stufe '+DIFFN[diff];
   if(tn.length>=2){if(tn[0].nodeValue!==key)tn[0].nodeValue=key;if(tn[1].nodeValue!==text)tn[1].nodeValue=text;}
   else if(tn.length===1){const v=key+' '+text;if(tn[0].nodeValue!==v)tn[0].nodeValue=v;}
   b.classList.add('on');
 };
 hintEl.addEventListener('click',e=>{if(e.target.closest('[data-act="d2"]')){e.stopPropagation();setDiff(diff%4+1);diffOne();}},true);
 const ensure=()=>{one('e','E','E-Bike '+EBN[EBM],EBIKE);one('t','T','Zeit '+(TODN[TODM]||''),false);diffOne();};
 new MutationObserver(ensure).observe(hintEl,{childList:true,subtree:true,characterData:true});
 hintEl.addEventListener('click',e=>{if(e.target.closest('[data-act="e"]')){toggleEbike();ensure();}else if(e.target.closest('[data-act="t"]')){todSet((TODM+1)%6);toastMsg('Tageszeit: '+TODN[TODM]);ensure();}});
 ensure();window.__ensureEbHint=ensure;setInterval(ensure,1000);}

// Uebersetzung (Taste G) auch in der oberen Leiste: Knopf wird nach jedem Neuaufbau der Leiste ergaenzt
{const ensureRat=()=>{const src=hintEl.querySelector('[data-act="l"]');if(!src)return;
   let b=hintEl.querySelector('[data-act="rat"]');
   if(!b){b=src.cloneNode(false);b.setAttribute('data-act','rat');b.classList.remove('on');b.title='Übersetzung umschalten (G): Rennrad-Ritzelpaket auf Berg umrechnen';(hintEl.querySelector('[data-act="e"]')||src).after(b);}
   const html='<b>G</b>Übersetzung '+RATN[RAT];if(b.innerHTML!==html)b.innerHTML=html;b.classList.toggle('on',RAT>0);};
 hintEl.addEventListener('click',e=>{if(e.target.closest('[data-act="rat"]')){e.stopPropagation();e.preventDefault();cycleRat();}},true);
 new MutationObserver(ensureRat).observe(hintEl,{childList:true});ensureRat();window.__ensureRat=ensureRat;setInterval(ensureRat,1000);}

// Fotomodus: Kamera-Symbol in der oberen Leiste (Taste K, oder Link mit ?foto=1). Blendet die ganze Oberflaeche aus, das Bild laeuft weiter;
// Screenshot macht man dann selbst (Mac: Cmd+Shift+4, Aufnahme Cmd+Shift+5). Beenden: Esc, K oder kleines Kamera-Symbol unten rechts.
{const CAM='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/></svg>';
 const st=document.createElement('style');st.textContent='body.foto #hudbox{display:none!important}body.foto #fsx{display:none!important}#fotoX{position:fixed;right:14px;bottom:14px;z-index:60;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.35);color:#fff;display:none;align-items:center;justify-content:center;opacity:.18;cursor:pointer;transition:opacity .25s}body.foto #fotoX{display:flex}#fotoX:hover,#fotoX:focus{opacity:.9}body.foto{cursor:default}[data-act="foto"]{display:inline-flex!important;align-items:center;justify-content:center;padding-left:9px!important;padding-right:9px!important}';document.head.appendChild(st);
 const X=document.createElement('button');X.id='fotoX';X.type='button';X.title='Fotomodus beenden (Esc)';X.setAttribute('aria-label','Fotomodus beenden');X.innerHTML=CAM;document.body.appendChild(X);
 const set=on=>{document.body.classList.toggle('foto',!!on);};
 const tog=()=>set(!document.body.classList.contains('foto'));
 X.addEventListener('click',e=>{e.stopPropagation();set(false);});
 hintEl.addEventListener('click',e=>{if(e.target.closest('[data-act="foto"]')){e.stopPropagation();e.preventDefault();set(true);}},true);
 const ensureCam=()=>{const src=hintEl.querySelector('[data-act="l"]');if(!src||hintEl.querySelector('[data-act="foto"]'))return;
   const b=src.cloneNode(false);b.setAttribute('data-act','foto');b.classList.remove('on');b.title='Fotomodus (K): Oberfläche ausblenden';b.setAttribute('aria-label','Fotomodus');b.innerHTML=CAM;hintEl.appendChild(b);};
 new MutationObserver(ensureCam).observe(hintEl,{childList:true});ensureCam();setInterval(ensureCam,1000);
 window.addEventListener('keydown',e=>{
   if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName))return;
   if(e.key==='k'||e.key==='K'){e.stopImmediatePropagation();tog();}
   else if(e.key==='Escape'&&document.body.classList.contains('foto')){e.stopImmediatePropagation();set(false);}
 },true);
 try{if(/[?&]foto=1/.test(location.search))set(true);}catch(e){}
}
