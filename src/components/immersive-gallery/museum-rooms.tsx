import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ArtworkFrame, MuseumRestArea } from './gallery-scene';
import { ROOM_WIDTH, type MuseumLayout } from './museum-layout';

const wall = '#eee4d6';
const trim = '#b39a71';

export default function MuseumRooms({ layout, selected, onSelect, onReady }: {
  layout: MuseumLayout; selected: number; onSelect: (index: number) => void; onReady: () => void;
}) {
  useEffect(onReady, [onReady]);
  const floor = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
      const left = x * 72 + (y % 2 ? 36 : 0);
      ctx.fillStyle = ['#9d7753','#a98460','#b89169','#8f6949'][(x + y * 3 + 4) % 4];
      ctx.fillRect(left,y * 32,72,32);
      ctx.strokeStyle = '#4c362a55';
      ctx.strokeRect(left,y * 32,72,32);
      for (let n = 0; n < 11; n++) {
        ctx.strokeStyle = n % 2 ? '#eac09735' : '#4c362a28';
        ctx.beginPath();
        ctx.moveTo(left,y*32+n*3);
        ctx.bezierCurveTo(left+20,y*32+n*3+2,left+47,y*32+n*3-2,left+72,y*32+n*3);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3,3);
    return texture;
  }, []);
  useEffect(() => () => floor.dispose(), [floor]);

  return <>
    <color attach="background" args={['#463a2e']}/>
    <hemisphereLight args={['#fff2dd','#a28768',1.7]}/>
    <ambientLight color="#ffefdb" intensity={.8}/>
    {layout.rooms.map((room,i) => {
      const length = room.front - room.back;
      const center = (room.front + room.back) / 2;
      const height = room.name === 'Heritage Hall' ? 4.2 : room.name === 'Art Studio' ? 3.95 : 3.65;
      const green = room.name === 'Heritage Hall' ? '#344a39' : wall;
      return <group key={room.front}>
        <mesh position={[0,0,center]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[ROOM_WIDTH,length]}/><meshStandardMaterial map={floor} roughness={.83}/></mesh>
        <Box size={[ROOM_WIDTH,.13,length]} at={[0,height,center]} color="#e3d6c4"/>
        {[-1,1].map(side => <group key={side}>
          <Box size={[.22,height,length]} at={[side*5.49,height/2,center]} color={side < 0 ? green : wall}/>
          <Box size={[.08,.16,length]} at={[side*5.34,.08,center]} color="#68513d"/>
          <Box size={[.11,.10,length]} at={[side*5.32,height-.12,center]} color="#cbbba4"/>
          <Box size={[.06,.05,length*.72]} at={[side*3.7,height-.16,center]} color="#6e5740"/>
          {[-.25,.25].map(offset => <mesh key={offset} position={[side*3.7,height-.27,center+offset*length]}><cylinderGeometry args={[.07,.09,.17,12]}/><meshStandardMaterial color="#a18058" emissive="#d2a46c" emissiveIntensity={.23}/></mesh>)}
        </group>)}
        {i > 0 && <Portal x={room.opening} z={room.front} height={height} green={i % 2 === 1}/>}
      </group>;
    })}
    <Box size={[ROOM_WIDTH,4.2,.24]} at={[0,2.1,8]} color="#344a39"/>
    <Box size={[ROOM_WIDTH,4.2,.24]} at={[0,2.1,layout.rooms.at(-1)!.back]} color="#344a39"/>
    <MuseumRestArea side={-1} z={6.35}/>
    {layout.stops.map(({ art, index, side, x, z }) => <ArtworkFrame key={art.id} art={art} index={index} mount={{side,x,z}}
      simplified highlighted={selected===index} illuminated={selected===index} showHotspot={false} onSelect={() => onSelect(index)}/>)}
    {layout.stops.filter(stop => stop.index === selected).map(stop => <ArtworkLight key={stop.index} x={stop.x} z={stop.z}/>)}
  </>;
}

function ArtworkLight({x,z}: {x:number;z:number}) {
  const target = useMemo(() => new THREE.Object3D(), []);
  return <><primitive object={target} position={[x,1.8,z]}/><spotLight target={target} position={[x*.67,3.4,z]} angle={.52} penumbra={1} intensity={13} distance={5} color="#ffe8c9"/></>;
}

function Box({ size, at, color }: {size:[number,number,number];at:[number,number,number];color:string}) {
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.9}/></mesh>;
}

function Portal({x,z,height,green}: {x:number;z:number;height:number;green:boolean}) {
  const color = green ? '#344a39' : '#d7c9b5';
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
    <Box size={[5.4+x-radius,height,.42]} at={[(-5.4-x-radius)/2,height/2,0]} color={color}/>
    <Box size={[5.4-x-radius,height,.42]} at={[(5.4-x+radius)/2,height/2,0]} color={color}/>
    <mesh position={[0,0,-.21]}><extrudeGeometry args={[profile,{depth:.42,bevelEnabled:false,curveSegments:24}]}/><meshStandardMaterial color={color} roughness={.85}/></mesh>
    <mesh position={[0,spring,.227]}><torusGeometry args={[radius,.033,7,40,Math.PI]}/><meshStandardMaterial color={trim} metalness={.23} roughness={.67}/></mesh>
    {[-1,1].map(side => <Box key={side} size={[.05,spring,.06]} at={[side*radius,spring/2,.226]} color={trim}/>)}
  </group>;
}
