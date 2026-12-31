import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export function useMuseumMaterials(low: boolean, high: boolean, invalidate: () => void) {
  const bundle = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const textures: THREE.Texture[] = [];
    function load(name: string, color = false) {
      const texture = loader.load(`/museum-materials/${name}.webp`, invalidate);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = low ? 2 : 8;
      textures.push(texture);
      return texture;
    }
    const detail = (name: string) => high ? name + '-4K' : name;
    const plaster = {
      map: load(detail('Plaster001-Color'), true),
      normalMap: low ? null : load(detail('Plaster001-NormalGL')),
      roughnessMap: low ? null : load(detail('Plaster001-Roughness')),
      normalScale: new THREE.Vector2(.18, .18),
      roughness: .95,
    };
    return { textures, materials: {
      ivory: new THREE.MeshStandardMaterial({ ...plaster, color: '#ede6da' }),
      stone: new THREE.MeshStandardMaterial({ ...plaster, color: '#d8cdbb' }),
      olive: new THREE.MeshStandardMaterial({ ...plaster, color: '#59654f' }),
      forest: new THREE.MeshStandardMaterial({ ...plaster, color: '#304337' }),
      oak: new THREE.MeshStandardMaterial({
        map: load(high ? 'WoodFloor001-Color-4K' : 'WoodFloor001-Color', true), color: '#eee4d5',
        normalMap: low ? null : load(detail('WoodFloor001-NormalGL')),
        roughnessMap: low ? null : load(detail('WoodFloor001-Roughness')),
        normalScale: new THREE.Vector2(.25, .25), roughness: .87,
      }),
    } };
  }, [low, high, invalidate]);
  useEffect(() => () => {
    bundle.textures.forEach(texture => texture.dispose());
    Object.values(bundle.materials).forEach(material => material.dispose());
  }, [bundle]);
  return bundle.materials;
}

export function architecturalBox(width: number, height: number, depth: number, period = 2, offset = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const scales = [[depth,height],[depth,height],[width,depth],[width,depth],[width,height],[width,height]];
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = scales[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * u / period, (uv.getY(i) * v + offset) / period);
  }
  return geometry;
}
