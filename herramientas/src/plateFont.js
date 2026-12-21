// Letra de patente: trazo parejo, angosta y con puntas redondeadas (estilo DIN de las patentes argentinas).
// Cada carácter es una línea central en una celda de 4 × 9 que después se engrosa con Clipper.
import * as T from 'three';
import Clipper from 'clipper-lib';
const arc=(cx,cy,rx,ry,a0,a1,n=14)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*Math.PI/180;return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];});
const loop=(cx,cy,rx,ry)=>({closed:true,pts:arc(cx,cy,rx,ry,0,360,28).slice(0,-1)});
const stadium=()=>({closed:true,pts:[...arc(2,7,2,2,0,180),...arc(2,2,2,2,180,360)]});
const G={
 '0':[stadium()],'O':[stadium()],
 '1':[[[0.7,7.3],[2.4,9],[2.4,0]]],
 '2':[[...arc(2,7,2,2,165,-30),[0,0],[4,0]]],
 '3':[[...arc(2,6.9,1.85,2.1,155,-90),...arc(2,2.35,2,2.35,90,-155)]],
 '4':[[[3,0],[3,9],[0,2.6],[4.1,2.6]]],
 '5':[[[3.8,9],[0.4,9],[0.15,5.05],...arc(2,2.7,2,2.7,118,-155)]],
 '6':[loop(2,2.7,2,2.7),[[3.3,9],[0.25,3.4]]],
 '7':[[[0,9],[4,9],[1.2,0]]],
 '8':[loop(2,6.85,1.75,2.15),loop(2,2.35,2,2.35)],
 '9':[loop(2,6.3,2,2.7),[[3.75,5.6],[0.7,0]]],
 'A':[[[0,0],[2,9],[4,0]],[[0.7,3],[3.3,3]]],
 'B':[[[0,4.7],[2.2,4.7],...arc(2.2,6.85,1.6,2.15,-90,90),[0,9],[0,0],[2.1,0],...arc(2.1,2.35,1.9,2.35,-90,90),[2.1,4.7]]],
 'C':[[...arc(2,7,2,2,10,180),...arc(2,2,2,2,180,350)]],
 'D':[{closed:true,pts:[[0,0],[0,9],[1.5,9],...arc(1.5,6.5,2.5,2.5,90,0),...arc(1.5,2.5,2.5,2.5,0,-90)]}],
 'E':[[[4,9],[0,9],[0,0],[4,0]],[[0,4.6],[3.3,4.6]]],
 'F':[[[4,9],[0,9],[0,0]],[[0,4.6],[3.3,4.6]]],
 'G':[[...arc(2,7,2,2,10,180),...arc(2,2,2,2,180,360),[4,4.3],[2.2,4.3]]],
 'H':[[[0,0],[0,9]],[[4,0],[4,9]],[[0,4.6],[4,4.6]]],
 'I':[[[2,0],[2,9]]],
 'J':[[[4,9],...arc(2,2,2,2,0,-180),[0,3]]],
 'K':[[[0,0],[0,9]],[[4,9],[0,3.2]],[[1.45,5],[4,0]]],
 'L':[[[0,9],[0,0],[4,0]]],
 'M':[[[0,0],[0,9],[2,3.4],[4,9],[4,0]]],
 'N':[[[0,0],[0,9],[4,0],[4,9]]],
 'P':[[[0,0],[0,9],[2,9],...arc(2,6.6,2,2.4,90,-90),[0,4.2]]],
 'Q':[stadium(),[[2.4,2.2],[4.2,-0.3]]],
 'R':[[[0,0],[0,9],[2,9],...arc(2,6.6,2,2.4,90,-90),[0,4.2]],[[2,4.2],[4,0]]],
 'S':[[...arc(2,7,2,2,20,200),...arc(2,2,2,2,20,-160)]],
 'T':[[[0,9],[4,9]],[[2,9],[2,0]]],
 'U':[[[0,9],...arc(2,2,2,2,180,360),[4,9]]],
 'V':[[[0,9],[2,0],[4,9]]],
 'W':[[[0,9],[0.9,0],[2,6],[3.1,0],[4,9]]],
 'X':[[[0,9],[4,0]],[[4,9],[0,0]]],
 'Y':[[[0,9],[2,4.5],[4,9]],[[2,4.5],[2,0]]],
 'Z':[[[0,9],[4,9],[0,0],[4,0]]],
 '-':[[[0.8,4.5],[3.2,4.5]]],'.':[[[1.9,0],[2.1,0]]],'/':[[[0,0],[4,9]]]};
const ACC={'Á':'A','É':'E','Í':'I','Ó':'O','Ú':'U','Ü':'U','Ñ':'N'};
export function plateShapes(text,{stroke=1.5,tracking=0,space=6.4}={}){
 const S=100,open=[],closed=[];let x=0;
 for(const raw of String(text).toUpperCase()){const ch=ACC[raw]||raw;if(ch===' '||!G[ch]){x+=space;continue;}
  const narrow=ch==='I',dx=narrow?-2:0;
  for(const g of G[ch]){const pts=(Array.isArray(g)?g:g.pts).map(([px,py])=>({X:Math.round((px+x+dx)*S),Y:Math.round(py*S)}));(Array.isArray(g)?open:closed).push(pts);}
  x+=(narrow?0:4)+stroke+0.45+tracking;}
 const co=new Clipper.ClipperOffset(2,25);if(open.length)co.AddPaths(open,Clipper.JoinType.jtRound,Clipper.EndType.etOpenRound);if(closed.length)co.AddPaths(closed,Clipper.JoinType.jtRound,Clipper.EndType.etClosedLine);
 const tree=new Clipper.PolyTree();co.Execute(tree,stroke/2*S);
 return Clipper.JS.PolyTreeToExPolygons(tree).map(p=>{const s=new T.Shape(p.outer.map(v=>new T.Vector2(v.X/S,v.Y/S)));s.holes=p.holes.map(h=>new T.Path(h.map(v=>new T.Vector2(v.X/S,v.Y/S))));return s;});}
