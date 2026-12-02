// Engine-neutral actions; later map gamepad, arcade encoders and touch to the same names.
export const ACTIONS=Object.freeze({LEFT:'moveLeft',RIGHT:'moveRight',UP:'moveUp',DOWN:'moveDown',FIRE:'fire',GAS:'releaseGas',DASH:'dash',WIND:'wind',PAUSE:'pause',DEBUG:'debug'});
export const KEY_BINDINGS=Object.freeze({KeyA:ACTIONS.LEFT,ArrowLeft:ACTIONS.LEFT,KeyD:ACTIONS.RIGHT,ArrowRight:ACTIONS.RIGHT,KeyW:ACTIONS.UP,ArrowUp:ACTIONS.UP,KeyS:ACTIONS.DOWN,ArrowDown:ACTIONS.DOWN,Space:ACTIONS.FIRE,KeyF:ACTIONS.GAS,ShiftLeft:ACTIONS.DASH,ShiftRight:ACTIONS.DASH,KeyE:ACTIONS.WIND,KeyP:ACTIONS.PAUSE,F3:ACTIONS.DEBUG});
// An action stays held until its final physical source is released.
export function createInputState(){
 const pressed=new Set(), sources=new Map();
 function press(action,source){
  if(!action)return;
  let held=sources.get(action);
  if(!held){held=new Set();sources.set(action,held);}
  held.add(source);pressed.add(action);
 }
 function release(action,source){
  const held=sources.get(action);
  if(!held)return;
  held.delete(source);
  if(!held.size){sources.delete(action);pressed.delete(action);}
 }
 return {pressed,press,release,
  keyDown(code){const action=KEY_BINDINGS[code];if(action)press(action,'key:'+code);return action;},
  keyUp(code){const action=KEY_BINDINGS[code];if(action)release(action,'key:'+code);return action;},
  isDown(action){return pressed.has(action);},
  clear(){sources.clear();pressed.clear();}
 };
}
