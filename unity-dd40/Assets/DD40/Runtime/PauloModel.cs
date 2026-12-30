using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using UnityEngine;
using UnityEngine.Rendering;

namespace DD40 {
    public sealed class PauloModel : MonoBehaviour {
        [Serializable] class Model { public int schema; public Node[] nodes; public Geo[] meshes; public Mat[] materials; public string[] anchorIds; public Clip[] clips; public Panel[] membranes; }
        [Serializable] class Panel { public int mesh,side,segments,radial; }
        [Serializable] class Node { public string id; public int parent,mesh,material; public float[] translation,rotation,scale; }
        [Serializable] class Geo { public float[] positions,normals,colors; public int[] indices; }
        [Serializable] class Mat { public float[] color,emission; public float emissionIntensity,roughness,metalness; public bool doubleSided,vertexColors; }
        [Serializable] class Clip { public string name; public float duration; public Sample[] samples; }
        [Serializable] class Sample { public float time; public float[] rotations,translations; }
        Model data; Transform[] bones; Mesh[] meshes; Material[] materials; float elapsed,fireElapsed,fireWeight; bool firing; readonly Dictionary<string,Clip> clips=new Dictionary<string,Clip>();
        Vector3[][] rest,vertices; float phase,intensity; WingCycle wingCycle; int membraneTick;
        public int MembraneCount => data?.membranes?.Length ?? 0;
        public Transform Mouth { get; private set; }
        public bool Ready { get; private set; }
        public float AnimationClock=>elapsed;
        public float WingPhase=>wingCycle.Phase;
        public float FireLayerWeight=>fireWeight;
        static Vector3 V(float[] a,int i=0)=>new Vector3(a[i],a[i+1],a[i+2]);
        static Quaternion Q(float[] a,int i=0)=>new Quaternion(a[i],a[i+1],a[i+2],a[i+3]).normalized;
        public void Initialize(){
            if(Ready)return;
            var resource=Resources.Load<TextAsset>("PauloFC14");
            if(!resource)resource=Resources.Load<TextAsset>("PauloFC12");
            if(!resource)throw new InvalidOperationException("Missing FC14 and FC12 model exports.");
            using(var stream=new MemoryStream(resource.bytes))
            using(var gzip=new GZipStream(stream,CompressionMode.Decompress))
            using(var reader=new StreamReader(gzip)) data=JsonUtility.FromJson<Model>(reader.ReadToEnd());
            if(data.schema!=1&&data.schema!=2)throw new InvalidOperationException("Unsupported model schema.");
            foreach(var clip in data.clips)clips.Add(clip.name,clip);
            meshes=new Mesh[data.meshes.Length]; materials=new Material[data.materials.Length];
            for(int i=0;i<meshes.Length;i++){
                var g=data.meshes[i];var m=new Mesh{name="FC12_mesh_"+i};
                int count=g.positions.Length/3; if(count>65535)m.indexFormat=IndexFormat.UInt32;
                var vertices=new Vector3[count];var normals=new Vector3[count];
                for(int j=0;j<count;j++){vertices[j]=V(g.positions,j*3);normals[j]=V(g.normals,j*3);}
                m.vertices=vertices;m.normals=normals;m.triangles=g.indices;
                if(g.colors.Length==count*3){
                    var colors=new Color[count];for(int j=0;j<count;j++)colors[j]=new Color(g.colors[j*3],g.colors[j*3+1],g.colors[j*3+2],1);m.colors=colors;
                }
                m.RecalculateBounds();meshes[i]=m;
            }
            for(int i=0;i<materials.Length;i++){
                var a=data.materials[i];var shader=Resources.Load<Shader>("PauloVertex")??Shader.Find("Universal Render Pipeline/Lit")??Shader.Find("Standard");
                var m=new Material(shader){name="FC12_material_"+i};
                var c=new Color(a.color[0],a.color[1],a.color[2],1);
                if(m.HasProperty("_BaseColor"))m.SetColor("_BaseColor",c);if(m.HasProperty("_Color"))m.SetColor("_Color",c);
                if(m.HasProperty("_VertexWeight"))m.SetFloat("_VertexWeight",a.vertexColors?1:0);
                if(m.HasProperty("_Cull"))m.SetFloat("_Cull",a.doubleSided?0:2);
                if(m.HasProperty("_Smoothness"))m.SetFloat("_Smoothness",1-a.roughness);
                if(m.HasProperty("_Metallic"))m.SetFloat("_Metallic",a.metalness);
                if(m.HasProperty("_EmissionColor")){m.SetColor("_EmissionColor",new Color(a.emission[0],a.emission[1],a.emission[2])*a.emissionIntensity);m.EnableKeyword("_EMISSION");}
                materials[i]=m;
            }
            var nodes=new Transform[data.nodes.Length];var ids=new Dictionary<string,Transform>();
            for(int i=0;i<nodes.Length;i++){
                var n=data.nodes[i];var go=new GameObject(n.id); var t=go.transform;
                t.SetParent(n.parent<0?transform:nodes[n.parent],false);t.localPosition=V(n.translation);
                t.localRotation=Q(n.rotation);t.localScale=V(n.scale);nodes[i]=t;ids.Add(n.id,t);
                if(n.mesh>=0){go.AddComponent<MeshFilter>().sharedMesh=meshes[n.mesh];go.AddComponent<MeshRenderer>().sharedMaterial=materials[n.material];}
            }
            bones=Array.ConvertAll(data.anchorIds,id=>ids[id]);Mouth=ids["mouth"];
            rest=new Vector3[MembraneCount][];vertices=new Vector3[MembraneCount][];
            for(int i=0;i<MembraneCount;i++){var m=meshes[data.membranes[i].mesh];m.MarkDynamic();rest[i]=m.vertices;vertices[i]=(Vector3[])rest[i].Clone();}
            Ready=true;
        }
        // Compatibility entry point for the original asset validation.
        public void Animate(string clip,float dt)=>AnimateFlight(clip=="fire"?"hover":clip,clip=="fire",dt);
        public void ResetAnimation(){elapsed=fireElapsed=fireWeight=phase=intensity=0;firing=false;membraneTick=0;wingCycle.Reset();}
        static void Samples(Clip c,float time,out Sample a,out Sample b,out float u){
            float t=Mathf.Repeat(time,c.duration)/c.duration*(c.samples.Length-1);
            int i=Mathf.Min(c.samples.Length-2,Mathf.FloorToInt(t));u=t-i;a=c.samples[i];b=c.samples[i+1];
        }
        public void AnimateFlight(string locomotion,bool fire,float dt){
            if(!Ready)return;
            if(!clips.TryGetValue(locomotion,out var c)&&!clips.TryGetValue("glide",out c))return;
            // Shared clip clock preserves wing phase through changes of locomotion.
            elapsed+=dt;wingCycle.Advance(dt,c.duration);
            fireWeight=Mathf.Lerp(fireWeight,fire?1:0,1-Mathf.Exp(-dt*10));
            if(fire&&!firing)fireElapsed=0;firing=fire;if(fire||fireWeight>.001f)fireElapsed+=dt;
            Samples(c,wingCycle.Phase*c.duration,out var a,out var b,out float u);
            Sample fa=null,fb=null;float fu=0;
            if(fireWeight>.001f&&clips.TryGetValue("fire",out var fireClip))Samples(fireClip,fireElapsed,out fa,out fb,out fu);
            float mix=1-Mathf.Exp(-dt*14);
            for(int k=0;k<bones.Length;k++){
                var p=Vector3.Lerp(V(a.translations,k*3),V(b.translations,k*3),u);
                var r=Quaternion.Slerp(Q(a.rotations,k*4),Q(b.rotations,k*4),u);
                string id=data.anchorIds[k];
                if(fa!=null&&(id=="neck"||id=="head"||id=="jaw"||id=="mouth")){
                    var fp=Vector3.Lerp(V(fa.translations,k*3),V(fb.translations,k*3),fu);
                    var fr=Quaternion.Slerp(Q(fa.rotations,k*4),Q(fb.rotations,k*4),fu);
                    p=Vector3.Lerp(p,fp,fireWeight);r=Quaternion.Slerp(r,fr,fireWeight);
                }
                bones[k].localPosition=Vector3.Lerp(bones[k].localPosition,p,mix);
                bones[k].localRotation=Quaternion.Slerp(bones[k].localRotation,r,mix);
            }
            AnimateMembranes(locomotion,dt);
        }
        void AnimateMembranes(string clip,float dt){
            phase+=dt;float target=clip=="glide"?.35f:clip=="dive"?.22f:clip=="climb"?1.12f:clip=="hover"?1.08f:clip=="boost"?.18f:.62f;
            intensity=Mathf.Lerp(intensity,target,1-Mathf.Exp(-dt*5));
            bool normals=(membraneTick++%6)==0;
            for(int k=0;k<MembraneCount;k++){
                var p=data.membranes[k];
                for(int j=0;j<=p.radial;j++)for(int i=0;i<=p.segments;i++){
                    float v=(float)j/p.radial,u=(float)i/p.segments,e=Mathf.Sin(Mathf.PI*u)*Mathf.Sin(Mathf.PI*v);int n=j*(p.segments+1)+i;
                    var b=rest[k][n];b.y+=e*(.17f+.095f*Mathf.Sin(phase*7-u*3.2f-v*4.1f))*intensity;
                    b.z-=p.side*e*(.12f+.045f*Mathf.Sin(phase*5.2f-u*4+v*3))*intensity;vertices[k][n]=b;
                }
                var m=meshes[p.mesh];m.vertices=vertices[k];if(normals)m.RecalculateNormals();m.RecalculateBounds();
            }
        }
        static void Release(UnityEngine.Object o){if(!o)return;if(Application.isPlaying)Destroy(o);else DestroyImmediate(o);}
        void OnDestroy(){if(meshes!=null)foreach(var m in meshes)Release(m);if(materials!=null)foreach(var m in materials)Release(m);}
    }
}
