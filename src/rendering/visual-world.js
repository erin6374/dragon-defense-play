// T04 first playable visual checkpoint. No geometry, postprocessing, or input ownership.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function visualWorldProfile(darkness,altitudeRatio,enabled,streetView){
 const d=clamp(Number.isFinite(darkness)?darkness:0,0,1),alt=clamp(Number.isFinite(altitudeRatio)?altitudeRatio:0,0,1);
 const baseFog=(.00105+d*.00020)*(1+Math.pow(alt,1.2)*1.4),baseSky=.14+alt*.22;
 const weight=enabled&&streetView?1-clamp(alt*4,0,1):0;
 return {weight,fogDensity:baseFog+weight*(.00068-d*.00046),skylineOpacity:baseSky+weight*(.065-d*.035),
  cameraY:-2*weight,cameraTargetY:-1.1*weight,lightWeight:weight};
}
export function fogFraction(density,distance){return 1-Math.exp(-Math.pow(density*distance,2));}
