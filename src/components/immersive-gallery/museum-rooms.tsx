import { useThree } from '@react-three/fiber';
import { architecturalBox, useMuseumMaterials } from './museum-materials';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ArtworkFrame, MuseumRestArea } from './gallery-scene';
import { LOBBY_SEATING, ROOM_WIDTH, type MuseumLayout } from './museum-layout';


export default function MuseumRooms({ layout, selected, onSelect, onReady, low, high }: {
  layout: MuseumLayout; selected: number; onSelect: (index: number) => void; onReady: () => void; low: boolean; high: boolean;
}) {
  useEffect(onReady, [onReady]);
  const invalidate = useThree(state => state.invalidate);
  const materials = useMuseumMaterials(low, high, invalidate);

  return <>
    <color attach="background" args={['#463a2e']}/>
    <hemisphereLight args={['#fff7e9','#9a8064',.81]}/>
    <ambientLight color="#ffefdb" intensity={.44}/>
    <directionalLight position={[-3, 4, 6]} color="#fff5e7" intensity={.63}/>
    {layout.rooms.map((room,i) => {
      const length = room.front - room.back;
      const center = (room.front + room.back) / 2;
      const height = room.name === 'Heritage Hall' ? 4.2 : room.name === 'Art Studio' ? 3.95 : 3.65;
      return <group key={room.front}>
        <Box size={[ROOM_WIDTH,.08,length]} at={[0,-.04,center]} material={materials.oak} period={3.2} offset={room.front}/>
        <Box size={[ROOM_WIDTH,.13,length]} at={[0,height,center]} material={materials.ivory}/>
        {[-1,1].map(side => <group key={side}>
          <Box size={[.22,height,length]} at={[side*5.49,height/2,center]} material={side < 0 && room.name === 'Heritage Hall' ? materials.olive : materials.ivory}/>
          <Box size={[.08,.16,length]} at={[side*5.34,.08,center]} material={materials.stone}/>
          <Box size={[.11,.10,length]} at={[side*5.32,height-.12,center]} material={materials.ivory}/>
          <Box size={[.14,.10,length]} at={[side*5.31,.98,center]} material={materials.stone}/>
          <Box size={[.12,.025,length]} at={[side*5.29,1.04,center]} color="#ad9063"/>
          <Box size={[.16,.12,length]} at={[side*5.31,height-.24,center]} material={materials.stone}/>
          {Array.from({ length: Math.ceil(length / 2.5) }, (_, bay) => {
            const count = Math.ceil(length / 2.5);
            const span = length / count;
            const panel = room.front - span * (bay + .5);
            return <group key={bay}>
              {[.24,.77].map(y => <Box key={y} size={[.035,.035,span-.28]} at={[side*5.35,y,panel]} material={materials.stone}/>)}
              {[-1,1].map(edge => <Box key={edge} size={[.035,.56,.035]} at={[side*5.35,.505,panel+edge*(span-.28)/2]} material={materials.stone}/>)}
            </group>;
          })}
          <Box size={[.06,.05,length*.72]} at={[side*3.7,height-.16,center]} color="#6e5740"/>
          {[-.25,.25].map(offset => <mesh key={offset} position={[side*3.7,height-.27,center+offset*length]}><cylinderGeometry args={[.07,.09,.17,12]}/><meshStandardMaterial color="#a18058" emissive="#d2a46c" emissiveIntensity={.23}/></mesh>)}
        </group>)}
        {i > 0 && <Portal x={room.opening} z={room.front} height={4.24} arched={i === 1 || room.name === 'Memory Room'} plaster={materials.ivory} stone={materials.stone}/>}
      </group>;
    })}
    <Box size={[ROOM_WIDTH,4.2,.24]} at={[0,2.1,8]} color="#344a39"/>
    <Box size={[ROOM_WIDTH,4.2,.24]} at={[0,2.1,layout.rooms.at(-1)!.back]} color="#344a39"/>
    <MuseumRestArea {...LOBBY_SEATING}/>
    {layout.stops.map(({ art, index, side, x, z }) => <ArtworkFrame key={art.id} art={art} index={index} mount={{side,x,z}}
      originalTexture={high && selected === index} simplified highlighted={selected===index} illuminated={selected===index} showHotspot={false} onSelect={() => onSelect(index)}/>)}
    {layout.stops.filter(stop => stop.index === selected || (!low && Math.abs(stop.index - selected) === 1)).map(stop => <ArtworkLight key={stop.index} x={stop.x} z={stop.z} shadow={high && stop.index === selected}/>)}
  </>;
}

function ArtworkLight({x,z,shadow}: {x:number;z:number;shadow:boolean}) {
  const target = useMemo(() => new THREE.Object3D(), []);
  return <><primitive object={target} position={[x,1.8,z]}/><spotLight target={target} position={[x*.67,3.4,z]} angle={.58} penumbra={.94} intensity={24} distance={7} color="#fff0dd" castShadow={shadow} shadow-mapSize={[1024,1024]} shadow-bias={-.00035} shadow-normalBias={.025}/></>;
}

function Box({ size, at, color, material, period = 2, offset = 0 }: {size:[number,number,number];at:[number,number,number];color?:string;material?:THREE.Material;period?:number;offset?:number}) {
  const [w, h, d] = size;
  const geometry = useMemo(() => architecturalBox(w, h, d, period, offset), [w, h, d, period, offset]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh receiveShadow position={at} geometry={geometry} material={material}>
    {!material && <meshStandardMaterial color={color} roughness={.85}/>}
  </mesh>;
}

function Portal({ x,z,height,arched,plaster,stone }: {
  x:number; z:number; height:number; arched:boolean; plaster:THREE.Material; stone:THREE.Material;
}) {
  const radius = 1.55;
  const spring = 2.05;
  const profile = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-radius,spring);
    shape.lineTo(-radius,height);
    shape.lineTo(radius,height);
    shape.lineTo(radius,spring);
    shape.absarc(0,spring,radius,0,Math.PI,false);
    return shape;
  }, [height]);
  return <group position={[x,0,z]}>
    <Box size={[5.4+x-radius,height,.52]} at={[(-5.4-x-radius)/2,height/2,0]} material={plaster}/>
    <Box size={[5.4-x-radius,height,.52]} at={[(5.4-x+radius)/2,height/2,0]} material={plaster}/>
    {arched ? <mesh position={[0,0,-.24]} material={plaster}>
      <extrudeGeometry args={[profile,{depth:.48,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2,curveSegments:56}]}/>
    </mesh> : <Box size={[3.1,height-2.8,.52]} at={[0,(height+2.8)/2,0]} material={plaster}/>}
    {[-1,1].map(side => <Box key={side} size={[.035,arched ? spring : 2.8,.49]}
      at={[side*radius,(arched ? spring : 2.8)/2,0]} material={stone}/>)}
    {[-1,1].map(side => <Box key={'reveal'+side} size={[.12,arched ? spring : 2.8,.12]}
      at={[side*(radius+.08),(arched ? spring : 2.8)/2,.27]} material={stone}/>)}
    <Box size={[3.1,.018,.58]} at={[0,.009,0]} material={stone}/>
  </group>;
}
