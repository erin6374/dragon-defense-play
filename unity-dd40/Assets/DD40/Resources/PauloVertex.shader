Shader "DD40/PauloVertex" {
 Properties {
  _BaseColor("Base Color", Color)=(1,1,1,1)
  _VertexWeight("Vertex Color Mix",Range(0,1))=0
  _EmissionColor("Emission",Color)=(0,0,0,1)
  _Cull("Cull",Float)=2
 }
 SubShader {
  Tags {"RenderType"="Opaque" "RenderPipeline"="UniversalPipeline"}
  Pass {
   Tags {"LightMode"="UniversalForward"}
   Cull [_Cull]
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   CBUFFER_START(UnityPerMaterial)
    float4 _BaseColor,_EmissionColor;
    float _VertexWeight;
   CBUFFER_END
   struct A {float4 positionOS:POSITION; float3 normalOS:NORMAL; float4 color:COLOR;};
   struct V {float4 positionCS:SV_POSITION; float3 normalWS:TEXCOORD0; float4 color:COLOR;};
   V vert(A a){V o;o.positionCS=TransformObjectToHClip(a.positionOS.xyz);o.normalWS=TransformObjectToWorldNormal(a.normalOS);o.color=a.color;return o;}
   half4 frag(V i):SV_Target {Light l=GetMainLight();half lam=abs(dot(normalize(i.normalWS),l.direction));half3 color=_BaseColor.rgb*lerp(half3(1,1,1),i.color.rgb,_VertexWeight);return half4(color*(.35+lam*.65*l.color)+_EmissionColor.rgb,1);}
   ENDHLSL
  }
 }
 Fallback "Standard"
}
