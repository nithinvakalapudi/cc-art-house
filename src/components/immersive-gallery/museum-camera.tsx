/* eslint-disable react-hooks/immutability -- Three.js mutates camera and input refs in the animation loop. */
import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { WalkInput } from './gallery-scene';
import { canWalk, EYE_HEIGHT, museumWaypoints, type MuseumLayout } from './museum-layout';

type Walk = { path: THREE.CurvePath<THREE.Vector3>; length: number; distance: number; speed: number; target: THREE.Vector3; stop: number | null };
const up = new THREE.Vector3(0, 1, 0);

export default function MuseumCamera({ guidedReview, entrance, doorOpen, layout, stop, reset, free, paused, reduced, input, onMoving, onArrive }: {
  guidedReview?: boolean;
  entrance?: number; doorOpen: RefObject<boolean>;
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
  const stride = useRef(new THREE.Vector2());
  const gait = useRef(0);
  const heading = useRef(new THREE.Vector3());
  useEffect(() => {
    const explicitReset = reset !== lastReset.current;
    lastReset.current = reset;
    if (free && route.current?.stop === null && !explicitReset) return;
    const arriving = free && !explicitReset && entrance !== undefined && camera.position.z > entrance;
    if (free && !arriving && !explicitReset) { route.current = null; onMoving(false); return; }
    const eyeHeight = layout.data?.eyeHeight ?? EYE_HEIGHT;
    const art = layout.stops.find(item => item.index === (guidedReview ? stop - 1 : stop));
    if ((!art && !arriving && !guidedReview) || !(camera instanceof THREE.PerspectiveCamera)) return;
    const lobbyStop = (entrance ?? 0) - 3;
    const target = new THREE.Vector3(0, eyeHeight, lobbyStop - 4);
    const end = new THREE.Vector3(0, eyeHeight, lobbyStop);
    if (guidedReview && !art) {
      const room = layout.rooms[0];
      if (!room) return;
      end.set(0, eyeHeight, (room.front + room.back) / 2);
      const focal = layout.stops.find(item => item.art.exhibition === room.name);
      if (focal) target.set(focal.x, focal.y ?? eyeHeight, focal.z);
      else target.set(0, eyeHeight, room.back);
    } else if (!arriving && art) {
      const aspect = size.width / Math.max(1, size.height);
      const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const envelope = art.width && art.height ? Math.max(art.height + .18, (art.width + .18) / aspect) : (art.art.personalized ? 1.34 : 2.6) / Math.min(1, aspect);
      const distance = Math.min(guidedReview ? 7.25 : 9.7, Math.max(guidedReview ? 2.75 : 3.35, envelope * .70 / tangent));
      target.set(art.x, art.y ?? 1.78, art.z);
      const normal = art.normal ?? [-art.side, 0, 0];
      end.set(art.x + normal[0] * distance, eyeHeight, art.z + normal[2] * distance);
    }
    if (layout.data && !canWalk(layout, end.x, end.z)) {
      const options = [0, -.9, .9, -1.8, 1.8, -2.5, 2.5]
        .filter(x => canWalk(layout, x, end.z))
        .sort((a,b) => Math.abs(a - end.x) - Math.abs(b - end.x));
      if (options.length) end.x = options[0];
    }
    if (camera.position.distanceTo(end) < .03) {
      route.current = null;
      camera.position.copy(end);
      camera.lookAt(target);
      onMoving(false);
      onArrive(stop);
      invalidate();
      return;
    }
    const points = museumWaypoints(layout, [camera.position.x, camera.position.z], [end.x, end.z]);
    if (points.length < 2) { onMoving(false); return; }
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < points.length; i++) {
      const [x0,z0] = points[i - 1], [x1,z1] = points[i];
      if (Math.hypot(x1-x0,z1-z0) > .001) path.add(new THREE.LineCurve3(new THREE.Vector3(x0,eyeHeight,z0),new THREE.Vector3(x1,eyeHeight,z1)));
    }
    route.current = { path, length: path.getLength(), distance: 0, speed: 0, target, stop: arriving ? null : stop };
    onMoving(true);
    invalidate();
  }, [camera, free, invalidate, layout, onArrive, onMoving, reduced, reset, size.height, size.width, stop, entrance, guidedReview]);

  useEffect(() => { if (!paused) invalidate(); }, [invalidate, paused]);

  useFrame((_, delta) => {
    if (paused) { stride.current.set(0, 0); return; }
    const throughDoor = (z: number) => entrance === undefined || doorOpen.current ||
      (camera.position.z - entrance) * (z - entrance) > 0 && Math.abs(z - entrance) > .42;
    const dt = Math.min(delta, .09);
    if (free && !route.current) {
      const controls = input.current;
      const angles = rotation.current.setFromQuaternion(camera.quaternion);
      angles.y -= controls.yaw;
      angles.x = THREE.MathUtils.clamp(angles.x - controls.pitch, -.75, .75);
      angles.z = 0;
      controls.yaw = controls.pitch = 0;
      orientation.current.setFromEuler(angles);
      camera.quaternion.copy(orientation.current);
      const strafe = controls.x + Number(controls.keys.has('d') || controls.keys.has('arrowright')) - Number(controls.keys.has('a') || controls.keys.has('arrowleft'));
      const forward = controls.z + Number(controls.keys.has('s') || controls.keys.has('arrowdown')) - Number(controls.keys.has('w') || controls.keys.has('arrowup'));
      const step = 1.12 * dt / Math.max(1, Math.hypot(strafe,forward));
      stride.current.x = THREE.MathUtils.damp(stride.current.x, step * (strafe * Math.cos(angles.y) - forward * Math.sin(angles.y)) / Math.max(dt, .001), 7, dt);
      stride.current.y = THREE.MathUtils.damp(stride.current.y, step * (-forward * Math.cos(angles.y) - strafe * Math.sin(angles.y)) / Math.max(dt, .001), 7, dt);
      const previousX = camera.position.x;
      const previousZ = camera.position.z;
      const x = previousX + stride.current.x * dt;
      const z = camera.position.z + stride.current.y * dt;
      if (canWalk(layout,x,camera.position.z)) camera.position.x = x;
      if (throughDoor(z) && canWalk(layout,camera.position.x,z)) camera.position.z = z;
      const distance = Math.hypot(camera.position.x - previousX, camera.position.z - previousZ);
      gait.current += distance * 11;
      const bob = reduced ? 0 : Math.sin(gait.current) * Math.min(0.014, distance / Math.max(dt, 0.001) * 0.013);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, (layout.data?.eyeHeight ?? EYE_HEIGHT) + bob, 14, dt);
      return;
    }
    const walk = route.current;
    if (!walk) return;
    const remaining = walk.length - walk.distance;
    const desired = THREE.MathUtils.lerp(.37,1.12,THREE.MathUtils.smoothstep(remaining,.05,1.4));
    walk.speed = THREE.MathUtils.damp(walk.speed,desired,3.3,dt);
    const next = Math.min(walk.length, walk.distance + walk.speed * dt);
    walk.path.getPoint(next / walk.length, heading.current);
    if (!throughDoor(heading.current.z)) { invalidate(); return; }
    walk.distance = next;
    const fraction = walk.distance / walk.length;
    walk.path.getPoint(fraction,camera.position);
    walk.path.getPoint(Math.min(1,fraction + .7 / walk.length),heading.current);
    const towardArt = 1 - THREE.MathUtils.smoothstep(remaining,.22,guidedReview ? 2.5 : 1.8);
    look.current.copy(heading.current).lerp(walk.target,towardArt);
    if (look.current.distanceToSquared(camera.position) > .001) {
      matrix.current.lookAt(camera.position,look.current,up);
      orientation.current.setFromRotationMatrix(matrix.current);
      camera.quaternion.slerp(orientation.current,1 - Math.exp(-(reduced ? 7 : 4.5) * dt));
    }
    if (fraction >= 1) {
      camera.lookAt(walk.target);
      route.current = null;
      onMoving(false);
      if (walk.stop !== null) onArrive(walk.stop);
      else {
        input.current.keys.clear();
        input.current.x = input.current.z = input.current.pitch = input.current.yaw = 0;
      }
    } else invalidate();
  });
  return null;
}

