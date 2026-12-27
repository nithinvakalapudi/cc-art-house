/* eslint-disable react-hooks/immutability -- Three.js mutates camera and input refs in the animation loop. */
import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { WalkInput } from './gallery-scene';
import { canWalk, EYE_HEIGHT, museumWaypoints, type MuseumLayout } from './museum-layout';

type Walk = { path: THREE.CurvePath<THREE.Vector3>; length: number; distance: number; speed: number; target: THREE.Vector3; stop: number };
const up = new THREE.Vector3(0, 1, 0);

export default function MuseumCamera({ layout, stop, reset, free, paused, reduced, input, onMoving, onArrive }: {
  layout: MuseumLayout; stop: number; reset: number; free: boolean; paused: boolean; reduced: boolean;
  input: RefObject<WalkInput>; onMoving: (moving: boolean) => void; onArrive: (index: number) => void;
}) {
  const { camera, size, invalidate } = useThree();
  const route = useRef<Walk | null>(null);
  const lastReset = useRef(reset);
  const rotation = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const orientation = useRef(new THREE.Quaternion());
  const matrix = useRef(new THREE.Matrix4());
  const look = useRef(new THREE.Vector3());
  const heading = useRef(new THREE.Vector3());
  useEffect(() => {
    const explicitReset = reset !== lastReset.current;
    lastReset.current = reset;
    if (free && !explicitReset) { route.current = null; onMoving(false); return; }
    const art = layout.stops.find(item => item.index === stop);
    if (!art || !(camera instanceof THREE.PerspectiveCamera)) return;
    const aspect = size.width / Math.max(1, size.height);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const envelope = art.art.personalized ? 1.34 : 2.6;
    const distance = Math.min(9.7, Math.max(3.35, envelope * .70 / (tangent * Math.min(1, aspect))));
    const target = new THREE.Vector3(art.x, 1.78, art.z);
    const end = new THREE.Vector3(art.x - art.side * distance, EYE_HEIGHT, art.z);
    if (reduced || explicitReset || camera.position.distanceTo(end) < .03) {
      route.current = null;
      camera.position.copy(end);
      camera.lookAt(target);
      onMoving(false);
      onArrive(stop);
      invalidate();
      return;
    }
    const points = museumWaypoints(layout, [camera.position.x, camera.position.z], [end.x, end.z]);
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < points.length; i++) {
      const [x0,z0] = points[i - 1], [x1,z1] = points[i];
      if (Math.hypot(x1-x0,z1-z0) > .001) path.add(new THREE.LineCurve3(new THREE.Vector3(x0,EYE_HEIGHT,z0),new THREE.Vector3(x1,EYE_HEIGHT,z1)));
    }
    route.current = { path, length: path.getLength(), distance: 0, speed: 0, target, stop };
    onMoving(true);
    invalidate();
  }, [camera, free, invalidate, layout, onArrive, onMoving, reduced, reset, size.height, size.width, stop]);

  useEffect(() => { if (!paused) invalidate(); }, [invalidate, paused]);

  useFrame((_, delta) => {
    if (paused) return;
    const dt = Math.min(delta, .09);
    if (free) {
      const controls = input.current;
      const angles = rotation.current.setFromQuaternion(camera.quaternion);
      angles.y -= controls.yaw;
      angles.x = THREE.MathUtils.clamp(angles.x - controls.pitch, -.75, .75);
      angles.z = 0;
      controls.yaw = controls.pitch = 0;
      camera.quaternion.setFromEuler(angles);
      const strafe = controls.x + Number(controls.keys.has('d') || controls.keys.has('arrowright')) - Number(controls.keys.has('a') || controls.keys.has('arrowleft'));
      const forward = controls.z + Number(controls.keys.has('s') || controls.keys.has('arrowdown')) - Number(controls.keys.has('w') || controls.keys.has('arrowup'));
      const step = 1.12 * dt / Math.max(1, Math.hypot(strafe,forward));
      const x = camera.position.x + step * (strafe * Math.cos(angles.y) + forward * Math.sin(angles.y));
      const z = camera.position.z + step * (forward * Math.cos(angles.y) - strafe * Math.sin(angles.y));
      if (canWalk(layout,x,camera.position.z)) camera.position.x = x;
      if (canWalk(layout,camera.position.x,z)) camera.position.z = z;
      return;
    }
    const walk = route.current;
    if (!walk) return;
    const remaining = walk.length - walk.distance;
    const desired = THREE.MathUtils.lerp(.37,1.12,THREE.MathUtils.smoothstep(remaining,.05,1.4));
    walk.speed = THREE.MathUtils.damp(walk.speed,desired,3.3,dt);
    walk.distance = Math.min(walk.length,walk.distance + walk.speed * dt);
    const fraction = walk.distance / walk.length;
    walk.path.getPoint(fraction,camera.position);
    walk.path.getPoint(Math.min(1,fraction + .7 / walk.length),heading.current);
    const towardArt = 1 - THREE.MathUtils.smoothstep(remaining,.15,1.8);
    look.current.copy(heading.current).lerp(walk.target,towardArt);
    if (look.current.distanceToSquared(camera.position) > .001) {
      matrix.current.lookAt(camera.position,look.current,up);
      orientation.current.setFromRotationMatrix(matrix.current);
      camera.quaternion.slerp(orientation.current,1 - Math.exp(-4.5 * dt));
    }
    if (fraction >= 1) {
      camera.lookAt(walk.target);
      route.current = null;
      onMoving(false);
      onArrive(walk.stop);
    } else invalidate();
  });
  return null;
}
