// Recessed masonry behind the segmented side party walls of the original
// Tech Freire FBX. Bounds use the corrected Y-up FBX coordinates, before fit.
// The outside faces sit behind the existing masonry and its projecting piers.
// Stop short of the Broad Street glazing and the rear service elevation.
export const SCHOOL_SIDE_MASONRY = [
 {name:'north-party-wall',min:[-26.15,0,-105.91],max:[-25.10,73.14,43.02]},
 {name:'north-front-return',min:[-26.77,0,-26.18],max:[-26.13,43.04,43.02]},
 {name:'south-party-wall',min:[42.08,0,-104.88],max:[43.09,73.14,43.02]},
 {name:'south-front-return',min:[43.07,0,-30.50],max:[43.72,43.04,43.02]},
];

export function createSchoolSideMasonry(THREE){
 const material=new THREE.MeshStandardMaterial();
 material.name='__DEFAULT'; // Use the same brick palette as the original party wall.
 return SCHOOL_SIDE_MASONRY.map(({name,min,max})=>{
  const dimensions=max.map((value,axis)=>value-min[axis]);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...dimensions),material);
  mesh.name=`school-side-brick-${name}`;
  mesh.position.fromArray(max.map((value,axis)=>(value+min[axis])/2));
  mesh.updateMatrix();
  return mesh;
 });
}
