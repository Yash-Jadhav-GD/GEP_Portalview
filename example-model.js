import * as THREE from 'three';

export function createObject(THREE) {
  const group = new THREE.Group();
  
  const geometry = new THREE.TorusKnotGeometry(0.5, 0.15, 128, 32);
  const material = new THREE.MeshStandardMaterial({ 
    color: 0xff6600, 
    metalness: 0.8, 
    roughness: 0.2 
  });
  
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
  
  return group;
}
