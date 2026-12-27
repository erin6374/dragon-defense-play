#include <cmath>
#include <cstdio>
#include <algorithm>
using namespace std;
struct V{float x,y,z,c[3];};
const int W=1280,H=720;
unsigned char rgb[H*W*3];float dep[W*H],m[24];V city[3000000],rig[100000];
int readin(const char* file,void* data,int size,int count){FILE *f=fopen(file,"rb");int n=fread(data,size,count,f);fclose(f);return n;}
void draw(V*verts,int n,bool actor){
 for(int j=0;j<n;j+=3){
 V v[3];bool ok=true;
 for(int q=0;q<3;q++){
 V p=verts[j+q];float a[4];for(int k=0;k<4;k++)a[k]=m[k]*p.x+m[k+4]*p.y+m[k+8]*p.z+m[k+12];
 if(a[3]<2){ok=false;break;}
 v[q]=p;v[q].x=(1+a[0]/a[3])*W*.5;v[q].y=(1-a[1]/a[3])*H*.5;v[q].z=1/a[3];
 }
 if(!ok)continue;
 V a=v[0],b=v[1],c=v[2];
 float x1=b.x-a.x,x2=c.x-a.x,y1=b.y-a.y,y2=c.y-a.y,D=x1*y2-x2*y1;if(abs(D)<.001)continue;
 int xmax=min(W-1,(int)max({a.x,b.x,c.x})),ymax=min(H-1,(int)max({a.y,b.y,c.y}));
 for(int y=max(0,(int)min({a.y,b.y,c.y}));y<=ymax;y++)for(int x=max(0,(int)min({a.x,b.x,c.x}));x<=xmax;x++){
 float u=((x-a.x)*y2-(y-a.y)*x2)/D,w=((y-a.y)*x1-(x-a.x)*y1)/D,t=1-u-w;
 if(u<0||w<0||t<0)continue;
 int h=y*W+x;float z=t*a.z+u*b.z+w*c.z;if(z<=dep[h])continue;dep[h]=z;
 const float fog=actor?0:clamp((1/z-70)/580,.0f,.85f);
 for(int l=0;l<3;l++)rgb[3*h+l]=min(255.f,(1-fog)*255*(t*a.c[l]+u*b.c[l]+w*c.c[l])+fog*(139+25*l));
 }}
}
int main(){
 int n=readin("frames/city",city,sizeof(V),3000000);
 for(int i=0;i<150;i++){
 char filename[48];sprintf(filename,"frames/cam%d",i);readin(filename,m,4,24);
 for(int j=0;j<W*H;j++){dep[j]=0;float u=min(1.f,(j/W)/430.f);rgb[3*j]=43+121*u;rgb[3*j+1]=79+116*u;rgb[3*j+2]=123+91*u;}
 draw(city,n,false);if(m[16])fill_n(dep,W*H,0);
 sprintf(filename,"frames/d%d",i);int k=readin(filename,rig,sizeof(V),100000);draw(rig,k,true);
 fwrite(rgb,1,sizeof rgb,stdout);
 }}
