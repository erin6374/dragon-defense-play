// FC-G06: pure presentation/physical debris plan; no damage authority.
export function contactOutcome(contact,meteor,contactId){
 if(!contact?.point||!contactId||!Number.isFinite(meteor?.size)||meteor.size<=0)throw Error('Invalid impact');
 const position={...contact.point}, velocity={x:meteor.velocity?.x??0,y:meteor.velocity?.y??0,z:meteor.velocity?.z??0};
 if(![position.x,position.y,position.z,velocity.x,velocity.y,velocity.z].every(Number.isFinite))throw Error('Invalid impact vector');
 const owner=contact.kind==='school'?'school':contact.building?.id!=null?`${contact.kind}:${contact.building.id}`:null;
 const background=meteor.background===true;
 const structural=contact.kind==='building'||contact.kind==='school'||contact.kind==='expansion';
 const surface=contact.surface??'unknown';
 const pieces=[];
 // Secondary physical debris is non-authoritative: never charge the parent damage twice.
 if(!background&&structural&&meteor.size>=3.6&&!meteor.secondary&&['roof','facade','breach'].includes(surface)){
  const count=Math.min(6,Math.floor(meteor.size));
  for(let i=0;i<count;i++){
   const angle=2*Math.PI*i/count;
   pieces.push({id:`${contactId}:piece:${i}`,parentId:meteor.id??contactId,position:{...position},velocity:{x:velocity.x*.25+Math.cos(angle)*2.4,y:-Math.max(2,Math.abs(velocity.y)*.25),z:velocity.z*.25+Math.sin(angle)*2.4},size:Math.min(1.2,meteor.size*.22),damageAuthority:false});
  }
 }
 return {id:contactId,parentId:meteor.parentId??null,meteorId:meteor.id??null,owner,surface,position,velocity,size:meteor.size,background,groundCrater:!background&&contact.kind==='ground',pieces};
}
