import {stormCloudHeights} from '../simulation/meteor-storm-plan.js';

export const stormSurfaceWetness = {value:0};

const wakeCount = 4;
const wakeLifetime = 8.5;

export function createWorldStorm(THREE, scene) {
  const geometry = new THREE.PlaneGeometry(2260, 1500);
  geometry.rotateX(-Math.PI / 2);
  const layers = stormCloudHeights.map((height, index) => {
    const wakes = Array.from({length:wakeCount}, () => new THREE.Vector4(0, 0, 0, 0));
    const uniforms = {
      density:{value:0}, darkness:{value:0}, time:{value:0}, band:{value:index}, wakes:{value:wakes}
    };
    const material = new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide,
      vertexShader:`varying vec2 mapXZ;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          mapXZ = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader:`uniform float density, darkness, time, band;
        uniform vec4 wakes[${wakeCount}];
        varying vec2 mapXZ;
        float hash(vec2 p) {
          return fract(sin(dot(p,vec2(37.21,91.13)))*21782.13);
        }
        float noise2(vec2 p) {
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        void main() {
          vec2 flow = vec2(2.5+band*1.4, .7-band*.42);
          vec2 p = (mapXZ - flow*time) / vec2(102.+band*14.,63.+band*13.);
          p += vec2(band*6.1,band*9.2);
          float field = noise2(p)*.68 + noise2(p*2.14+7.)*.32;
          float cloud = smoothstep(.30,.76,field);
          float light = 0., wisp = 0.;
          for(int i=0;i<${wakeCount};i++){
            vec4 wake = wakes[i];
            if(wake.w>0.){
              float age=1.-wake.w;
              vec2 delta=mapXZ-wake.xy-flow*age*8.5;
              float radius=wake.z*(1.+age*.56);
              float radial=length(delta)/radius;
              float cut=(1.-smoothstep(.35,1.,radial))*wake.w;
              cloud *= 1.-cut*.96;
              wisp += smoothstep(.64,.98,radial)*(1.-smoothstep(1.04,1.55,radial))*wake.w*field;
              light += (1.-smoothstep(.10,1.65,radial))*pow(wake.w,4.);
            }
          }
          float edge=1.-smoothstep(.72,1.,max(abs(mapXZ.x/1130.),abs((mapXZ.y+200.)/750.)));
          vec3 shade = mix(vec3(.25,.31,.38),vec3(.69,.75,.81),field);
          shade = mix(shade,shade*vec3(.29,.36,.48),darkness);
          shade += vec3(.94,.48,.16)*light*.88 + vec3(.32,.38,.44)*wisp*.32;
          float opacity = min(.78,(cloud*.69+wisp*.23)*density*edge);
          if(opacity < .012) discard;
          gl_FragColor=vec4(shade,opacity);
          #include <colorspace_fragment>
        }`
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'world-storm-layer-'+index;
    mesh.position.set(0,height,-200);
    mesh.visible = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return {height,mesh,uniforms,wakes,next:0};
  });

  let intensity = 0, time = 0, crossings = 0, last = null;
  return {
    setIntensity(target) {
      intensity = Number.isFinite(target)?Math.max(0,Math.min(1,target)):0;
    },
    update(dt, enabled, quality, target=1, darkness=0) {
      const goal=enabled?Math.max(0,Math.min(1,Number.isFinite(target)?target:1)):0;
      const safeDt=Number.isFinite(dt)?Math.max(0,dt):0;
      intensity += (goal-intensity)*(1-Math.exp(-safeDt*.75));
      if(Math.abs(goal-intensity)<.001)intensity=goal;
      time += dt;
      for (const [index,layer] of layers.entries()) {
        layer.mesh.visible = intensity > .01 && (quality !== 'mobile' || index !== 1);
        layer.uniforms.density.value = intensity;
        layer.uniforms.darkness.value = Math.max(0,Math.min(1,darkness));
        layer.uniforms.time.value = time;
        for (const wake of layer.wakes) wake.w = Math.max(0,wake.w-dt/wakeLifetime);
      }
      return intensity;
    },
    cross(from, to, size) {
      if (intensity < .08 || from.y <= to.y) return;
      for (const layer of layers) {
        if (!layer.mesh.visible || from.y < layer.height || to.y >= layer.height) continue;
        const t = (from.y-layer.height)/(from.y-to.y);
        const x = from.x + (to.x-from.x)*t, z = from.z + (to.z-from.z)*t;
        const radius = Math.min(39, 10+size*2.6);
        layer.wakes[layer.next].set(x,z,radius,1);
        layer.next = (layer.next+1)%wakeCount;
        crossings++;
        last = {x,y:layer.height,z,radius,seconds:time};
      }
    },
    reset() {
      intensity = 0;
      crossings = 0;
      time = 0;
      last = null;
      for (const layer of layers) {
        layer.mesh.visible = false;
        layer.next = 0;
        for (const wake of layer.wakes) wake.w = 0;
      }
    },
    snapshot() {
      return {intensity,crossings,last,
        layers:layers.map(layer=>({height:layer.height,visible:layer.mesh.visible,
          wakes:layer.wakes.filter(wake=>wake.w>0).length}))};
    }
  };
}
