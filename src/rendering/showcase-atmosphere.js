// Camera projection from the corrected AG adapter, without a second city layer.
import {createExpansion3VisualUniforms,patchExpansion3Material,unpatchExpansion3Materials,createCorridorOutlineMaterial} from './expansion3-atmosphere-exp.js';
export function createShowcaseAtmosphere(T) {
 const uniforms=createExpansion3VisualUniforms(T),q=new T.Quaternion(),eye=new T.Vector3(),focus=new T.Vector3();
 uniforms.uAtmosEnabled.value=1;
 return {
  patch(material,role,corridorFade=false){return patchExpansion3Material(material,role,uniforms,{corridorFade});},
  createOutlineMaterial(){return createCorridorOutlineMaterial(T,uniforms);},
  update(camera,{darkness=0,t04Weight=0,hazeColor,forceWestCorridor=false,apertureEnabled=true,minAlpha=0,apertureWeight=1.0,outlinesVisible=false,focusWorld=null}={}){
   camera.getWorldPosition(eye);camera.getWorldQuaternion(q);
   const f=uniforms.uCorridorForward.value.set(0,0,-1).applyQuaternion(q).normalize();
   uniforms.uCorridorRight.value.set(1,0,0).applyQuaternion(q).normalize();
   uniforms.uCorridorUp.value.set(0,1,0).applyQuaternion(q).normalize();
   const aspect=Math.max(.42,Math.min(2.8,camera.aspect||16/9));
   const halfV=Math.tan((camera.fov||52)*Math.PI/360)/Math.max(.4,camera.zoom||1);
   const limit=eye.z>10?Math.min(260,(eye.z-10)/Math.max(.25,-f.z)):18;
   uniforms.uCamPos.value.copy(eye);
   uniforms.uCorridorProj.value.set(halfV*aspect,halfV,2,limit);
   // The central aperture preserves the combat corridor; a smaller local
   // aperture follows Paulo's projected sightline when he moves off-center.
   const ray=uniforms.uCorridorFocus.value;
   ray.set(0,0,0,0);
   if(focusWorld&&Number.isFinite(focusWorld.x)&&Number.isFinite(focusWorld.y)&&Number.isFinite(focusWorld.z)){
    focus.copy(focusWorld).sub(eye);const depth=focus.dot(f);
    if(depth>3){
     ray.set(focus.dot(uniforms.uCorridorRight.value)/(depth*halfV*aspect),
      focus.dot(uniforms.uCorridorUp.value)/(depth*halfV),depth,1);
    }
   }
   const activeEye=apertureEnabled&&!forceWestCorridor&&eye.y<92&&eye.z>=18;
   uniforms.uCorridorEye.value.set(eye.x,eye.y,eye.z,activeEye?1:0);
   uniforms.uMinAlpha.value=Math.max(0,Math.min(1,minAlpha));
   uniforms.uApertureWeight.value=apertureEnabled?Math.max(0,Math.min(1,apertureWeight)):0;
   uniforms.uOutlineEnabled.value=apertureEnabled&&outlinesVisible?1:0;
   uniforms.uDarkness.value=Math.max(0,Math.min(1,darkness));
   uniforms.uT04Weight.value=Math.max(0,Math.min(1,t04Weight));
   if(hazeColor)uniforms.uHazeColor.value.copy(hazeColor);
  },
  snapshot:()=>({eye:uniforms.uCorridorEye.value.toArray(),projection:uniforms.uCorridorProj.value.toArray(),focus:uniforms.uCorridorFocus.value.toArray(),forward:uniforms.uCorridorForward.value.toArray(),minAlpha:uniforms.uMinAlpha.value,apertureWeight:uniforms.uApertureWeight.value,outlineEnabled:uniforms.uOutlineEnabled.value,patched:uniforms._patched.size}),
  dispose:()=>unpatchExpansion3Materials(uniforms)
 };
}
