Shader "DD40/GuardianSky" {
 Properties { _Night("Evening transition", Range(0,1))=0 }
 SubShader {
  Tags {"Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" "RenderPipeline"="UniversalPipeline"}
  Cull Off ZWrite Off
  Pass {
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   CBUFFER_START(UnityPerMaterial)
    float _Night;
   CBUFFER_END
   struct A {float4 positionOS:POSITION;};
   struct V {float4 positionCS:SV_POSITION;float3 ray:TEXCOORD0;};
   V vert(A i){V o;o.positionCS=TransformObjectToHClip(i.positionOS.xyz);o.ray=i.positionOS.xyz;return o;}
   float hash21(float2 p){return frac(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
   float clouds(float2 p){float2 q=floor(p),f=frac(p);f=f*f*(3-2*f);return lerp(lerp(hash21(q),hash21(q+float2(1,0)),f.x),lerp(hash21(q+float2(0,1)),hash21(q+1),f.x),f.y);}
   half4 frag(V i):SV_Target {
    float3 d=normalize(i.ray);float h=saturate(d.y);float k=smoothstep(0,.72,h);
    float3 horizon=lerp(float3(.57,.44,.37),float3(.09,.13,.25),_Night);
    float3 zenith=lerp(float3(.11,.24,.42),float3(.018,.039,.092),_Night);
    float3 col=lerp(horizon,zenith,k);
    float2 uv=d.xz/max(.15,d.y+.28);
    float n=clouds(uv*3.6)*.58+clouds(uv*7.2)*.28+clouds(uv*14.4)*.14;
    float veil=smoothstep(.50,.76,n)*smoothstep(.01,.16,h)*(1-smoothstep(.60,.97,h));
    col=lerp(col,lerp(float3(.70,.55,.48),float3(.13,.18,.30),_Night),veil*.55);
    float moon=pow(saturate(dot(d,normalize(float3(.52,.42,.74)))),2300);
    float halo=pow(saturate(dot(d,normalize(float3(.52,.42,.74)))),90);
    col+=lerp(float3(.44,.19,.065),float3(.55,.66,.90),_Night)*(halo*.12+moon*.75);
    return half4(max(col,0),1);
   }
   ENDHLSL
  }
 }
}
