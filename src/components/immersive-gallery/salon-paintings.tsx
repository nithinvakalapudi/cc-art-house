import { useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import { PlaneGeometry, Quaternion, SRGBColorSpace, TextureLoader, Vector3 } from 'three';

import type { MuseumLayout } from './museum-layout';

const xEdges = [0, 418, 835, 1254];
const yEdges = [0, 388, 805, 1254];
const display = [
  { tile: 0, x: -2.92, z: -4.88, y: 1.91, width: 1.31 },
  { tile: 2, x: 2.92, z: -4.88, y: 1.91, width: 1.31 },
  { tile: 1, x: -2.9, z: -12.92, y: 1.72, width: 1.58 },
  { tile: 5, x: 2.9, z: -12.92, y: 1.72, width: 1.58 },
  { tile: 6, x: -2.92, z: -20.91, y: 1.7, width: 1.53 },
  { tile: 7, x: 2.92, z: -20.91, y: 1.7, width: 1.53 },
  { tile: 4, x: -2.53, z: -29.04, y: 1.91, width: 1.24 },
  { tile: 3, x: 2.52, z: -29.04, y: 1.96, width: 1.22 },
  { tile: 8, x: 2.52, z: -29.04, y: .76, width: .76 },
];

class SalonTextureLoader extends TextureLoader {
  load(...args: Parameters<TextureLoader['load']>) {
    const texture = super.load(...args);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
}

export default function SalonPaintings() {
  const atlas = useLoader(SalonTextureLoader, '/museum/exhibition-review-v2/salon.webp');
  const paintings = useMemo(() => display.map(({ tile, width, ...position }) => {
    const col = tile % 3, row = Math.floor(tile / 3);
    const left = xEdges[col] + 3, right = xEdges[col + 1] - 3;
    const top = yEdges[row] + 3, bottom = yEdges[row + 1] - 3;
    const height = width * (bottom - top) / (right - left);
    const geometry = new PlaneGeometry(width, height);
    const uv = geometry.getAttribute('uv');
    uv.setXY(0, left / 1254, 1 - top / 1254);
    uv.setXY(1, right / 1254, 1 - top / 1254);
    uv.setXY(2, left / 1254, 1 - bottom / 1254);
    uv.setXY(3, right / 1254, 1 - bottom / 1254);
    return { tile, width, height, geometry, ...position };
  }), []);

  return <group name="Salon exhibition paintings">
    {paintings.map(({ tile, x, y, z, width, height, geometry }) => <group key={tile} position={[x,y,z]}>
      <mesh position-z={.006}>
        <planeGeometry args={[width + .20,height + .20]}/>
        <meshBasicMaterial color="#20170f" transparent opacity={.18} depthWrite={false}/>
      </mesh>
      <mesh position-z={.018}>
        <boxGeometry args={[width + .158,height + .158,.064]}/>
        <meshStandardMaterial color="#422718" roughness={.64}/>
      </mesh>
      <mesh position-z={.051}>
        <boxGeometry args={[width + .106,height + .106,.015]}/>
        <meshStandardMaterial color="#ad9065" metalness={.28} roughness={.48}/>
      </mesh>
      <mesh position-z={.061}>
        <boxGeometry args={[width + .086,height + .086,.012]}/>
        <meshStandardMaterial color="#efe6d4" roughness={.87}/>
      </mesh>
      <mesh position-z={.069} geometry={geometry}>
        <meshBasicMaterial map={atlas} toneMapped={false}/>
      </mesh>
      <mesh position={[0,height / 2 + .15,.095]}>
        <boxGeometry args={[.44,.026,.074]}/>
        <meshStandardMaterial color="#856742" metalness={.4} roughness={.51}/>
      </mesh>
      <mesh position={[0,height / 2 + .136,.098]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[.38,.045]}/>
        <meshBasicMaterial color="#ffebcb"/>
      </mesh>
    </group>)}
  </group>;
}

export function BotanicalPaintings({ slots }: { slots: MuseumLayout['slots'] }) {
  const atlas = useLoader(SalonTextureLoader, '/museum/exhibition-review-v2/botanical.webp');
  const works = useMemo(() => (slots ?? []).filter(slot => slot.index < 0)
    .sort((a,b) => Number(b.name.includes('Lobby')) - Number(a.name.includes('Lobby')))
    .slice(0, 6).map((slot, tile) => {
      const size = Math.min(...slot.size) * .89;
      const plane = new PlaneGeometry(size, size);
      const uv = plane.getAttribute('uv');
      const left = (tile % 3 * 512 + 4) / 1536, right = left + 504 / 1536;
      const top = 1 - (Math.floor(tile / 3) * 512 + 4) / 1024, bottom = top - 504 / 1024;
      uv.setXY(0,left,top); uv.setXY(1,right,top); uv.setXY(2,left,bottom); uv.setXY(3,right,bottom);
      const normal = new Vector3().fromArray(slot.normal);
      return { name: slot.name, plane, size, position: new Vector3().fromArray(slot.center).addScaledVector(normal, .028).add(slot.name.includes("Lobby_01") ? new Vector3(0,-.08,-1.35) : new Vector3()),
        rotation: new Quaternion().setFromUnitVectors(new Vector3(0,0,1), normal) };
    }), [slots]);
  return <group>{works.map(({ name, plane, size, position, rotation }) =>
    <group key={name} position={position} quaternion={rotation}>
      <mesh><boxGeometry args={[size+.13,size+.13,.04]}/><meshStandardMaterial color="#422718" roughness={.64}/></mesh>
      <mesh position-z={.022}><boxGeometry args={[size+.085,size+.085,.009]}/><meshStandardMaterial color="#eee2cd" roughness={.8}/></mesh>
      <mesh position-z={.029} geometry={plane}><meshBasicMaterial map={atlas} toneMapped={false}/></mesh>
    </group>)}</group>;
}
