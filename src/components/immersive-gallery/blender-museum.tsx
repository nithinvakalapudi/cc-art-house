import { Select } from '@react-three/postprocessing';
import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import GalleryFurnishings from './gallery-furnishings';
import type { MuseumLayout } from './museum-layout';

const floorLightMaps = [
  'Oak_lobby_floor', 'Heritage_Hall_floor', 'Art_Studio_floor', 'Memory_Room_floor',
];

export default function BlenderMuseum({ layout, selected, onSelect, onReady, review }: {
  review?: false | 1 | 2;
  layout: MuseumLayout; selected: number; onSelect: (index: number) => void; onReady: () => void;
}) {
  const { scene } = useGLTF(review ? `/museum/exhibition-review-v${review}/interior.glb` : '/museum/final-interior.glb', false, true);
  const model = useMemo(() => {
    const copy = scene.clone(true);
    const finishes = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    const fixtures: THREE.Light[] = [];

    copy.traverse(object => {
      if (object.name.replace(/[\s_-]/g, '').toLowerCase().startsWith('entrancereturn')) object.visible = false;
      if (layout.slots?.some(slot => (review === 2 || slot.index >= 0) && slot.name === object.name.replace(/\.\d+$/, ''))) object.visible = false;
      if (review === 2 && /lowered.*entrance.*soffit|limestone.*botanical.*relief|memory.*portrait.*wall.*walnut|^frame[_ ]|^walnut.*rail|^mitred.*rail|^inset.*fillet|^brass.*slip|^artwork.*plaque|^brass.*wall.*plaque|^limestone.*caption|bench|upholstered/i.test(object.name)) object.visible = false;
      if (object instanceof THREE.Light) fixtures.push(object);
      if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
      const source = object.material;
      const tint = review === 2 ? [
        [/memory sage/i, '#a1c4c7'],
        [/mineral olive/i, '#aeb195'],
        [/smoked teak|smoked timber/i, '#795138'],
      ] as const : review ? [
        [/wood floor|stained walnut|walnut finish/i, '#a16c4d'],
        [/plaster|limestone finish/i, '#e0d2bc'],
      ] as const : [
        [/heritage olive/i, '#c0c3a9'],
        [/memory sage/i, '#e0e6d9'],
        [/walnut/i, '#ddd0c8'],
        [/ivory|limestone/i, '#f4efe7'],
        [/antique.*brass/i, '#e2d3bc'],
        [/linen/i, '#c6a3aa'],
      ] as const;
      if (review === 2 && /plaster|limewash|wood floor|walnut finish|pale honed stone|limestone|marble/i.test(source.name) && !/olive|sage|forest/.test(source.name.toLowerCase())) {
        let finish = finishes.get(source);
        if (!finish) {
          finish = source.clone();
          const timber = /wood floor|walnut/i.test(source.name);
          const stone = /pale honed stone/.test(source.name);
          finish.color.set(timber ? '#a27a56' : stone ? '#c7b597' : '#e9e2d4');
          finish.map = null;
          finish.roughnessMap = null;
          finish.roughness = .86;
          finish.metalness = 0;
          finish.normalScale.setScalar(stone ? .18 : .065);
          if (!timber && !stone) applyCorridorWash(finish);
          finishes.set(source, finish);
        }
        object.material = finish;
        return;
      }
      const finish = tint.find(([pattern]) => pattern.test(source.name));
      if (!finish) return;
      let graded = finishes.get(source);
      if (!graded) {
        graded = source.clone();
        graded.color.multiply(new THREE.Color(finish[1]));
        finishes.set(source, graded);
      }
      object.material = graded;
    });
    fixtures.forEach(light => light.removeFromParent());
    return copy;
  }, [scene, layout, review]);
  const { invalidate } = useThree();
  useEffect(() => {
    if (review === 1) return;
    let active = true;
    const cleanup: (() => void)[] = [];
    for (const [index, name] of floorLightMaps.entries()) {
      const floor = model.getObjectByName(name) ?? model.getObjectByName(name + '.001') ?? model.getObjectByName(name + '001');
      if (!(floor instanceof THREE.Mesh) || !(floor.material instanceof THREE.MeshStandardMaterial)) continue;
      const originalGeometry = floor.geometry;
      const originalMaterial = floor.material;
      const geometry = originalGeometry.clone();
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox!;
      const size = bounds.getSize(new THREE.Vector3());
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const uv = new Float32Array(position.count * 2);
      for (let i = 0; i < position.count; i++) {
        uv[i * 2] = normal.getY(i) > 0.9 ? 0.02 + 0.96 * (position.getX(i) - bounds.min.x) / size.x : 0.005;
        uv[i * 2 + 1] = normal.getY(i) > 0.9 ? 0.02 + 0.96 * (bounds.max.z - position.getZ(i)) / size.z : 0.005;
      }
      geometry.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
      const material = originalMaterial.clone();
      if (!review && index === 0) {
        material.roughness = 0.36;
        material.envMapIntensity = 0.35;
      }
      const texture = new THREE.TextureLoader().load(review === 2 ? `/museum/exhibition-review-v2/floor-ao-${index + 1}.png` : `/museum/final-irradiance-${index + 1}.png`, loaded => {
        if (!active) return;
        loaded.colorSpace = review === 2 ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        loaded.channel = 1;
        if (review === 2) {
          material.aoMap = loaded;
          material.aoMapIntensity = .48;
        } else {
          material.lightMap = loaded;
          material.lightMapIntensity = .72;
        }
        material.needsUpdate = true;
        if (review === 2 && index === 1) {
          model.updateMatrixWorld(true);
          const world = new THREE.Vector3();
          model.traverse(object => {
            if (!(object instanceof THREE.Mesh) || !/Heritage.floor.*honed.stone.tile/i.test(object.name)) return;
            const existingGeometry = object.geometry;
            const existingMaterial = object.material;
            const tileGeometry = existingGeometry.clone();
            const tilePosition = tileGeometry.getAttribute('position');
            const tileUV = new Float32Array(tilePosition.count * 2);
            for (let i = 0; i < tilePosition.count; i++) {
              world.fromBufferAttribute(tilePosition, i).applyMatrix4(object.matrixWorld);
              tileUV[2 * i] = .02 + .96 * (world.x / 8.8 + .5);
              tileUV[2 * i + 1] = .02 + .96 * ((world.z + 9.22) / -8 + .5);
            }
            tileGeometry.setAttribute('uv1', new THREE.BufferAttribute(tileUV, 2));
            const tileMaterial = existingMaterial instanceof THREE.MeshStandardMaterial ? existingMaterial.clone() : material.clone();
            tileMaterial.aoMap = loaded;
            tileMaterial.aoMapIntensity = .48;
            object.geometry = tileGeometry;
            object.material = tileMaterial;
            cleanup.push(() => {
              object.geometry = existingGeometry;
              object.material = existingMaterial;
              tileGeometry.dispose();
              tileMaterial.dispose();
            });
          });
        }
        floor.geometry = geometry;
        floor.material = material;
        invalidate();
      });
      cleanup.push(() => {
        floor.geometry = originalGeometry;
        floor.material = originalMaterial;
        texture.dispose();
        material.dispose();
        geometry.dispose();
      });
    }
    return () => {
      active = false;
      cleanup.forEach(dispose => dispose());
    };
  }, [invalidate, model, review]);
  useEffect(onReady, [onReady]);

  return <>
    <hemisphereLight intensity={review === 2 ? 1.05 : review ? .68 : .82} args={['#fffaf2', '#96938a']}/>
    {review === 1 && layout.rooms.map(room => <pointLight key={room.name} position={[0,2.8,(room.front + room.back)/2]} intensity={5} distance={8} decay={2} color="#fff3e6"/>)}
    {review === 2 && <>
      <directionalLight position={[-3,7,2]} color="#fff6e9" intensity={1.1}/>
      <directionalLight position={[3,5,-19]} color="#fffaf4" intensity={.55}/>
      <CorridorFixtures/>
      <CuratedLobby/>
      <GalleryFurnishings/>
      <GalleryArchLining center={-13.22}/>
      <GalleryArchLining center={-21.22}/>
    </>}
    <ambientLight intensity={review ? .25 : .18} color="#fffaf4"/>
    {!review && layout.rooms.filter(room => room.name !== 'Botanical Garden').map(room => <pointLight key={room.name} position={[0,3.95,(room.front + room.back)/2]} color="#fff0df" intensity={43} distance={8} decay={2}/>)}
    <primitive object={model} dispose={null}/>
    {!review && layout.rooms.filter(room => room.name !== 'Botanical Garden').map(room => (
      <Select enabled key={room.name}><mesh position={[0, 4.11, (room.front + room.back) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.042, 18]}/>
        <meshBasicMaterial color={[1.85, 1.43, 0.91]} side={THREE.DoubleSide}/>
      </mesh></Select>
    ))}
    {layout.slots?.map(slot => {
      if (slot.index < 0) return null;
      const art = layout.stops.find(stop => stop.index === slot.index)?.art;
      return art && <group key={slot.name}>
        {!review && <ArtworkSpotlight slot={slot} selected={selected === slot.index}/>}
        <CatalogueSurface fitted={review === 2} review={!!review} slot={slot} image={art.image} selected={selected === slot.index} onSelect={() => onSelect(slot.index)}/>
      </group>;
    })}
  </>;
}

function applyCorridorWash(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 museumWorld;\n' + shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nmuseumWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader = 'varying vec3 museumWorld;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float wall = max(exp(-28.0 * pow(abs(museumWorld.z + 13.22) - .26, 2.0)),
                       exp(-28.0 * pow(abs(museumWorld.z + 21.22) - .26, 2.0)));
      float y = museumWorld.y;
      float x = abs(museumWorld.x);
      float pool = exp(-pow((x - 2.45) / (.48 + .19 * (4.0 - y)), 2.0)
                       -pow((y - 3.08) / 1.22, 2.0));
      float cove = exp(-pow((y - 4.12) / .22, 2.0));
      float lobby = max(exp(-9.0 * pow(abs(museumWorld.x) - 4.24, 2.0)) * exp(-pow((museumWorld.z + 2.8) / 3.3, 2.0)), exp(-32.0 * pow(museumWorld.z + 4.96, 2.0)));
      float lobbyPool = exp(-pow((y - 3.05) / .98, 2.0));
      float upright = smoothstep(.1, .7, abs(normal.y - 1.0));
      float contact = 1.0 - .15 * exp(-y * 10.0) - .08 * exp(-abs(4.23 - x) * 8.0);
      outgoingLight *= contact;
      outgoingLight += vec3(.30,.24,.16) * wall * upright * (pool + .30 * cove);
      outgoingLight += vec3(.20,.155,.105) * lobby * lobbyPool * upright;
      #include <opaque_fragment>
      `,
    );
  };
  material.customProgramCacheKey = () => 'museum-v2-corridor-wash';
}

function CorridorFixtures() {
  return <group>
    {[-13.22, -21.22].map(z => <group key={z}>
      {[-1, 1].map(side => <group key={side}>
        <mesh position={[side * 2.84, 4.16, z + .284]}>
          <boxGeometry args={[2.65,.018,.035]}/>
          <meshBasicMaterial color="#f6e3c4"/>
        </mesh>
        <mesh position={[side * 2.85, .035, z + .273]}>
          <boxGeometry args={[2.7,.016,.021]}/>
          <meshStandardMaterial color="#8d8271" roughness={.93}/>
        </mesh>
      </group>)}
    </group>)}
    {[-15.12, -19.12, -23.12, -27.12].map(z => <mesh key={z} position={[0,4.165,z]} rotation={[-Math.PI / 2,0,0]}>
      <circleGeometry args={[.045,16]}/>
      <meshBasicMaterial color="#fff0d6" side={THREE.DoubleSide}/>
    </mesh>)}
  </group>;
}

function CuratedLobby() {
  const sign = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '76px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c3a77c';
    ctx.fillText('CC ART HOUSE', 512, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => sign.dispose(), [sign]);
  return <group>
    <GalleryArchLining center={-5.22}/>
    <mesh position={[-2.84,2.03,-4.89]}><boxGeometry args={[1.6,1.78,.045]}/><meshStandardMaterial color="#514f39" roughness={.91}/></mesh>
    <mesh position={[-2.84,1.88,-4.858]}><planeGeometry args={[1.47,.184]}/><meshBasicMaterial map={sign} transparent depthWrite={false} toneMapped={false}/></mesh>
    <group position={[-2.84,2.31,-4.85]}>
      {[-.83,-.43,0,.43,.83].map((angle,i) => <mesh key={angle} position={[angle*.20, .04+(.83-Math.abs(angle))*.12,0]} rotation-z={-angle} scale={[.075,.19,.023]}>
        <sphereGeometry args={[1,14,10]}/>
        <meshStandardMaterial color="#b49760" metalness={.52} roughness={.39}/>
      </mesh>)}
    </group>
    <group position={[2.85,1.88,-4.89]}>
      <mesh><boxGeometry args={[1.38,1.54,.045]}/><meshStandardMaterial color="#a2967d" roughness={.91}/></mesh>
      <mesh position={[0,.68,0]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.69,.69,.047,40,1,false,-Math.PI/2,Math.PI]}/><meshStandardMaterial color="#a2967d" roughness={.91}/></mesh>
      <mesh position={[0,-.76,.05]}><boxGeometry args={[1.45,.075,.22]}/><meshStandardMaterial color="#e1d4bd" roughness={.78}/></mesh>
      {[0,1,2,3,4,5].map(i => <mesh key={i} position={[i%2?.13:-.13,-.49+i*.20,.041]} rotation-z={i%2?-.62:.62} scale={[.065,.21,.026]}>
        <sphereGeometry args={[1,14,10]}/><meshStandardMaterial color="#ded1b2" roughness={.85}/>
      </mesh>)}
    </group>
    <group position={[0,3.43,-2.05]}>
      <mesh position-y={.34}><cylinderGeometry args={[.014,.014,.68,12]}/><meshStandardMaterial color="#a38554" metalness={.58} roughness={.38}/></mesh>
      <mesh scale={[.28,.088,.28]}><sphereGeometry args={[1,24,16]}/><meshBasicMaterial color="#ffebcb"/></mesh>
      {Array.from({length:12},(_,i) => <group key={i} rotation-y={i*Math.PI/6}><mesh position={[0,.035,.27]} rotation-x={.63} scale={[.09,.028,.205]}>
        <sphereGeometry args={[1,14,10]}/><meshStandardMaterial color="#b6965c" metalness={.56} roughness={.39}/>
      </mesh></group>)}
    </group>
    <LotusSkylight/>
    <mesh position={[0,4.12,-1.4]}>
      <boxGeometry args={[3.35,.035,5.1]}/>
      <meshBasicMaterial color="#e8ddc9"/>
    </mesh>
    {[-1,1].map(i => <mesh key={i} position={[i*1.72,4.075,-1.4]} rotation-y={Math.PI/2}>
      <boxGeometry args={[5.13,.07,.045]}/>
      <meshStandardMaterial color="#765337" roughness={.72}/>
    </mesh>)}
    {[-1,1].map(side => <group key={side} position={[side*1.69,0,-4.91]}>
      <mesh position-y={1.85}><boxGeometry args={[.22,3.7,.17]}/><meshStandardMaterial color="#d9cdb8" roughness={.88}/></mesh>
      <mesh position-y={3.72}><boxGeometry args={[.32,.12,.23]}/><meshStandardMaterial color="#d9cdb8" roughness={.88}/></mesh>
    </group>)}
    {Array.from({length: 26}, (_,i) => <mesh key={i} position={[1.38+i*.057,.52,-3.13]}>
      <boxGeometry args={[.027,1,.038]}/>
      <meshStandardMaterial color="#956b49" roughness={.72}/>
    </mesh>)}
  </group>;
}

function LotusSkylight() {
  const petals = useMemo(() => {
    return Array.from({length:8}, (_,i) => {
      const angle = i * Math.PI / 4;
      const points = Array.from({length:41}, (_,j) => {
        const t = j / 40 * Math.PI * 2;
        const x = .34 * Math.sin(t) * (1 + .25 * Math.cos(t));
        const z = .60 + .57 * Math.cos(t);
        return new THREE.Vector3(x*Math.cos(angle)+z*Math.sin(angle),0,z*Math.cos(angle)-x*Math.sin(angle));
      });
      return new THREE.CatmullRomCurve3(points);
    });
  }, []);
  return <>
    <group position={[0,4.075,-1.35]}>
      {petals.map((curve,i) => <mesh key={i}><tubeGeometry args={[curve,40,.015,6,false]}/>
        <meshStandardMaterial color="#af8950" metalness={.48} roughness={.42}/>
      </mesh>)}
    </group>
    <mesh position={[0,.008,-1.35]} rotation-x={-Math.PI/2}>
      <planeGeometry args={[3.05,3.05]}/>
      <shaderMaterial transparent depthWrite={false} vertexShader={FRAME_WASH_VERTEX} fragmentShader={LOTUS_FLOOR_FRAGMENT}/>
    </mesh>
  </>;
}

function GalleryArchLining({ center }: { center: number }) {
  const ring = useMemo(() => {
    const inner = 1.415, outer = 1.53, spring = 2.48;
    const shape = new THREE.Shape();
    shape.moveTo(-outer, .005);
    shape.lineTo(-outer, spring);
    shape.absarc(0, spring, outer, Math.PI, 0, true);
    shape.lineTo(outer, .005);
    shape.lineTo(inner, .005);
    shape.lineTo(inner, spring);
    shape.absarc(0, spring, inner, 0, Math.PI, false);
    shape.lineTo(-inner, .005);
    shape.closePath();
    return shape;
  }, []);
  return <mesh position={[0,0,center-.29]}>
    <extrudeGeometry args={[ring, {depth:.58, curveSegments:32, bevelEnabled:false}]}/>
    <meshStandardMaterial color="#e0d4bf" roughness={.87}/>
  </mesh>;
}

function ArtworkSpotlight({ slot, selected }: { slot: NonNullable<MuseumLayout['slots']>[number]; selected: boolean }) {
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.fromArray(slot.center);
    return object;
  }, [slot.center]);
  const position = target.position.clone().addScaledVector(new THREE.Vector3().fromArray(slot.normal), 0.95);
  position.y += 1.27;
  return <>
    <primitive object={target}/>
    <spotLight position={position} target={target} color="#fff6ec" intensity={selected ? 27 : 23}
      distance={4.1} decay={2} angle={0.53} penumbra={0.85}/>
  </>;
}

function CatalogueSurface({ slot, image, selected, onSelect, review, fitted }: {
  review?: boolean;
  fitted?: boolean;
  slot: NonNullable<MuseumLayout['slots']>[number]; image: string; selected: boolean; onSelect: () => void;
}) {
  const [texture, setTexture] = useState<{ url: string; value: THREE.Texture }>();
  const { gl, invalidate } = useThree();
  useEffect(() => {
    let active = true;
    const value = new THREE.TextureLoader().load(image, loaded => {
      if (!active) { loaded.dispose(); return; }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      loaded.minFilter = THREE.LinearMipmapLinearFilter;
      setTexture({ url: image, value: loaded });
      invalidate();
    }, undefined, () => invalidate());
    return () => { active = false; value.dispose(); };
  }, [gl, image, invalidate]);
  const map = texture?.url === image ? texture.value : null;
  const normal = new THREE.Vector3().fromArray(slot.normal);
  const center = new THREE.Vector3().fromArray(slot.center).addScaledVector(normal, .006);
  const facing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  const source = map?.image;
  const aspect = source instanceof HTMLImageElement && source.naturalHeight
    ? source.naturalWidth / source.naturalHeight : slot.size[0] / slot.size[1];
  const width = Math.min(slot.size[0], slot.size[1] * aspect);
  if (fitted) {
    if (!map) return null;
    const mat = .043, brass = .008, wood = .035;
    const height = width / aspect;
    const outerX = width / 2 + mat + brass + wood;
    const outerY = height / 2 + mat + brass + wood;
    return <group name={'CatalogueFrame_' + slot.index} position={center} quaternion={facing}>
      <mesh position-z={.012}>
        <boxGeometry args={[width+2*(mat+brass+wood),height+2*(mat+brass+wood),.041]}/>
        <meshStandardMaterial color="#412b20" roughness={.56}/>
      </mesh>
      <mesh position-z={.028}>
        <boxGeometry args={[2*outerX-.018,2*outerY-.018,.017]}/>
        <meshStandardMaterial color="#65432e" roughness={.49}/>
      </mesh>
      <mesh position-z={.034}>
        <boxGeometry args={[width+2*(mat+brass),height+2*(mat+brass),.008]}/>
        <meshStandardMaterial color="#a58a5d" metalness={.36} roughness={.48}/>
      </mesh>
      <mesh position-z={.041}>
        <planeGeometry args={[width+2*mat,height+2*mat]}/>
        <meshStandardMaterial color="#eee5d4" roughness={.94}/>
      </mesh>
      {[-1,1].flatMap(x => [-1,1].map(y => <group key={x+':'+y} position={[x*(outerX-.017),y*(outerY-.017),.04]} rotation-z={x*y*Math.PI/4}>
        <mesh scale={[.013,.024,.004]}>
          <sphereGeometry args={[1,10,6]}/>
          <meshStandardMaterial color="#b89960" metalness={.44} roughness={.46}/>
        </mesh>
      </group>))}
      <mesh position={[0,outerY+.095,.142]}>
        <boxGeometry args={[Math.min(.57,width*.68),.024,.047]}/>
        <meshStandardMaterial color="#ab8851" metalness={.52} roughness={.44}/>
      </mesh>
      <mesh position={[0,outerY+.082,.142]} rotation-x={Math.PI/2}>
        <planeGeometry args={[Math.min(.54,width*.64),.028]}/>
        <meshBasicMaterial color="#fff0d0"/>
      </mesh>
      <mesh position={[0,outerY+.22,.002]} scale={[outerX*1.62,.49,1]}>
        <planeGeometry args={[2,2]}/>
        <shaderMaterial transparent depthWrite={false} vertexShader={FRAME_WASH_VERTEX} fragmentShader={FRAME_WASH_FRAGMENT}/>
      </mesh>
      {[-1,1].map(side => <group key={'liner-'+side}>
        <mesh position={[side*(width/2+mat-.004),0,.043]}>
          <planeGeometry args={[.005,height+2*mat]}/>
          <meshBasicMaterial color="#eed6aa" toneMapped={false}/>
        </mesh>
        <mesh position={[0,side*(height/2+mat-.004),.043]}>
          <planeGeometry args={[width+2*mat,.005]}/>
          <meshBasicMaterial color="#eed6aa" toneMapped={false}/>
        </mesh>
      </group>)}
      <mesh position-z={.047} raycast={() => null} renderOrder={2}>
        <planeGeometry args={[width+2*mat-.012,height+2*mat-.012]}/>
        <shaderMaterial transparent depthWrite={false} vertexShader={FRAME_GLASS_VERTEX} fragmentShader={FRAME_GLASS_FRAGMENT}/>
      </mesh>
      <mesh name="CatalogueImage" position-z={.044}>
        <planeGeometry args={[width,height]}/>
        <meshBasicMaterial map={map} toneMapped={false}/>
      </mesh>
    </group>;
  }
  // Backing keeps the entire original photograph visible within the Blender frame.
  return <group position={center} quaternion={facing} onClick={review ? undefined : event => { event.stopPropagation(); onSelect(); }}>
    <mesh><planeGeometry args={[slot.size[0],slot.size[1]]}/><meshStandardMaterial color={selected ? '#ded2be' : '#c7bda9'} emissive="#a67939" emissiveIntensity={selected ? 0.14 : 0}/></mesh>
    {map && <mesh position={[0,0,.002]}><planeGeometry args={[width,width/aspect]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh>}
  </group>;
}




const FRAME_WASH_VERTEX = 'varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const FRAME_WASH_FRAGMENT = 'varying vec2 p; void main(){float a=(1.0-smoothstep(0.0,1.0,length(p)))*0.21;gl_FragColor=vec4(1.0,0.85,0.65,a);}';

const FRAME_GLASS_VERTEX = `
varying vec2 paneUV;
varying vec3 towardCamera;
void main() {
  paneUV = uv;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vec3 face = normalize(normalMatrix * normal);
  vec3 direction = normalize(-view.xyz);
  towardCamera = vec3(dot(face, direction), direction.xy);
  gl_Position = projectionMatrix * view;
}
`;
const FRAME_GLASS_FRAGMENT = `
varying vec2 paneUV;
varying vec3 towardCamera;
void main() {
  vec2 margin = min(paneUV, 1.0 - paneUV);
  float rim = 1.0 - smoothstep(.001, .004, min(margin.x, margin.y));
  float grazing = pow(1.0 - clamp(towardCamera.x, 0.0, 1.0), 3.0);
  float streak = (paneUV.x + .35*paneUV.y - .66) / .19;
  float reflection = exp(-streak*streak);
  gl_FragColor = vec4(.94,.96,1.0, rim*.13 + grazing*reflection*.15);
}
`;

const LOTUS_FLOOR_FRAGMENT = 'varying vec2 p; void main(){float r=length(p);float a=atan(p.y,p.x+.00001);float ridge=.49+.24*cos(a*8.0);float edge=(r-ridge)/.075;float glow=exp(-edge*edge)*smoothstep(.11,.32,r);gl_FragColor=vec4(1.0,.88,.65,glow*.21);}';
