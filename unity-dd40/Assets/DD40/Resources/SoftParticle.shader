Shader "DD40/SoftParticle" {
 Properties {
  _MaskTex("Scenic mask", 2D) = "white" {}
  _MaskStrength("Mask strength", Range(0,1)) = 0
 }
 SubShader {
  Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent"}
  Pass {
   Tags {"LightMode"="UniversalForward"} Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   TEXTURE2D(_MaskTex); SAMPLER(sampler_MaskTex);
   CBUFFER_START(UnityPerMaterial)
   float _MaskStrength;
   CBUFFER_END
   struct A {float4 positionOS:POSITION;float2 uv:TEXCOORD0;float4 color:COLOR;};
   struct V {float4 positionCS:SV_POSITION;float2 uv:TEXCOORD0;float4 color:COLOR;};
   V vert(A a){V o;o.positionCS=TransformObjectToHClip(a.positionOS.xyz);o.uv=a.uv;o.color=a.color;return o;}
   half4 frag(V i):SV_Target{half d=length(i.uv*2-1);half m=SAMPLE_TEXTURE2D(_MaskTex,sampler_MaskTex,i.uv).a;return half4(i.color.rgb,i.color.a*pow(saturate(1-d*d),1.2)*lerp(1,m,_MaskStrength));}
   ENDHLSL
  }
 }
}
