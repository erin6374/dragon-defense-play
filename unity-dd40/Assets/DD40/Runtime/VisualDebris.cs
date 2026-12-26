using UnityEngine;
using System.Collections.Generic;

namespace DD40 {
    // Presentation-only requests. No damage, ownership, structural inference, or real-world mapping.
    public struct CosmeticBurst {
        public Vector3 Position;
        public int Count, Seed;
        public Color Tint;
    }
    public interface IVisualDebrisSink { void Play(CosmeticBurst burst); void Clear(); }
    public sealed class VisualDebris : MonoBehaviour, IVisualDebrisSink {
        struct Piece { public GameObject Object; public Rigidbody Body; public float Born; }
        readonly List<Piece> pieces=new List<Piece>();
        public int Budget=72;
        Material rock,glint;
        public void Initialize(){
            rock=Paint(new Color(.35f,.31f,.43f));glint=Paint(new Color(.96f,.59f,.24f));
        }
        static Material Paint(Color c){
            var s=Shader.Find("Universal Render Pipeline/Lit")??Shader.Find("Standard");
            var m=new Material(s);m.color=c;return m;
        }
        public void Play(CosmeticBurst burst){
            if(!rock)Initialize();
            var random=new System.Random(burst.Seed);
            for(int j=0;j<Mathf.Min(burst.Count,18);j++){
                if(pieces.Count>=Budget){Destroy(pieces[0].Object);pieces.RemoveAt(0);}
                var g=GameObject.CreatePrimitive(PrimitiveType.Cube);g.name="Cosmetic crystal shard";
                g.transform.SetParent(transform);g.transform.position=burst.Position;
                float a=(float)random.NextDouble();g.transform.localScale=Vector3.one*Mathf.Lerp(.27f,.62f,a);
                g.transform.rotation=Quaternion.Euler(a*270,j*67,j*37);
                g.GetComponent<Renderer>().sharedMaterial=j%3==0?glint:rock;
                var r=g.AddComponent<Rigidbody>();r.mass=.5f;r.linearDamping=.2f;r.angularDamping=.3f;
                r.linearVelocity=new Vector3((float)random.NextDouble()*6-3,3+(float)random.NextDouble()*5,(float)random.NextDouble()*4-2);
                r.angularVelocity=new Vector3(j*.13f,2,3);pieces.Add(new Piece{Object=g,Body=r,Born=Time.time});
            }
        }
        void Update(){
            for(int i=pieces.Count-1;i>=0;i--){
                var p=pieces[i];if(!p.Object){pieces.RemoveAt(i);continue;}
                float age=Time.time-p.Born;
                if(age>25){Destroy(p.Object);pieces.RemoveAt(i);continue;}
                // Free the solver while retaining the actual final orientation.
                if(p.Body&&age>2&&p.Body.IsSleeping()){Destroy(p.Body);p.Body=null;pieces[i]=p;}
            }
        }
        public void Clear(){foreach(var p in pieces)if(p.Object)Destroy(p.Object);pieces.Clear();}
        void OnDestroy(){Clear();if(rock)Destroy(rock);if(glint)Destroy(glint);}
    }
}
