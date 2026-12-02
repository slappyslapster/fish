import sys,glob
from PIL import Image
d=sys.argv[1];fs=sorted(glob.glob(d+'/*.png'));ims=[Image.open(f) for f in fs];w,h=ims[0].size
g=Image.new('RGB',(w*2,h*((len(ims)+1)//2)));[g.paste(im,((i%2)*w,(i//2)*h)) for i,im in enumerate(ims)]
s=float(sys.argv[3]) if len(sys.argv)>3 else 0.5
g.resize((int(g.width*s),int(g.height*s))).save(sys.argv[2])
