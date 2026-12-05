import {createParcelDamageMask} from '../parcel-damage-mask.js';
import {collectCraterResources,createFeatheredRadialSootDecal,createHeavedAsphaltRim,createSubwaySteelMaterial,releaseCraterResources} from '../procedural-crater.js';
import {createRoadHeadlightBeam} from '../realistic-vehicles.js';

const MAX_PARCEL_VARIANTS = 14;
const emptyBounds = {minX:0,minY:0,minZ:0,maxX:1,maxY:1,maxZ:1};

// Representative geometry and the production material factory keep the
// driver programs resident through repair, which releases the live masks.
export function createTransientRenderAssets(T, parcelEntries) {
  const roots = [createHeavedAsphaltRim(3),createFeatheredRadialSootDecal(3),createFeatheredRadialSootDecal(3,true)];
  // These layouts first appear after starting Wave 6 or moving traffic at
  // night. Keep detached representatives resident across visual resets.
  const subwaySteel = new T.Mesh(new T.CylinderGeometry(.22,.26,.18,12),createSubwaySteelMaterial());
  const headlight = createRoadHeadlightBeam(T,3.7);
  const lateObjects = [subwaySteel,headlight];
  const owned = collectCraterResources([...roots,...lateObjects]);
  const objects = [];
  for (const root of roots) root.traverse(object=>{if (object.material) objects.push(object);});

  const parcel = new T.Group();
  const variants = new Set();
  for (const entry of parcelEntries) {
    if (variants.size === MAX_PARCEL_VARIANTS) break;
    entry.model?.traverse(object=>{
      if (!object.isMesh || object.isSkinnedMesh || variants.size === MAX_PARCEL_VARIANTS) return;
      for (const material of [object.material].flat()) {
        if (!material || variants.size === MAX_PARCEL_VARIANTS) break;
        const key = [material.type,material.side,material.transparent,material.vertexColors,material.fog,
          Boolean(material.map),Boolean(material.alphaMap),Boolean(material.normalMap),Boolean(material.emissiveMap),
          material.customProgramCacheKey(),object.isInstancedMesh,Boolean(object.instanceColor),
          object.geometry.attributes.color?.itemSize].join('/');
        if (variants.has(key)) continue;
        variants.add(key);
        const mesh = object.isInstancedMesh ? new T.InstancedMesh(object.geometry,material,1) : new T.Mesh(object.geometry,material);
        if (object.instanceColor) mesh.setColorAt(0,new T.Color());
        mesh.receiveShadow = object.receiveShadow;
        parcel.add(mesh);
      }
    });
  }
  const mask = createParcelDamageMask(T,parcel,emptyBounds);
  const parcelObjects = parcel.children.slice();
  return {
    objects:[...objects,...parcelObjects,...lateObjects],
    // One real rim surface, both cached scorch textures, and the parcel
    // layouts are sufficient for the small driver-residency pass.
    residency:[...objects.filter(object=>object.isMesh).slice(0,1),...roots.slice(1),...parcelObjects,...lateObjects],
    dispose(){
      mask.dispose();
      for (const object of parcelObjects) if (object.isInstancedMesh) object.dispose();
      parcel.clear();
      releaseCraterResources(owned);
    }
  };
}
