// Das Reh-Modell (Tripo) steht von Haus aus in einer Schrittpose: ein Vorderbein angehoben, Hinterbeine gespreizt (wirkt wie gebrochene X-Beine).
// Hier werden die Beinketten einmal beim Aufbau senkrecht nach unten ausgerichtet; die Lauf-Animation setzt darauf auf.
import * as THREE from 'three';

const _p=new THREE.Vector3(),_c=new THREE.Vector3(),_d=new THREE.Vector3(),DOWN=new THREE.Vector3(0,-1,0);
const _q=new THREE.Quaternion(),_pq=new THREE.Quaternion(),_dq=new THREE.Quaternion();

// root: Wurzelobjekt mit dem Modell (Weltmatrizen muessen aktuell sein), names: Namen der ersten Knochen je Bein
export function straightenLegs(root,names,opts){
  const o=opts||{};
  names.forEach(n=>{
    let b=root.getObjectByName(n);if(!b)return;
    const chain=[];while(b){chain.push(b);b=b.children.find(c=>c.isBone);}
    let lastDelta=null;
    for(let i=0;i<chain.length;i++){
      const bn=chain[i];root.updateMatrixWorld(true);
      bn.getWorldQuaternion(_q);
      if(i<chain.length-1){
        bn.getWorldPosition(_p);chain[i+1].getWorldPosition(_c);_d.copy(_c).sub(_p).normalize();
        // optional: Oberschenkel/Hinterlauf leicht nach vorn/hinten geneigt (Winkel in rad je Segment)
        const t=(o.tilt&&o.tilt[i])||0;const tgt=DOWN.clone();if(t){tgt.applyAxisAngle(new THREE.Vector3(1,0,0),t);}
        _dq.setFromUnitVectors(_d,tgt);lastDelta=_dq.clone();
      }else if(lastDelta){_dq.copy(lastDelta);}
      else continue;
      const nw=_dq.clone().multiply(_q);
      if(bn.parent){bn.parent.getWorldQuaternion(_pq);_pq.invert();bn.quaternion.copy(_pq.multiply(nw));}
      else bn.quaternion.copy(nw);
    }
  });
  root.updateMatrixWorld(true);
}
