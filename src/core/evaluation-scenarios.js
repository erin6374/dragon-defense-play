export const evaluationBaseline = '37ad25b16c645f32d7f8ed3959bee184df75d7f6';

export const evaluationScenarios = [
 {id:'launch', label:'Startup and architecture', changed:true, browser:true, panel:true},
 {id:'destruction', label:'Building damage and repair', changed:true, browser:true, panel:true},
 {id:'progression', label:'Wave 3 progression', changed:true, browser:true, panel:true},
 {id:'rescue', label:'Chinook safe departure', changed:true, panel:true},
 {id:'flight', label:'Paulo movement and pose', changed:false, panel:true},
 {id:'finale', label:'Wave 15 satellite victory', changed:false, browser:true},
 {id:'corridor', label:'PERF07 corridor comparison', changed:false, browser:true},
];

export const damageStages = [5,20,35,50,65,80,95,100];

export function selectEvaluationScenarios(mode, feature, runner){
 if(!['new','full','individual'].includes(mode))throw new RangeError('Unknown benchmark mode');
 const selected=evaluationScenarios.filter(item=>item[runner]&&
  (mode==='full'||(mode==='new'?item.changed:item.id===feature)));
 if(!selected.length)throw new RangeError('No matching benchmark scenario');
 return selected;
}
