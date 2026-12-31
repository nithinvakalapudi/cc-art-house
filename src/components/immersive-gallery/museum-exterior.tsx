import { Select } from '@react-three/postprocessing';
import { Environment, useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { AnimationMixer, BackSide, BufferAttribute, BufferGeometry, DirectionalLight, InstancedMesh, LoopOnce, Mesh, MeshStandardMaterial, Points, ShaderMaterial } from 'three';
import type { MuseumQuality } from './museum-quality';
import entrance from './museum-exterior-layout.json';

export default function MuseumExterior({ doorOpen: doorOpenRef, quality, paused, reducedMotion }: {
  doorOpen: RefObject<boolean>; quality: MuseumQuality; paused: boolean; reducedMotion: boolean;
}) {
  const { scene, animations } = useGLTF('/museum/tour-exterior.glb', false, true);
  const clock = useMemo(() => ({ value: 0 }), []);
  const visible = useRef(false);
  const dustRef = useRef<Points>(null);
  const model = useMemo(() => {
    const copy = scene.clone(true);
    const lettering = new MeshStandardMaterial({
      color: '#ac8149', metalness: 0.62, roughness: 0.39,
      emissive: '#9e6028', emissiveIntensity: 0.21,
    });
    const walnutMaterials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    copy.traverse(node => {
      if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
      node.castShadow = node.position.z > 6 || /foliage|tree|shrub|grass|pavilion|pilaster/i.test(node.name);
      node.receiveShadow = true;
      if (node.name.startsWith('Bronze_CC_ART_HOUSE_lettering') || node.name === 'Text') {
        node.material = lettering;
        node.scale.multiplyScalar(1.12);
        return;
      }
      if (/garden soil/i.test(node.material.name)) {
        const source = node.material;
        let soil = walnutMaterials.get(source);
        if (!soil) {
          soil = source.clone();
          soil.color.set('#706a55');
          soil.roughness = 0.94;
          walnutMaterials.set(source, soil);
        }
        node.material = soil;
        return;
      }
      if (node.material.name === 'shrub_04' || node.material.name === 'island_tree_01_leaves') {
        const source = node.material;
        let foliage = walnutMaterials.get(source);
        if (!foliage) {
          foliage = source.clone();
          if (source.name === 'shrub_04') foliage.color.set('#507741');
          else foliage.color.set('#a6bf79');
          foliage.onBeforeCompile = shader => {
            shader.uniforms.museumBreeze = clock;
            shader.vertexShader = 'uniform float museumBreeze;\n' + shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vec3 leafPosition = (modelMatrix * vec4(position, 1.0)).xyz;
              #ifdef USE_INSTANCING
                leafPosition = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
              #endif
              float sway = sin(leafPosition.x * 1.3 + leafPosition.z * 0.6 + museumBreeze * 1.35)
                - sin(leafPosition.x * 1.3 + leafPosition.z * 0.6);
              transformed.x += sway * 0.014 * smoothstep(0.25, 3.0, leafPosition.y);
              `
            );
          };
          foliage.customProgramCacheKey = () => 'museum-leaf-breeze';
          walnutMaterials.set(source, foliage);
        }
        node.material = foliage;
        return;
      }
      if (!/walnut|photographic timber/i.test(node.material.name)) return;
      const source = node.material;
      let walnut = walnutMaterials.get(source);
      if (!walnut) {
        walnut = source.clone();
        walnut.color.set('#785644');
        walnutMaterials.set(source, walnut);
      }
      node.material = walnut;
    });
    copy.updateMatrixWorld(true);
    const repeated = new Map<string, Mesh[]>();
    copy.traverse(node => {
      if (!(node instanceof Mesh) || node instanceof InstancedMesh || Array.isArray(node.material) ||
          !/shrub|grass|island.tree|pruned.hedge/i.test(node.name)) return;
      const key = node.geometry.uuid + node.material.uuid;
      const group = repeated.get(key) ?? [];
      group.push(node);
      repeated.set(key, group);
    });
    for (const group of repeated.values()) {
      if (group.length < 2) continue;
      const source = group[0];
      const instances = new InstancedMesh(source.geometry, source.material, group.length);
      instances.castShadow = source.castShadow;
      instances.receiveShadow = source.receiveShadow;
      group.forEach((node, index) => {
        instances.setMatrixAt(index, node.matrixWorld);
        node.removeFromParent();
      });
      copy.add(instances);
    }
    return copy;
  }, [scene, clock]);
  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  const sunlight = useRef<DirectionalLight>(null);
  const { invalidate, gl, size } = useThree();
  const effects = !paused && !reducedMotion && quality !== 'Low' &&
    size.width >= 800 && gl.capabilities.getMaxAnisotropy() >= 8;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (entry.isIntersecting) invalidate();
    });
    observer.observe(gl.domElement);
    return () => observer.disconnect();
  }, [gl, invalidate]);

  const actions = useMemo(() => animations.map(clip => {
    const action = mixer.clipAction(clip);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    return action;
  }), [animations, mixer]);
  useEffect(() => {
    doorOpenRef.current = actions.length === 0;
    invalidate();
    return () => { mixer.stopAllAction(); doorOpenRef.current = false; };
  }, [actions, mixer, doorOpenRef, invalidate]);

  // eslint-disable-next-line react-hooks/immutability -- Update a Three.js shader uniform outside React rendering.
  useFrame(({ camera }, delta) => {
    if (!paused && !doorOpenRef.current &&
        Math.abs(camera.position.z - entrance.threshold.z) < 16 &&
        Math.abs(camera.position.x - entrance.threshold.x) < 1.7) {
      for (const action of actions) {
        if (!action.isScheduled()) action.play();
      }
      mixer.update(reducedMotion ? Math.max(...actions.map(action => action.getClip().duration)) : Math.min(delta, 0.075));
      doorOpenRef.current = actions.every(action => action.time >= action.getClip().duration - 0.001);
      invalidate();
    }
    const active = effects && visible.current && !document.hidden &&
      camera.position.z > entrance.threshold.z - 3;
    if (dustRef.current) dustRef.current.visible = active;
    if (active) {
      // Three.js reads this uniform directly on the render loop.
      // eslint-disable-next-line react-hooks/immutability
      clock.value += Math.min(delta, 0.05);
      invalidate();
    } else if (reducedMotion || quality === 'Low') {
      clock.value = 0;
    }
    if (sunlight.current) {
      const outside = Math.max(0, Math.min(1, (camera.position.z - entrance.threshold.z + 1.6) / 4));
      sunlight.current.intensity = 0.08 + outside * outside * (3 - 2 * outside) * 1.17;
    }

  });
  return <>
    <Environment files="/museum/stone_pines_2k.hdr" background environmentIntensity={0.38}/>
    <primitive object={model} dispose={null}/>
    {[-1.93, 1.93].map(x => <group key={x} position={[x, 2.34, 5.83]}>
      <Select enabled><mesh scale={[1, 2.0, 1]}>
        <sphereGeometry args={[0.032, 12, 8]}/>
        <meshBasicMaterial color={[2.4, 1.55, 0.75]}/>
      </mesh></Select>
      <pointLight color="#ffd2a4" intensity={2.4} distance={1.8} decay={2}/>
    </group>)}
    {quality !== 'Low' && size.width >= 800 && gl.capabilities.getMaxAnisotropy() >= 8 &&
      <EntranceSunlight/>}
    {effects && <EntranceDust pointsRef={dustRef} clock={clock}/>}
    <pointLight position={[0, 2.85, 3.1]} color="#ffebd6" intensity={32} distance={7}/>
    <directionalLight ref={sunlight} position={[-10, 11, 8]} intensity={1.25} color="#fff3e2"
      castShadow={gl.shadowMap.enabled} shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-10} shadow-camera-right={10}
      shadow-camera-top={13} shadow-camera-bottom={-9}
      shadow-normalBias={0.017} shadow-bias={-0.0002}/>
  </>;
}



function EntranceDust({ pointsRef, clock }: {
  pointsRef: RefObject<Points | null>; clock: { value: number };
}) {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    for (let i = 1; i <= 18; i++) {
      const t = (i * 0.618034) % 1;
      positions.push(
        0.78 - 1.4 * t + Math.sin(i * 42.1) * 0.29,
        2.77 - 1.5 * t + Math.cos(i * 7.7) * 0.23,
        entrance.threshold.z - 0.45 - 2.4 * t,
      );
    }
    return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  }, []);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { time: clock },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      varying float brightness;
      void main() {
        float phase = position.x * 13.0 + position.y * 8.7;
        vec3 p = position + vec3(sin(time * .31 + phase), cos(time * .23 + phase), sin(time * .17 + phase)) * .045;
        vec4 eye = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(8.0 / -eye.z, 1.0, 2.8);
        brightness = .08 + .14 * (sin(time * .47 + phase) * .5 + .5);
      }
    `,
    fragmentShader: `
      varying float brightness;
      void main() {
        float falloff = 1.0 - smoothstep(.08, .5, length(gl_PointCoord - vec2(.5)));
        gl_FragColor = vec4(.94, .83, .66, falloff * brightness);
      }
    `,
  }), [clock]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  return <points ref={pointsRef} geometry={geometry} material={material}/>;
}

// Integrate a small tapered beam inside a lobby-local proxy in a single draw.
function EntranceSunlight() {
  const material = useMemo(() => new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: BackSide,
    vertexShader: `
      varying vec3 worldPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        worldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 worldPosition;
      void main() {
        vec3 ray = normalize(worldPosition - cameraPosition);
        float span = min(distance(worldPosition, cameraPosition), 4.2);
        float density = 0.0;
        // The beam enters below the fanlight and descends toward the lobby floor.
        for (int i = 0; i < 8; i++) {
          vec3 p = worldPosition - ray * (float(i) + 0.5) * span / 8.0;
          float t = (5.25 - p.z) / 3.6;
          vec2 center = vec2(-0.68 + 1.47 * t, 2.37 - 2.22 * t);
          float edge = length((p.xy - center) / vec2(0.65 + 0.18 * t, 0.36 + 0.13 * t));
          float envelope = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.64, 1.0, t));
          density += (1.0 - smoothstep(0.16, 1.0, edge)) * envelope;
        }
        gl_FragColor = vec4(1.0, 0.88, 0.70, min(0.10, density * span * 0.004));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh position={[0.16, 1.42, entrance.threshold.z - 1.98]} material={material}>
    <boxGeometry args={[3.25, 2.84, 3.9]}/>
  </mesh>;
}
