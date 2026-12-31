import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, DoubleSide, LatheGeometry, Vector2, Vector3, QuadraticBezierCurve3 } from 'three';

const benches = [
  [-3.34, 1.63, Math.PI / 2], [-2.32, -10.4, Math.PI / 2],
  [2.94, -17.22, Math.PI / 2], [-2.94, -25.22, Math.PI / 2],
];
const planters = [[-3.5,-4.45], [3.51,-4.45], [-3.55,3.95], [-3.56,-19.95], [3.55,-27.9]];

function GalleryBench({ x, z, rotation }: { x: number; z: number; rotation: number }) {
  return <group position={[x,0,z]} rotation-y={rotation}>
    <mesh rotation-x={-Math.PI/2} position-y={.004} scale={[1,.43,1]}>
      <circleGeometry args={[1.02,32]}/><meshBasicMaterial color="#30241d" transparent opacity={.12} depthWrite={false}/>
    </mesh>
    <RoundedBox args={[1.86,.10,.59]} radius={.045} smoothness={3} position-y={.39}>
      <meshStandardMaterial color="#583921" roughness={.61}/>
    </RoundedBox>
    <RoundedBox args={[1.77,.114,.536]} radius={.049} smoothness={3} position-y={.489}>
      <meshStandardMaterial color="#71453b" roughness={.91}/>
    </RoundedBox>
    {Array.from({length:9},(_,i) => <RoundedBox key={i} args={[.18,.041,.47]} radius={.019} smoothness={2} position={[(i-4)*.185,.548,0]}>
      <meshStandardMaterial color="#805247" roughness={.92}/>
    </RoundedBox>)}
    {[-.24,.24].map(z => <mesh key={z} position={[0,.492,z]} rotation-z={Math.PI/2}>
      <cylinderGeometry args={[.008,.008,1.63,8]}/><meshStandardMaterial color="#aa7763" roughness={.84}/>
    </mesh>)}
    {[-.68,.68].flatMap(x => [-.203,.203].map(z => <group key={x+'/'+z} position={[x,0,z]}>
      <mesh position-y={.205}><cylinderGeometry args={[.058,.033,.31,12]}/><meshStandardMaterial color="#4c3121" roughness={.65}/></mesh>
      <mesh position-y={.033}><cylinderGeometry args={[.034,.029,.061,12]}/><meshStandardMaterial color="#9a7a4c" metalness={.55} roughness={.41}/></mesh>
    </group>))}
  </group>;
}

function Plant({ x, z, variant }: { x: number; z: number; variant: number }) {
  const leaves = useMemo(() => {
    const positions: number[] = [], colors: number[] = [];
    for(let i=0;i<16;i++) {
      const angle = i*2.39996+variant*.7;
      const reach = .28+(i%6)*.053, rise = .63+(i%7)*.095;
      const color = [[.10,.19,.06],[.15,.25,.072],[.19,.30,.085]][(i+variant)%3];
      const rows = [];
      for(let k=0;k<=10;k++) {
        const t=k/10, r=reach*t, y=.52+rise*(1.53*t-.64*t*t);
        const w=(.079+(i%3)*.017)*Math.sin(Math.PI*t)**.82;
        rows.push([-1,0,1].map(side => [
          Math.cos(angle)*r-Math.sin(angle)*w*side,
          y + (side===0?.018*Math.sin(Math.PI*t):0),
          Math.sin(angle)*r+Math.cos(angle)*w*side,
        ]));
      }
      for(let k=0;k<10;k++) for(let side=0;side<2;side++) {
        for(const [a,b] of [[k,side],[k+1,side],[k+1,side+1],[k,side],[k+1,side+1],[k,side+1]]) {
          positions.push(...rows[a][b]);colors.push(...color.map(c=>c*(b===1?1.12:1)));
        }
      }
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return g;
  },[variant]);
  const urn=useMemo(()=>new LatheGeometry([[0,0],[.19,0],[.216,.043],[.246,.19],[.25,.44],[.234,.52],[.244,.54],[.226,.56],[.211,.52],[0,.52]].map(([x,y])=>new Vector2(x,y)),32),[]);
  return <group position={[x,0,z]}>
    <mesh rotation-x={-Math.PI/2} position-y={.004}><circleGeometry args={[.33,24]}/><meshBasicMaterial color="#2e251c" transparent opacity={.14} depthWrite={false}/></mesh>
    <mesh geometry={urn}><meshStandardMaterial color={variant%2?'#956e56':'#b0905b'} metalness={variant%2?.08:.55} roughness={.57}/></mesh>
    <mesh geometry={leaves}><meshStandardMaterial vertexColors side={DoubleSide} roughness={.77}/></mesh>
    {(variant === 0 || variant === 2) && <OrchidSprays variant={variant}/>}
  </group>;
}

function OrchidSprays({ variant }: { variant: number }) {
  const stems = useMemo(() => [-1, 1].map(side => new QuadraticBezierCurve3(
    new Vector3(side*.055,.53,0),
    new Vector3(side*.09,1.72,-.02),
    new Vector3(side*.40,1.44 + side*.12,.11),
  )), []);
  return <group rotation-y={variant === 0 ? -.22 : .56}>
    {stems.map((stem,index) => <group key={index}>
      <mesh><tubeGeometry args={[stem,18,.009,6,false]}/><meshStandardMaterial color="#57643a" roughness={.9}/></mesh>
      {[.54,.69,.84,.98].map((t,i) => <group key={t} position={stem.getPoint(t)} rotation={[.11, (i%2 ? -.35 : .24), (index ? -.22 : .24)+i*.045]}>
        {[0,1,2,3,4].map(petal => <group key={petal} rotation-z={petal*2*Math.PI/5}>
          <mesh position={[0,.059,0]} rotation-x={-.24} scale={[.055,.087,.018]}>
            <sphereGeometry args={[1,12,8]}/><meshStandardMaterial color={index ? '#e7b6ad' : '#f7e5ca'} roughness={.87}/>
          </mesh>
        </group>)}
        <mesh position={[0,-.013,.026]} scale={[.032,.034,.02]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#b58136" roughness={.78}/></mesh>
        <mesh position={[0,.018,.028]} scale={[.021,.024,.016]}><sphereGeometry args={[1,10,7]}/><meshStandardMaterial color="#fff1dc" roughness={.85}/></mesh>
      </group>)}
    </group>)}
  </group>;
}

function DeskFlowers() {
  return <group position={[2.13,1.09,-3.55]}>
    <RoundedBox args={[.24,.26,.24]} radius={.1} smoothness={4} position-y={.13}>
      <meshStandardMaterial color="#d7c7a8" roughness={.66}/>
    </RoundedBox>
    {Array.from({length:9},(_,i)=>{
      const angle=i*2.4,r=.055+(i%3)*.07,y=.42+(i%4)*.058;
      return <group key={i} rotation-y={angle}>
        <mesh position={[r/2,y/2+.09,0]} rotation-z={-.26}>
          <cylinderGeometry args={[.004,.006,y,6]}/><meshStandardMaterial color="#56613d" roughness={.93}/>
        </mesh>
        <group position={[r,y+.09,0]}>{Array.from({length:5},(_,j)=><mesh key={j} rotation-y={j*1.2566}>
          <mesh position={[.019,0,0]} scale={[.028,.011,.015]}><sphereGeometry args={[1,7,5]}/><meshStandardMaterial color="#f3e7cb" roughness={.88}/></mesh>
        </mesh>)}</group>
      </group>;
    })}
  </group>;
}

export default function GalleryFurnishings() {
  return <group name="Gallery furnishings">
    {benches.map(([x,z,rotation])=><GalleryBench key={z} x={x} z={z} rotation={rotation}/>)}
    {planters.map(([x,z],i)=><Plant key={i} x={x} z={z} variant={i}/>)}
    <DeskFlowers/>
    {[-1,1].map(side=><mesh key={side} position={[side*2.9,.003,-.35]}>
      <boxGeometry args={[.018,.003,8.7]}/><meshStandardMaterial color="#af8e5a" metalness={.46} roughness={.51}/>
    </mesh>)}
  </group>;
}

