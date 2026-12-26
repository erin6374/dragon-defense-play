"""Offline mesh inspection only. Not a Unity screenshot."""
import json, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
from pathlib import Path
import sys
data=json.load(open(sys.argv[1])); output=sys.argv[2]
def matrix(t,q,s):
 x,y,z,w=q
 R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
 M=np.eye(4); M[:3,:3]=R@np.diag(s);M[:3,3]=t;return M
def render(ax,clip,frame,view):
 sample=next(c for c in data['clips'] if c['name']==clip)['samples'][frame]
 frames={id:(sample['translations'][i*3:i*3+3],sample['rotations'][i*4:i*4+4]) for i,id in enumerate(data['anchorIds'])}
 mats=[];alltri=[];allcolors=[];alldepth=[]
 view=np.array(view,float);view/=np.linalg.norm(view);right=np.cross([0,1,0],view);right/=np.linalg.norm(right);up=np.cross(view,right)
 for n in data['nodes']:
  t,q=frames.get(n['id'],(n['translation'],n['rotation']))
  m=matrix(t,q,n['scale']);m=m if n['parent']<0 else mats[n['parent']]@m;mats.append(m)
  if n['mesh']<0: continue
  geo=data['meshes'][n['mesh']];mat=data['materials'][n['material']]
  p=np.array(geo['positions']).reshape(-1,3)@m[:3,:3].T+m[:3,3]; tri=np.array(geo['indices']).reshape(-1,3)
  world=p[tri]; normal=np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]);mag=np.linalg.norm(normal,axis=1);normal/=np.maximum(1e-8,mag[:,None])
  lam=np.abs(normal@np.array([.28,.85,.45]));base=np.array(mat['color'])[None,:]*np.ones((len(tri),3))
  if mat['vertexColors'] and len(geo['colors']):base*=np.array(geo['colors']).reshape(-1,3)[tri].mean(axis=1)
  c=np.clip(base*(.45+.55*lam[:,None])+np.array(mat['emission'])*mat['emissionIntensity'],0,1)**(1/2.2)
  alltri.extend(np.stack((world@right,world@up),axis=-1));allcolors.extend(c);alldepth.extend((world@view).mean(axis=1))
 idx=np.argsort(alldepth);poly=np.array(alltri)[idx]
 ax.add_collection(PolyCollection(poly,facecolors=np.array(allcolors)[idx],edgecolors='none'));ax.autoscale_view();ax.set_aspect('equal');ax.axis('off');ax.set_title(clip.upper()+' • sampled original mesh',color='#f0f3f6',fontsize=12,pad=12)
fig,axs=plt.subplots(2,2,figsize=(12,8),facecolor='#1a2431')
for ax,clip,frame in zip(axs.flat,['hover','glide','climb','dive'],[13,19,14,18]):render(ax,clip,frame,[.6,.22,1])
fig.suptitle('PAULO / FC12 MESH CONVERSION CHECK',color='#fff',fontsize=19,fontweight='bold',y=.97)
fig.text(.5,.025,'Offline geometry projection • actual exported vertices and sampled anchor transforms • not rendered in Unity',ha='center',color='#c0ccdb',fontsize=10)
fig.tight_layout(rect=[0,.045,1,.94]);fig.savefig(output,dpi=140,facecolor=fig.get_facecolor())
