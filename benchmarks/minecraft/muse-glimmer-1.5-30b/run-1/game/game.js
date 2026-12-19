'use strict';
/* BlockCraft — original code. A Minecraft-inspired voxel sandbox.
   No assets from Minecraft are used: every texture is generated
   procedurally at runtime and all sounds are synthesised. */

// ============================== Utils ==============================
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
function hashInt(x,y,seed){let h=(x*374761393+y*668265263+seed*974634211)|0;h=(h^(h>>13))*1274126177;return (h^(h>>16))>>>0;}
function hash01(x,y,seed){return hashInt(x,y,seed)/4294967296;}
function hash3(x,y,z,seed){let h=(x*374761393+y*2246822519+z*3266489917+seed*974634211)|0;h=Math.imul(h^(h>>15),2246822519);h^=h>>13;return (h>>>0)/4294967296;}
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function smooth(t){return t*t*(3-2*t);}
function noise2(x,y,seed){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const a=hash01(xi,yi,seed),b=hash01(xi+1,yi,seed),c=hash01(xi,yi+1,seed),d=hash01(xi+1,yi+1,seed);
  return lerp(lerp(a,b,smooth(xf)),lerp(c,d,smooth(xf)),smooth(yf));
}
function fbm(x,y,seed,oct){let v=0,amp=0.5,f=1;for(let i=0;i<oct;i++){v+=amp*noise2(x*f,y*f,seed+i*101);amp*=0.5;f*=2;}return v;}
const $=id=>document.getElementById(id);

// ============================== Blocks ==============================
const B={AIR:0,GRASS:1,DIRT:2,STONE:3,COBBLE:4,PLANKS:5,LOG:6,LEAVES:7,SAND:8,GRAVEL:9,BEDROCK:10,GLASS:11,BRICK:12,GOLD_ORE:13,IRON_ORE:14,DIAMOND_ORE:15,COAL_ORE:16,STONE_BRICK:17,SANDSTONE:18,SNOW:19,TNT:20,WATER:21,ROSE:22,DANDELION:23,TALLGRASS:24,GLOWSTONE:25,OBSIDIAN:26,PUMPKIN:27,MELON:28,CACTUS:29,CLAY:30,MOSSY_COBBLE:31,LAPIS_ORE:32,REDSTONE_ORE:33,BIRCH_LOG:34,BIRCH_PLANKS:35,SPRUCE_LOG:36,SPRUCE_PLANKS:37};
const TILE_NAMES=['grass_top','grass_side','dirt','stone','cobble','planks','log_side','log_top','leaves','sand','gravel','bedrock','glass','brick','gold_ore','iron_ore','diamond_ore','coal_ore','stone_brick','sandstone','snow_top','snow_side','tnt_side','tnt_top','water','rose','dandelion','tallgrass','glowstone','obsidian','pumpkin_side','pumpkin_top','melon_side','melon_top','cactus','clay','mossy_cobble','lapis_ore','redstone_ore','birch_log_side','birch_log_top','birch_planks','spruce_log_side','spruce_log_top','spruce_planks'];
const TILE_INDEX={}; TILE_NAMES.forEach((n,i)=>TILE_INDEX[n]=i);
function T(name){return TILE_INDEX[name];}
const BLOCKS={};
function defBlock(id,name,tiles,opts={}){BLOCKS[id]={id,name,tiles,solid:opts.solid!==false,transparent:!!opts.transparent,water:!!opts.water,cross:!!opts.cross,icon:opts.icon||tiles.side||tiles.top};}
defBlock(B.GRASS,'Grass Block',{top:T('grass_top'),side:T('grass_side'),bottom:T('dirt')});
defBlock(B.DIRT,'Dirt',{top:T('dirt'),side:T('dirt'),bottom:T('dirt')});
defBlock(B.STONE,'Stone',{top:T('stone'),side:T('stone'),bottom:T('stone')});
defBlock(B.COBBLE,'Cobblestone',{top:T('cobble'),side:T('cobble'),bottom:T('cobble')});
defBlock(B.PLANKS,'Oak Planks',{top:T('planks'),side:T('planks'),bottom:T('planks')});
defBlock(B.LOG,'Oak Log',{top:T('log_top'),side:T('log_side'),bottom:T('log_top')});
defBlock(B.LEAVES,'Oak Leaves',{top:T('leaves'),side:T('leaves'),bottom:T('leaves')});
defBlock(B.SAND,'Sand',{top:T('sand'),side:T('sand'),bottom:T('sand')});
defBlock(B.GRAVEL,'Gravel',{top:T('gravel'),side:T('gravel'),bottom:T('gravel')});
defBlock(B.BEDROCK,'Bedrock',{top:T('bedrock'),side:T('bedrock'),bottom:T('bedrock')});
defBlock(B.GLASS,'Glass',{top:T('glass'),side:T('glass'),bottom:T('glass')},{transparent:true});
defBlock(B.BRICK,'Bricks',{top:T('brick'),side:T('brick'),bottom:T('brick')});
defBlock(B.GOLD_ORE,'Gold Ore',{top:T('gold_ore'),side:T('gold_ore'),bottom:T('gold_ore')});
defBlock(B.IRON_ORE,'Iron Ore',{top:T('iron_ore'),side:T('iron_ore'),bottom:T('iron_ore')});
defBlock(B.DIAMOND_ORE,'Diamond Ore',{top:T('diamond_ore'),side:T('diamond_ore'),bottom:T('diamond_ore')});
defBlock(B.COAL_ORE,'Coal Ore',{top:T('coal_ore'),side:T('coal_ore'),bottom:T('coal_ore')});
defBlock(B.STONE_BRICK,'Stone Bricks',{top:T('stone_brick'),side:T('stone_brick'),bottom:T('stone_brick')});
defBlock(B.SANDSTONE,'Sandstone',{top:T('sandstone'),side:T('sandstone'),bottom:T('sandstone')});
defBlock(B.SNOW,'Snowy Grass',{top:T('snow_top'),side:T('snow_side'),bottom:T('dirt')});
defBlock(B.TNT,'TNT',{top:T('tnt_top'),side:T('tnt_side'),bottom:T('tnt_top')});
defBlock(B.WATER,'Water',{top:T('water'),side:T('water'),bottom:T('water')},{solid:false,water:true,transparent:true});
defBlock(B.ROSE,'Rose',{top:T('rose'),side:T('rose'),bottom:T('rose')},{solid:false,cross:true});
defBlock(B.DANDELION,'Dandelion',{top:T('dandelion'),side:T('dandelion'),bottom:T('dandelion')},{solid:false,cross:true});
defBlock(B.TALLGRASS,'Tall Grass',{top:T('tallgrass'),side:T('tallgrass'),bottom:T('tallgrass')},{solid:false,cross:true});
defBlock(B.GLOWSTONE,'Glowstone',{top:T('glowstone'),side:T('glowstone'),bottom:T('glowstone')});
defBlock(B.OBSIDIAN,'Obsidian',{top:T('obsidian'),side:T('obsidian'),bottom:T('obsidian')});
defBlock(B.PUMPKIN,'Pumpkin',{top:T('pumpkin_top'),side:T('pumpkin_side'),bottom:T('pumpkin_top')});
defBlock(B.MELON,'Melon',{top:T('melon_top'),side:T('melon_side'),bottom:T('melon_top')});
defBlock(B.CACTUS,'Cactus',{top:T('cactus'),side:T('cactus'),bottom:T('cactus')});
defBlock(B.CLAY,'Clay',{top:T('clay'),side:T('clay'),bottom:T('clay')});
defBlock(B.MOSSY_COBBLE,'Mossy Cobblestone',{top:T('mossy_cobble'),side:T('mossy_cobble'),bottom:T('mossy_cobble')});
defBlock(B.LAPIS_ORE,'Lapis Ore',{top:T('lapis_ore'),side:T('lapis_ore'),bottom:T('lapis_ore')});
defBlock(B.REDSTONE_ORE,'Redstone Ore',{top:T('redstone_ore'),side:T('redstone_ore'),bottom:T('redstone_ore')});
defBlock(B.BIRCH_LOG,'Birch Log',{top:T('birch_log_top'),side:T('birch_log_side'),bottom:T('birch_log_top')});
defBlock(B.BIRCH_PLANKS,'Birch Planks',{top:T('birch_planks'),side:T('birch_planks'),bottom:T('birch_planks')});
defBlock(B.SPRUCE_LOG,'Spruce Log',{top:T('spruce_log_top'),side:T('spruce_log_side'),bottom:T('spruce_log_top')});
defBlock(B.SPRUCE_PLANKS,'Spruce Planks',{top:T('spruce_planks'),side:T('spruce_planks'),bottom:T('spruce_planks')});
const INVENTORY_BLOCKS=[B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.PLANKS,B.BIRCH_PLANKS,B.SPRUCE_PLANKS,B.LOG,B.BIRCH_LOG,B.SPRUCE_LOG,B.LEAVES,B.SAND,B.GRAVEL,B.GLASS,B.BRICK,B.STONE_BRICK,B.SANDSTONE,B.SNOW,B.TNT,B.GLOWSTONE,B.OBSIDIAN,B.PUMPKIN,B.MELON,B.CACTUS,B.CLAY,B.MOSSY_COBBLE,B.COAL_ORE,B.IRON_ORE,B.GOLD_ORE,B.DIAMOND_ORE,B.LAPIS_ORE,B.REDSTONE_ORE,B.ROSE,B.DANDELION,B.TALLGRASS];
const REPLACABLE=new Set([B.AIR,B.WATER,B.ROSE,B.DANDELION,B.TALLGRASS]);
function isSolid(id){return id!==B.AIR&&!!BLOCKS[id]&&BLOCKS[id].solid;}

// ============================== Procedural textures ==============================
let atlasCanvas=null, atlasCtx=null;
function px(ctx,img,tile,x,y,r,g,b,a=255){const tx=(tile%16)*16,ty=Math.floor(tile/16)*16;const i=((ty+y)*256+(tx+x))*4;img.data[i]=r;img.data[i+1]=g;img.data[i+2]=b;img.data[i+3]=a;}
function shadeColor(r,g,b,f){return [clamp(Math.round(r*f),0,255),clamp(Math.round(g*f),0,255),clamp(Math.round(b*f),0,255)];}
function noiseFill(ctx,img,tile,rng,base,variation){
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const f=1+(rng()*2-1)*variation;const c=shadeColor(base[0],base[1],base[2],f);px(ctx,img,tile,x,y,c[0],c[1],c[2]);}
}
function speckles(ctx,img,tile,rng,colors,count){
  for(let i=0;i<count;i++){const c=colors[Math.floor(rng()*colors.length)];px(ctx,img,tile,Math.floor(rng()*16),Math.floor(rng()*16),c[0],c[1],c[2]);}
}
function drawOre(ctx,img,tile,rng,gemColor){
  noiseFill(ctx,img,tile,rng,[128,128,128],0.10);
  for(let n=0;n<5;n++){const cx=1+Math.floor(rng()*12),cy=1+Math.floor(rng()*12);
    for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1],[-1,0],[0,-1]]){const x=cx+dx,y=cy+dy;if(x>=0&&x<16&&y>=0&&y<16)px(ctx,img,tile,x,y,gemColor[0],gemColor[1],gemColor[2]);}}
}
function buildAtlas(){
  atlasCanvas=document.createElement('canvas');atlasCanvas.width=256;atlasCanvas.height=256;
  atlasCtx=atlasCanvas.getContext('2d');const img=atlasCtx.createImageData(256,256);
  const rngFor=name=>mulberry32(hashInt(name.length*131,0,[...name].reduce((s,c)=>s+c.charCodeAt(0),7)));
  for(const name of TILE_NAMES){
    const tile=TILE_INDEX[name],rng=rngFor(name);
    switch(name){
      case 'grass_top': noiseFill(atlasCtx,img,tile,rng,[94,157,52],0.14); speckles(atlasCtx,img,tile,rng,[[70,120,40],[120,180,70]],40); break;
      case 'grass_side': noiseFill(atlasCtx,img,tile,rng,[134,96,67],0.12);
        for(let x=0;x<16;x++){const depth=3+Math.floor(rng()*2);for(let y=0;y<depth;y++){const c=shadeColor(94,157,52,0.85+rng()*0.3);px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);}} break;
      case 'dirt': noiseFill(atlasCtx,img,tile,rng,[134,96,67],0.14); speckles(atlasCtx,img,tile,rng,[[110,78,52],[160,125,90],[90,65,45]],36); break;
      case 'stone': noiseFill(atlasCtx,img,tile,rng,[128,128,128],0.07); for(let i=0;i<5;i++){const y=Math.floor(rng()*16);for(let x=0;x<16;x++)if(rng()<0.5)px(atlasCtx,img,tile,x,y,105,105,105);} break;
      case 'cobble': case 'mossy_cobble': {
        for(let cy=0;cy<4;cy++)for(let cx=0;cx<4;cx++){const base=name==='mossy_cobble'&&rng()<0.35?[90,120,60]:[120,120,120];
          for(let y=0;y<4;y++)for(let x=0;x<4;x++){const edge=(x===0||y===0||x===3||y===3);const c=shadeColor(base[0],base[1],base[2],edge?0.55:0.9+rng()*0.2);px(atlasCtx,img,tile,cx*4+x,cy*4+y,c[0],c[1],c[2]);}}
        break;}
      case 'planks': case 'birch_planks': case 'spruce_planks': {
        const base=name==='birch_planks'?[198,182,135]:name==='spruce_planks'?[110,80,50]:[168,134,82];
        for(let y=0;y<16;y++)for(let x=0;x<16;x++){const board=Math.floor(y/4);const c=shadeColor(base[0],base[1],base[2],(y%4===3?0.6:0.9+rng()*0.12));px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);}
        for(let b=0;b<4;b++){const off=(b*5+2)%16;px(atlasCtx,img,tile,off,b*4+1,90,70,40);px(atlasCtx,img,tile,off,b*4+2,90,70,40);}
        break;}
      case 'log_side': case 'spruce_log_side': case 'birch_log_side': {
        const base=name==='birch_log_side'?[200,200,195]:name==='spruce_log_side'?[84,60,38]:[104,80,50];
        for(let y=0;y<16;y++)for(let x=0;x<16;x++){let c=shadeColor(base[0],base[1],base[2],0.85+rng()*0.25);
          if(name==='birch_log_side'&&((y%5===2&&rng()<0.7)||x%7===3))c=[70,70,70];
          if(name!=='birch_log_side'&&x%4===0)c=shadeColor(base[0],base[1],base[2],0.6);
          px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);}
        break;}
      case 'log_top': case 'birch_log_top': case 'spruce_log_top': {
        const base=name==='spruce_log_top'?[130,105,65]:[177,144,90];
        for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5));const c=Math.floor(d)%2===0?base:[110,88,55];
          px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);}
        break;}
      case 'leaves': noiseFill(atlasCtx,img,tile,rng,[52,110,32],0.18); speckles(atlasCtx,img,tile,rng,[[30,75,20],[70,140,45]],50); break;
      case 'sand': noiseFill(atlasCtx,img,tile,rng,[219,207,163],0.07); speckles(atlasCtx,img,tile,rng,[[190,175,135],[235,225,185]],30); break;
      case 'gravel': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const cols=[[130,125,125],[155,145,135],[105,100,95],[170,160,150]];const c=cols[Math.floor(rng()*4)];px(atlasCtx,img,tile,x,y,c[0],c[1],c[2],255);} break;
      case 'bedrock': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const c=rng()<0.5?[60,60,60]:[35,35,35];px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);} break;
      case 'glass': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const border=x===0||y===0||x===15||y===15;if(border)px(atlasCtx,img,tile,x,y,225,240,245,255);else if((x-y===5||x-y===6)&&x>4&&y<11)px(atlasCtx,img,tile,x,y,220,240,245,120);else px(atlasCtx,img,tile,x,y,255,255,255,0);} break;
      case 'brick': case 'stone_brick': {
        const mortar=name==='brick'?[188,175,169]:[105,105,105];const brick=name==='brick'?[150,97,83]:[125,125,125];
        for(let y=0;y<16;y++)for(let x=0;x<16;x++){const row=Math.floor(y/4),off=(row%2)*4;const inMortar=(y%4===3)||((x+off)%8===7);
          const c=inMortar?mortar:shadeColor(brick[0],brick[1],brick[2],0.9+rng()*0.18);px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);}
        break;}
      case 'gold_ore': drawOre(atlasCtx,img,tile,rng,[252,238,75]); break;
      case 'iron_ore': drawOre(atlasCtx,img,tile,rng,[216,175,147]); break;
      case 'diamond_ore': drawOre(atlasCtx,img,tile,rng,[93,236,231]); break;
      case 'coal_ore': drawOre(atlasCtx,img,tile,rng,[25,25,25]); break;
      case 'lapis_ore': drawOre(atlasCtx,img,tile,rng,[52,95,218]); break;
      case 'redstone_ore': drawOre(atlasCtx,img,tile,rng,[255,40,30]); break;
      case 'sandstone': noiseFill(atlasCtx,img,tile,rng,[214,202,156],0.06); for(let y=0;y<16;y++)if(y%5===4)for(let x=0;x<16;x++)px(atlasCtx,img,tile,x,y,190,178,135); break;
      case 'snow_top': noiseFill(atlasCtx,img,tile,rng,[240,248,248],0.04); break;
      case 'snow_side': noiseFill(atlasCtx,img,tile,rng,[134,96,67],0.12); for(let x=0;x<16;x++){const d=3+Math.floor(rng()*2);for(let y=0;y<d;y++)px(atlasCtx,img,tile,x,y,240,248,248);} break;
      case 'tnt_side': noiseFill(atlasCtx,img,tile,rng,[200,55,30],0.08);
        for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(y===3||y===12)px(atlasCtx,img,tile,x,y,30,30,30);
        for(let y=6;y<10;y++)for(let x=5;x<11;x++)px(atlasCtx,img,tile,x,y,230,230,230);
        px(atlasCtx,img,tile,6,7,30,30,30);px(atlasCtx,img,tile,9,7,30,30,30);px(atlasCtx,img,tile,7,8,30,30,30);px(atlasCtx,img,tile,8,8,30,30,30);
        break;
      case 'tnt_top': noiseFill(atlasCtx,img,tile,rng,[200,55,30],0.08); for(let y=6;y<10;y++)for(let x=6;x<10;x++)px(atlasCtx,img,tile,x,y,90,90,90); px(atlasCtx,img,tile,8,8,255,220,100); break;
      case 'water': noiseFill(atlasCtx,img,tile,rng,[52,95,218],0.08); for(let y=0;y<16;y++)for(let x=0;x<16;x++)if((x*3+y)%11===0)px(atlasCtx,img,tile,x,y,70,115,225,170); break;
      case 'rose': case 'dandelion': case 'tallgrass': {
        for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(atlasCtx,img,tile,x,y,0,0,0,0);
        if(name==='tallgrass'){for(let i=0;i<7;i++){const x=1+Math.floor(rng()*14);for(let y=15;y>2+rng()*4;y--)px(atlasCtx,img,tile,x,y,60+rng()*40,140+rng()*40,40,255);}}
        else{const col=name==='rose'?[220,40,40]:[250,220,60];const cx=7+Math.floor(rng()*3);
          for(let y=15;y>=8;y--)px(atlasCtx,img,tile,cx,y,50,130,40,255);
          for(const [dx,dy] of [[0,4],[1,4],[-1,4],[0,3],[1,3],[-1,3],[0,5]])px(atlasCtx,img,tile,cx+dx,8-dy+4,col[0],col[1],col[2],255);}
        break;}
      case 'glowstone': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const c=rng()<0.45?[255,200,80]:[230,150,50];px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);} break;
      case 'obsidian': noiseFill(atlasCtx,img,tile,rng,[25,18,45],0.12); speckles(atlasCtx,img,tile,rng,[[60,40,110],[45,30,80]],25); break;
      case 'pumpkin_side': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const c=x%4===0?[180,110,20]:[220,145,30];px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);} break;
      case 'pumpkin_top': noiseFill(atlasCtx,img,tile,rng,[220,145,30],0.08); for(let y=6;y<10;y++)for(let x=6;x<10;x++)px(atlasCtx,img,tile,x,y,90,140,50); break;
      case 'melon_side': for(let y=0;y<16;y++)for(let x=0;x<16;x++){const c=x%4<2?[85,160,55]:[60,130,45];px(atlasCtx,img,tile,x,y,c[0],c[1],c[2]);} break;
      case 'melon_top': noiseFill(atlasCtx,img,tile,rng,[85,160,55],0.1); for(let y=6;y<10;y++)for(let x=6;x<10;x++)px(atlasCtx,img,tile,x,y,235,200,80); break;
      case 'cactus': noiseFill(atlasCtx,img,tile,rng,[55,140,55],0.1); speckles(atlasCtx,img,tile,rng,[[200,220,200]],18); for(let y=0;y<16;y++){px(atlasCtx,img,tile,0,y,35,100,35);px(atlasCtx,img,tile,15,y,35,100,35);} break;
      case 'clay': noiseFill(atlasCtx,img,tile,rng,[160,165,175],0.06); break;
      default: noiseFill(atlasCtx,img,tile,rng,[128,128,128],0.1);
    }
    if(name==='water'){const tx=(tile%16)*16,ty=Math.floor(tile/16)*16;for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=((ty+y)*256+tx+x)*4;if(img.data[i+3]===255)img.data[i+3]=165;}}
  }
  atlasCtx.putImageData(img,0,0);
}
function tileIconURL(tileIdx){
  const c=document.createElement('canvas');c.width=48;c.height=48;const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;g.drawImage(atlasCanvas,(tileIdx%16)*16,Math.floor(tileIdx/16)*16,16,16,0,0,48,48);
  return c.toDataURL();
}
const _iconCache={};
function blockIcon(id){const b=BLOCKS[id];if(!b)return '';if(!_iconCache[id])_iconCache[id]=tileIconURL(b.icon);return _iconCache[id];}

// ============================== Audio (synthesised) ==============================
const AudioSys={ctx:null,enabled:true,volume:0.7,
  ensure(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
  burst(freq,dur,type='noise',vol=0.25){
    if(!this.enabled||!this.ctx)return;const t=this.ctx.currentTime;
    if(type==='noise'){const len=Math.floor(this.ctx.sampleRate*dur),buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
      for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const src=this.ctx.createBufferSource();src.buffer=buf;
      const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;const g=this.ctx.createGain();g.gain.value=vol*this.volume;
      src.connect(f);f.connect(g);g.connect(this.ctx.destination);src.start(t);}
    else{const o=this.ctx.createOscillator();o.type=type;o.frequency.value=freq;const g=this.ctx.createGain();g.gain.setValueAtTime(vol*this.volume,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(this.ctx.destination);o.start(t);o.stop(t+dur);}
  },
  breakSound(id){this.ensure();this.burst(id===B.GRASS||id===B.DIRT||id===B.SAND?500:250,0.12,'noise',0.3);},
  placeSound(){this.ensure();this.burst(300,0.07,'square',0.15);},
  step(){if(Math.random()<0.5)this.burst(180,0.05,'noise',0.08);},
  explosion(){this.ensure();this.burst(120,0.6,'noise',0.6);},
  click(){this.ensure();this.burst(600,0.05,'square',0.12);}
};

// ============================== World ==============================
const CHUNK=16,WORLD_H=64,SEA=22;
const state={
  seed:1337,chunks:new Map(),edits:new Map(),started:false,paused:false,inventoryOpen:false,
  renderDistance:6,fov:75,dayCycle:true,clouds:true,sound:true,
  hotbar:[B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.PLANKS,B.LOG,B.LEAVES,B.SAND,B.GLASS],
  selected:0,timeOfDay:0.32,playerChunkKey:'',fps:0,frames:0,fpsTime:0,
  genQueue:[],meshQueue:new Set(),streamTimer:0,saveTimer:0,debug:false,
};
const chunkKey=(cx,cz)=>cx+','+cz;
const blockIndex=(x,y,z)=>(y*CHUNK+z)*CHUNK+x;
function getChunk(cx,cz){return state.chunks.get(chunkKey(cx,cz))||null;}
function getBlock(x,y,z){
  if(y<0)return B.BEDROCK; if(y>=WORLD_H)return B.AIR;
  const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK),ch=getChunk(cx,cz);
  if(!ch)return B.AIR;
  return ch.data[blockIndex(x-cx*CHUNK,y,z-cz*CHUNK)];
}
function setBlock(x,y,z,id,record=true){
  if(y<0||y>=WORLD_H)return;
  const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK),ch=getChunk(cx,cz);if(!ch)return;
  const lx=x-cx*CHUNK,lz=z-cz*CHUNK,idx=blockIndex(lx,y,lz);
  if(ch.data[idx]===id)return;
  ch.data[idx]=id;
  if(record)state.edits.set(x+','+y+','+z,id);
  markDirty(cx,cz);
  if(lx===0)markDirty(cx-1,cz); if(lx===CHUNK-1)markDirty(cx+1,cz);
  if(lz===0)markDirty(cx,cz-1); if(lz===CHUNK-1)markDirty(cx,cz+1);
}
function markDirty(cx,cz){if(getChunk(cx,cz))state.meshQueue.add(chunkKey(cx,cz));}
function heightAt(x,z){
  const base=fbm(x*0.012,z*0.012,state.seed,4);            // rolling hills
  const mtn=Math.pow(fbm(x*0.004+100,z*0.004+100,state.seed+7,4),2)*26; // mountains
  const h=Math.floor(17+base*20+mtn);
  return clamp(h,4,WORLD_H-14);
}
function findSpawn(){
  for(let r=0;r<Math.min(220,state.renderDistance*CHUNK-20);r+=4)for(let a=0;a<16;a++){
    const x=Math.round(Math.cos(a/16*Math.PI*2)*r),z=Math.round(Math.sin(a/16*Math.PI*2)*r);
    const h=heightAt(x,z);
    if(h>SEA+1&&h<WORLD_H-12)return {x:x+0.5,y:h+3,z:z+0.5};
  }
  return {x:0.5,y:heightAt(0,0)+3,z:0.5};
}
function generateChunkBase(cx,cz){
  const data=new Uint8Array(CHUNK*WORLD_H*CHUNK);
  const rng=mulberry32(hashInt(cx,cz,state.seed));
  for(let lx=0;lx<CHUNK;lx++)for(let lz=0;lz<CHUNK;lz++){
    const wx=cx*CHUNK+lx,wz=cz*CHUNK+lz,h=heightAt(wx,wz);
    const temp=fbm(wx*0.008,wz*0.008,state.seed+31,3);       // high = hot
    const desert=temp>0.62, snowy=temp<0.34;
    data[blockIndex(lx,0,lz)]=B.BEDROCK;
    if(rng()<0.5)data[blockIndex(lx,1,lz)]=B.BEDROCK;
    for(let y=2;y<h;y++){
      let id=B.STONE;
      if(y>=h-3)id=desert?B.SAND:B.DIRT;
      if(y<h-3){
        const r=hash3(wx,y,wz,state.seed^0x9e37);
        if(r<0.006&&y<14)id=B.DIAMOND_ORE;
        else if(r<0.014&&y<22)id=B.GOLD_ORE;
        else if(r<0.03&&y<30)id=B.IRON_ORE;
        else if(r<0.055)id=B.COAL_ORE;
        else if(r<0.065)id=B.LAPIS_ORE;
        else if(r<0.072)id=B.REDSTONE_ORE;
        else if(r<0.08)id=B.GRAVEL;
      }
      data[blockIndex(lx,y,lz)]=id;
    }
    let top=B.GRASS;
    if(desert)top=B.SAND; else if(snowy&&h>SEA+2)top=B.SNOW; else if(h>SEA+9)top=B.STONE;
    data[blockIndex(lx,h,lz)]=top;
    for(let y=h+1;y<=SEA;y++)data[blockIndex(lx,y,lz)]=B.WATER;
  }
  // Sandy lake beds / beaches
  for(let lx=0;lx<CHUNK;lx++)for(let lz=0;lz<CHUNK;lz++){
    const wx=cx*CHUNK+lx,wz=cz*CHUNK+lz,h=heightAt(wx,wz);
    if(h<=SEA&&h>SEA-3){data[blockIndex(lx,h,lz)]=B.SAND;if(h-1>=0)data[blockIndex(lx,h-1,lz)]=B.SAND;}
  }
  return data;
}
function writeDirect(data,cx,cz,lx,y,lz,id){if(y>=0&&y<WORLD_H&&lx>=0&&lx<CHUNK&&lz>=0&&lz<CHUNK)data[blockIndex(lx,y,lz)]=id;}
function decorateChunk(cx,cz,chunk){
  const rng=mulberry32(hashInt(cx*7+1,cz*13+3,state.seed^0x51));
  const data=chunk.data;
  for(let lx=0;lx<CHUNK;lx++)for(let lz=0;lz<CHUNK;lz++){
    const wx=cx*CHUNK+lx,wz=cz*CHUNK+lz,h=heightAt(wx,wz);
    if(h<=SEA||h>=WORLD_H-10)continue;
    const top=data[blockIndex(lx,h,lz)];
    const r=rng();
    if(top===B.GRASS){
      if(r<0.011)placeTree(wx,h,wz,rng);
      else if(r<0.035)writeDirect(data,cx,cz,lx,h+1,lz,rng()<0.4?B.ROSE:rng()<0.5?B.DANDELION:B.TALLGRASS);
    } else if(top===B.SAND&&r<0.012){
      const hh=2+Math.floor(rng()*2);for(let y=1;y<=hh;y++)writeDirect(data,cx,cz,lx,h+y,lz,B.CACTUS);
    } else if(top===B.GRASS&&r<0.014){writeDirect(data,cx,cz,lx,h+1,lz,B.PUMPKIN);}
  }
  function placeTree(wx,h,wz,rng){
    const trunk=4+Math.floor(rng()*2),lx=wx-cx*CHUNK,lz=wz-cz*CHUNK;
    for(let y=1;y<=trunk;y++)writeDirect(data,cx,cz,lx,h+y,lz,B.LOG);
    for(let dy=trunk-2;dy<=trunk+1;dy++){
      const rad=dy>=trunk?1:2;
      for(let dx=-rad;dx<=rad;dx++)for(let dz=-rad;dz<=rad;dz++){
        if(dx===0&&dz===0&&dy<=trunk)continue;
        if(Math.abs(dx)===rad&&Math.abs(dz)===rad&&rng()<0.6)continue;
        const px=lx+dx,pz=lz+dz;
        if(px<0||px>=CHUNK||pz<0||pz>=CHUNK)continue; // border trees clipped (keeps chunks independent)
        if(data[blockIndex(px,h+dy,pz)]===B.AIR)data[blockIndex(px,h+dy,pz)]=B.LEAVES;
      }
    }
  }
}
function applyEditsToChunk(cx,cz,chunk){
  for(const [k,id] of state.edits){
    const [x,y,z]=k.split(',').map(Number);
    if(Math.floor(x/CHUNK)===cx&&Math.floor(z/CHUNK)===cz)chunk.data[blockIndex(x-cx*CHUNK,y,z-cz*CHUNK)]=id;
  }
}
function generateChunk(cx,cz){
  const existing=getChunk(cx,cz);if(existing&&existing.generated)return existing;
  const chunk={cx,cz,data:generateChunkBase(cx,cz),generated:true,mesh:null};
  state.chunks.set(chunkKey(cx,cz),chunk);
  decorateChunk(cx,cz,chunk);
  applyEditsToChunk(cx,cz,chunk);
  return chunk;
}
function unloadFarChunks(){
  const pcx=Math.floor(player.pos.x/CHUNK),pcz=Math.floor(player.pos.z/CHUNK),R=state.renderDistance+1;
  for(const [k,ch] of [...state.chunks]){
    if(Math.abs(ch.cx-pcx)>R||Math.abs(ch.cz-pcz)>R){if(ch.mesh)disposeMesh(ch.mesh);state.chunks.delete(k);state.meshQueue.delete(k);}
  }
}
function queueChunksAroundPlayer(){
  const pcx=Math.floor(player.pos.x/CHUNK),pcz=Math.floor(player.pos.z/CHUNK),R=state.renderDistance;
  const list=[];
  for(let dx=-R;dx<=R;dx++)for(let dz=-R;dz<=R;dz++)list.push([pcx+dx,pcz+dz,Math.abs(dx)+Math.abs(dz)]);
  list.sort((a,b)=>a[2]-b[2]);
  state.genQueue=list.filter(([x,z])=>{const ch=getChunk(x,z);return !ch||!ch.generated;});
}

// ============================== GL: matrices ==============================
function matPersp(fovDeg,aspect,near,far){const f=1/Math.tan(fovDeg*Math.PI/360),nf=1/(near-far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);}
function matLookAt(ex,ey,ez,cx,cy,cz,ux,uy,uz){
  let zx=ex-cx,zy=ey-cy,zz=ez-cz;const zl=Math.hypot(zx,zy,zz)||1;zx/=zl;zy/=zl;zz/=zl;
  let xx=uy*zz-uz*zy,xy=uz*zx-ux*zz,xz=ux*zy-uy*zx;const xl=Math.hypot(xx,xy,xz)||1;xx/=xl;xy/=xl;xz/=xl;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0, -(xx*ex+xy*ey+xz*ez),-(yx*ex+yy*ey+yz*ez),-(zx*ex+zy*ey+zz*ez),1]);
}
function matMul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
function matTranslate(x,y,z){return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);}
function matScale(s){return new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,1]);}
function matRotY(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);}

// ============================== GL: renderer ==============================
const glCanvas=$('game');
let gl=null,texProg=null,colorProg=null,texture=null;
let cloudMesh=null,unitQuad=null;
function compileShader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));return s;}
function makeProgram(vs,fs){const p=gl.createProgram();gl.attachShader(p,compileShader(gl.VERTEX_SHADER,vs));gl.attachShader(p,compileShader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error(gl.getProgramInfoLog(p));return p;}
function initGL(){
  gl=glCanvas.getContext('webgl',{antialias:false,alpha:false})||glCanvas.getContext('experimental-webgl');
  if(!gl){alert('WebGL is not available in this browser.');return false;}
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);
  const VSH=`attribute vec3 aPos;attribute vec2 aUV;attribute float aShade;uniform mat4 uProj,uView;varying vec2 vUV;varying float vShade;varying vec3 vWorld;
    void main(){vUV=aUV;vShade=aShade;vWorld=aPos;gl_Position=uProj*uView*vec4(aPos,1.0);}`;
  const FSH=`precision mediump float;uniform sampler2D uTex;uniform float uDaylight,uAlphaTest,uFogNear,uFogFar;uniform vec3 uFogColor,uCamPos;varying vec2 vUV;varying float vShade;varying vec3 vWorld;
    void main(){vec4 c=texture2D(uTex,vUV);if(c.a<uAlphaTest)discard;float d=distance(vWorld,uCamPos);float f=smoothstep(uFogNear,uFogFar,d);gl_FragColor=vec4(c.rgb*vShade*uDaylight,mix(c.a,1.0,f*0.0));gl_FragColor.rgb=mix(gl_FragColor.rgb,uFogColor,f);}`;
  texProg=makeProgram(VSH,FSH);
  texProg.aPos=gl.getAttribLocation(texProg,'aPos');texProg.aUV=gl.getAttribLocation(texProg,'aUV');texProg.aShade=gl.getAttribLocation(texProg,'aShade');
  for(const n of ['uProj','uView','uTex','uDaylight','uAlphaTest','uFogNear','uFogFar','uFogColor','uCamPos'])texProg[n]=gl.getUniformLocation(texProg,n);
  const CVSH=`attribute vec3 aPos;attribute vec3 aColor;uniform mat4 uProj,uView,uModel;varying vec3 vColor;void main(){vColor=aColor;gl_Position=uProj*uView*uModel*vec4(aPos,1.0);}`;
  const CFSH=`precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.0);}`;
  colorProg=makeProgram(CVSH,CFSH);
  colorProg.aPos=gl.getAttribLocation(colorProg,'aPos');colorProg.aColor=gl.getAttribLocation(colorProg,'aColor');
  for(const n of ['uProj','uView','uModel'])colorProg[n]=gl.getUniformLocation(colorProg,n);
  texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlasCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  buildCloudMesh();buildUnitQuad();
  return true;
}
function makeBuffer(data,usage){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);return b;}
function buildCloudMesh(){
  const rng=mulberry32(42),verts=[];
  for(let i=0;i<70;i++){const cx=(rng()-0.5)*600,cz=(rng()-0.5)*600,w=10+rng()*22,d=8+rng()*18,y=54;
    const a=[cx,y,cz],b=[cx+w,y,cz],c=[cx+w,y,cz+d],d2=[cx,y,cz+d];
    for(const tri of [[a,b,c],[a,c,d2]])for(const p of tri)verts.push(p[0],p[1],p[2],1,1,1);
  }
  cloudMesh={vbo:makeBuffer(verts,gl.STATIC_DRAW),count:verts.length/6};
}
let sunQuad=null,moonQuad=null;
function makeQuad(r,g,b){
  const verts=[-1,-1,0, r,g,b, 1,-1,0, r,g,b, 1,1,0, r,g,b, -1,-1,0, r,g,b, 1,1,0, r,g,b, -1,1,0, r,g,b];
  return {vbo:makeBuffer(verts,gl.STATIC_DRAW),count:6};
}
function buildUnitQuad(){
  unitQuad=makeQuad(1,1,1);sunQuad=makeQuad(1,0.95,0.55);moonQuad=makeQuad(0.82,0.86,1.0);
}
const FACES=[
  {dir:[-1,0,0],shade:0.80,corners:[[0,1,0,0,1],[0,0,0,0,0],[0,1,1,1,1],[0,0,1,1,0]]},
  {dir:[1,0,0],shade:0.80,corners:[[1,1,1,0,1],[1,0,1,0,0],[1,1,0,1,1],[1,0,0,1,0]]},
  {dir:[0,-1,0],shade:0.50,corners:[[1,0,1,1,0],[0,0,1,0,0],[1,0,0,1,1],[0,0,0,0,1]]},
  {dir:[0,1,0],shade:1.00,corners:[[0,1,1,1,1],[1,1,1,0,1],[0,1,0,1,0],[1,1,0,0,0]]},
  {dir:[0,0,-1],shade:0.65,corners:[[1,0,0,0,0],[0,0,0,1,0],[1,1,0,0,1],[0,1,0,1,1]]},
  {dir:[0,0,1],shade:0.65,corners:[[0,0,1,0,0],[1,0,1,1,0],[0,1,1,0,1],[1,1,1,1,1]]},
];
function atlasUV(tile,u,v){return [(tile%16+u)/16, 1-((Math.floor(tile/16))+(1-v))/16];}
function pushQuad(arr,indices,x,y,z,corners,tile,shade){
  const base=arr.length/6;
  for(const [cx,cy,cz,u,v] of corners){const [U,V]=atlasUV(tile,u,v);arr.push(x+cx,y+cy,z+cz,U,V,shade);}
  indices.push(base,base+1,base+2, base+2,base+1,base+3);
}
function buildChunkMesh(cx,cz){
  const chunk=getChunk(cx,cz);if(!chunk)return;
  const neigh={};
  const nb=(x,y,z)=>{
    if(y<0)return B.BEDROCK; if(y>=WORLD_H)return B.AIR;
    const ncx=Math.floor(x/CHUNK),ncz=Math.floor(z/CHUNK);
    if(ncx===cx&&ncz===cz)return chunk.data[blockIndex(x-ncx*CHUNK,y,z-ncz*CHUNK)];
    const k=ncx+','+ncz; if(!(k in neigh))neigh[k]=getChunk(ncx,ncz);
    const nc=neigh[k]; if(!nc)return B.AIR;
    return nc.data[blockIndex(x-ncx*CHUNK,y,z-ncz*CHUNK)];
  };
  const opaque={verts:[],idx:[]},cutout={verts:[],idx:[]},water={verts:[],idx:[]};
  for(let y=0;y<WORLD_H;y++)for(let lz=0;lz<CHUNK;lz++)for(let lx=0;lx<CHUNK;lx++){
    const id=chunk.data[blockIndex(lx,y,lz)];if(id===B.AIR)continue;
    const def=BLOCKS[id],wx=cx*CHUNK+lx,wz=cz*CHUNK+lz;
    if(def.cross){
      const quads=[[[0,0,0,0,0],[1,0,1,1,0],[0,1,0,0,1],[1,1,1,1,1]],[[1,0,0,0,0],[0,0,1,1,0],[1,1,0,0,1],[0,1,1,1,1]]];
      for(const q of quads)pushQuad(cutout.verts,cutout.idx,wx,y,wz,q,def.tiles.side,1.0);
      continue;
    }
    if(def.water){
      for(const f of FACES){const nx=wx+f.dir[0],ny=y+f.dir[1],nz=wz+f.dir[2];const nid=nb(nx,ny,nz);
        if(nid===B.WATER)continue;
        const top=f.dir[1]===1?0.875:1;
        const corners=f.corners.map(c=>[c[0],f.dir[1]===1?c[1]*top:(f.dir[1]===-1?0:c[1]),c[2],c[3],c[4]]);
        // side faces of water use lowered top edge
        const adjusted=f.dir[1]===0?f.corners.map(c=>[c[0],c[1]===1?0.875:c[1],c[2],c[3],c[4]]):corners;
        pushQuad(water.verts,water.idx,wx,y,wz,adjusted,def.tiles.side,f.shade);
      }
      continue;
    }
    for(const f of FACES){
      const nid=nb(wx+f.dir[0],y+f.dir[1],wz+f.dir[2]);
      if(nid===B.AIR||(BLOCKS[nid]&&(BLOCKS[nid].transparent||BLOCKS[nid].cross))){
        if(nid===id&&BLOCKS[id].transparent)continue; // glass against glass
        const tile=f.dir[1]===1?def.tiles.top:f.dir[1]===-1?def.tiles.bottom:def.tiles.side;
        const target=BLOCKS[id].transparent?cutout:opaque;
        pushQuad(target.verts,target.idx,wx,y,wz,f.corners,tile,f.shade);
      }
    }
  }
  const mk=(g)=>{if(!g.idx.length)return null;const vbo=makeBuffer(g.verts,gl.STATIC_DRAW);const ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.idx),gl.STATIC_DRAW);return {vbo,ibo,count:g.idx.length};};
  if(chunk.mesh)disposeMesh(chunk.mesh);
  chunk.mesh={opaque:mk(opaque),cutout:mk(cutout),water:mk(water)};
}
function disposeMesh(m){if(!m)return;for(const k of ['opaque','cutout','water'])if(m[k]){gl.deleteBuffer(m[k].vbo);gl.deleteBuffer(m[k].ibo);}}
function drawMesh(m,alphaTest,blended){
  if(!m)return;
  gl.useProgram(texProg);
  gl.uniform1f(texProg.uAlphaTest,alphaTest);
  gl.uniform1i(texProg.uTex,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  if(blended){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
  else{gl.disable(gl.BLEND);gl.depthMask(true);}
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
  gl.enableVertexAttribArray(texProg.aPos);gl.vertexAttribPointer(texProg.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(texProg.aUV);gl.vertexAttribPointer(texProg.aUV,2,gl.FLOAT,false,24,12);
  gl.enableVertexAttribArray(texProg.aShade);gl.vertexAttribPointer(texProg.aShade,1,gl.FLOAT,false,24,20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);
  gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
  gl.disableVertexAttribArray(texProg.aPos);gl.disableVertexAttribArray(texProg.aUV);gl.disableVertexAttribArray(texProg.aShade);
  if(blended){gl.disable(gl.BLEND);gl.depthMask(true);}
}
function drawColorArrays(vbo,count,mode,model){
  gl.useProgram(colorProg);gl.uniformMatrix4fv(colorProg.uModel,false,model);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.enableVertexAttribArray(colorProg.aPos);gl.vertexAttribPointer(colorProg.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(colorProg.aColor);gl.vertexAttribPointer(colorProg.aColor,3,gl.FLOAT,false,24,12);
  gl.drawArrays(mode,0,count);
  gl.disableVertexAttribArray(colorProg.aPos);gl.disableVertexAttribArray(colorProg.aColor);
}
function skyColor(){
  const sunH=Math.sin(state.timeOfDay*Math.PI*2-Math.PI/2); // -1..1
  const day=clamp(0.5+sunH*0.9,0,1);
  const c=[lerp(0.04,0.55,day),lerp(0.06,0.78,day),lerp(0.16,1.0,day)];
  if(sunH>-0.15&&sunH<0.25){const t=1-Math.abs(sunH-0.05)/0.2;c[0]=lerp(c[0],0.95,clamp(t,0,1)*0.6);c[1]=lerp(c[1],0.55,clamp(t,0,1)*0.4);}
  return {rgb:c,daylight:clamp(0.32+Math.max(0,sunH)*0.85,0.32,1.15),sunH};
}
let highlightBuf=null,particleBuf=null;
function render(){
  if(!gl)return;
  const w=glCanvas.clientWidth,h=glCanvas.clientHeight;
  if(glCanvas.width!==w||glCanvas.height!==h){glCanvas.width=w;glCanvas.height=h;gl.viewport(0,0,w,h);}
  const sky=skyColor();
  gl.clearColor(sky.rgb[0],sky.rgb[1],sky.rgb[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const cam=eyePos();
  const proj=matPersp(state.fov,w/h,0.1,1000);
  const view=matLookAt(cam.x,cam.y,cam.z, cam.x-Math.sin(player.yaw)*Math.cos(player.pitch), cam.y+Math.sin(player.pitch), cam.z-Math.cos(player.yaw)*Math.cos(player.pitch), 0,1,0);
  gl.useProgram(texProg);
  gl.uniformMatrix4fv(texProg.uProj,false,proj);gl.uniformMatrix4fv(texProg.uView,false,view);
  gl.uniform1f(texProg.uDaylight,sky.daylight);
  gl.uniform1f(texProg.uFogNear,state.renderDistance*CHUNK*0.55);
  gl.uniform1f(texProg.uFogFar,state.renderDistance*CHUNK*0.95);
  gl.uniform3f(texProg.uFogColor,sky.rgb[0],sky.rgb[1],sky.rgb[2]);
  gl.uniform3f(texProg.uCamPos,cam.x,cam.y,cam.z);
  const fwd=[-Math.sin(player.yaw),0,-Math.cos(player.yaw)];
  // opaque + cutout passes
  for(const pass of ['opaque','cutout']){
    gl.enable(gl.CULL_FACE); if(pass==='cutout')gl.disable(gl.CULL_FACE);
    for(const ch of state.chunks.values()){
      if(!ch.mesh||!ch.mesh[pass])continue;
      const dx=ch.cx*CHUNK+8-player.pos.x,dz=ch.cz*CHUNK+8-player.pos.z;
      if(dx*fwd[0]+dz*fwd[1]<-24&&Math.hypot(dx,dz)>40)continue;
      drawMesh(ch.mesh[pass],pass==='cutout'?0.5:0.1,false);
    }
  }
  gl.enable(gl.CULL_FACE);
  // water pass
  for(const ch of state.chunks.values())if(ch.mesh)drawMesh(ch.mesh.water,0.0,true);
  gl.useProgram(colorProg);
  gl.uniformMatrix4fv(colorProg.uProj,false,proj);gl.uniformMatrix4fv(colorProg.uView,false,view);
  // sun & moon (camera-facing squares)
  gl.disable(gl.CULL_FACE);
  const ang=state.timeOfDay*Math.PI*2-Math.PI/2;
  const sunDir=[Math.cos(ang),Math.sin(ang),0.25];
  const moonDir=[-sunDir[0],-sunDir[1],-0.25];
  const billboard=(dir,quad,size)=>matMul(matTranslate(cam.x+dir[0]*150,cam.y+dir[1]*150,cam.z+dir[2]*150),matMul(matRotY(player.yaw),matScale(size)));
  if(sky.sunH>-0.2)drawColorArrays(sunQuad.vbo,sunQuad.count,gl.TRIANGLES,billboard(sunDir,sunQuad,9));
  if(sky.sunH<0.2)drawColorArrays(moonQuad.vbo,moonQuad.count,gl.TRIANGLES,billboard(moonDir,moonQuad,6));
  if(state.clouds&&cloudMesh){
    const off=(performance.now()*0.6)%600;
    const model=matTranslate(off-300,0,0);
    drawColorArrays(cloudMesh.vbo,cloudMesh.count,gl.TRIANGLES,model);
  }
  drawParticles();
  drawHighlight();
}
function drawHighlight(){
  const hit=raycast(6);if(!hit||!highlightBuf)return;
  const {x,y,z}=hit;
  const v=[];const e=0.002;
  const corners=[[x-e,y-e,z-e],[x+1+e,y-e,z-e],[x+1+e,y-e,z+1+e],[x-e,y-e,z+1+e],[x-e,y+1+e,z-e],[x+1+e,y+1+e,z-e],[x+1+e,y+1+e,z+1+e],[x-e,y+1+e,z+1+e]];
  const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  for(const [a,b] of edges){v.push(...corners[a],0,0,0,...corners[b],0,0,0);}
  gl.bindBuffer(gl.ARRAY_BUFFER,highlightBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);
  gl.useProgram(colorProg);
  const w=glCanvas.clientWidth,h=glCanvas.clientHeight,cam=eyePos();
  gl.uniformMatrix4fv(colorProg.uProj,false,matPersp(state.fov,w/h,0.1,1000));
  gl.uniformMatrix4fv(colorProg.uView,false,matLookAt(cam.x,cam.y,cam.z,cam.x-Math.sin(player.yaw)*Math.cos(player.pitch),cam.y+Math.sin(player.pitch),cam.z-Math.cos(player.yaw)*Math.cos(player.pitch),0,1,0));
  gl.uniformMatrix4fv(colorProg.uModel,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
  gl.enableVertexAttribArray(colorProg.aPos);gl.vertexAttribPointer(colorProg.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(colorProg.aColor);gl.vertexAttribPointer(colorProg.aColor,3,gl.FLOAT,false,24,12);
  gl.drawArrays(gl.LINES,0,v.length/6);
  gl.disableVertexAttribArray(colorProg.aPos);gl.disableVertexAttribArray(colorProg.aColor);
}
let particles=[];
function spawnParticles(x,y,z,id,n=14){
  const base={1:[94,157,52],2:[134,96,67],3:[128,128,128],4:[120,120,120],5:[168,134,82],6:[104,80,50],8:[219,207,163],11:[220,235,240]}[id]||[160,160,160];
  for(let i=0;i<n;i++)particles.push({x:x+Math.random(),y:y+Math.random(),z:z+Math.random(),vx:(Math.random()-0.5)*4,vy:Math.random()*4,vz:(Math.random()-0.5)*4,life:0.6+Math.random()*0.3,max:0.9,color:base,size:0.08+Math.random()*0.08});
}
function drawParticles(){
  if(!particles.length||!particleBuf)return;
  const cam=eyePos();const v=[];
  for(const p of particles)v.push(p.x,p.y,p.z,p.color[0]/255,p.color[1]/255,p.color[2]/255);
  gl.bindBuffer(gl.ARRAY_BUFFER,particleBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);
  gl.useProgram(colorProg);
  const w=glCanvas.clientWidth,h=glCanvas.clientHeight;
  gl.uniformMatrix4fv(colorProg.uProj,false,matPersp(state.fov,w/h,0.1,1000));
  gl.uniformMatrix4fv(colorProg.uView,false,matLookAt(cam.x,cam.y,cam.z,cam.x-Math.sin(player.yaw)*Math.cos(player.pitch),cam.y+Math.sin(player.pitch),cam.z-Math.cos(player.yaw)*Math.cos(player.pitch),0,1,0));
  gl.uniformMatrix4fv(colorProg.uModel,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
  gl.enableVertexAttribArray(colorProg.aPos);gl.vertexAttribPointer(colorProg.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(colorProg.aColor);gl.vertexAttribPointer(colorProg.aColor,3,gl.FLOAT,false,24,12);
  gl.disable(gl.CULL_FACE);if(typeof gl.pointSize==='function')gl.pointSize(7);
  gl.drawArrays(gl.POINTS,0,v.length/6);
  gl.disableVertexAttribArray(colorProg.aPos);gl.disableVertexAttribArray(colorProg.aColor);
}

// ============================== Player & physics ==============================
const player={pos:{x:0.5,y:40,z:0.5},vel:{x:0,y:0,z:0},yaw:0,pitch:0,onGround:false,flying:false,sprinting:false};
function eyePos(){return {x:player.pos.x,y:player.pos.y+1.62,z:player.pos.z};}
const keys={};
let mouseDown={left:false,right:false},breakTimer=0,placeTimer=0,lastW=0,sprintLatch=false;
function collideAxis(axis,delta){
  if(delta===0)return;
  player.pos[axis]+=delta;
  const half=0.3,h=1.8;
  const minX=player.pos.x-half,maxX=player.pos.x+half,minY=player.pos.y,maxY=player.pos.y+h,minZ=player.pos.z-half,maxZ=player.pos.z+half;
  let hit=null; // extreme block coordinate in movement direction
  for(let bx=Math.floor(minX);bx<=Math.floor(maxX-1e-6);bx++)
  for(let by=Math.floor(minY);by<=Math.floor(maxY-1e-6);by++)
  for(let bz=Math.floor(minZ);bz<=Math.floor(maxZ-1e-6);bz++){
    if(!isSolid(getBlock(bx,by,bz)))continue;
    const c=axis==='x'?bx:axis==='y'?by:bz;
    if(hit===null||(delta>0?c>hit:c<hit))hit=c;
  }
  if(hit===null)return;
  if(axis==='x'){player.pos.x=delta>0?hit-half-0.001:hit+1+half+0.001;player.vel.x=0;}
  else if(axis==='z'){player.pos.z=delta>0?hit-half-0.001:hit+1+half+0.001;player.vel.z=0;}
  else if(delta<0){player.pos.y=hit+1;player.onGround=true;player.vel.y=0;}
  else{player.pos.y=hit-h-0.001;player.vel.y=0;}
}
function inWater(){
  const feet=getBlock(Math.floor(player.pos.x),Math.floor(player.pos.y+0.4),Math.floor(player.pos.z));
  const eye=getBlock(Math.floor(player.pos.x),Math.floor(player.pos.y+1.4),Math.floor(player.pos.z));
  return feet===B.WATER||eye===B.WATER;
}
function updatePlayer(dt){
  if(!state.started||state.paused||state.inventoryOpen)return;
  const fwd=(keys.KeyW?1:0)-(keys.KeyS?1:0),strafe=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const now=performance.now();
  if(keys.KeyW&&now-lastW<250&&!sprintLatch){player.sprinting=true;sprintLatch=true;} else if(!keys.KeyW){sprintLatch=false;}
  if(keys.ControlLeft||keys.ControlRight)player.sprinting=true; else if(now-lastW>250&&!keys.ControlLeft&&!keys.ControlRight)player.sprinting=false;
  if(keys.KeyW)lastW=now;
  const sneak=keys.ShiftLeft||keys.ShiftRight;
  let speed=player.flying?(player.sprinting?22:11):(player.sprinting?7.2:sneak?1.4:4.3);
  if(inWater()&&!player.flying)speed=3.2;
  const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
  let wx=(-sin*fwd+cos*strafe),wz=(-cos*fwd-sin*strafe);
  const len=Math.hypot(wx,wz)||1; if(fwd||strafe){wx/=len;wz/=len;}
  player.vel.x=wx*speed; player.vel.z=wz*speed;
  if(player.flying){
    if(keys.Space)player.vel.y=9; else if(sneak)player.vel.y=-9; else player.vel.y=0;
  } else if(inWater()){
    player.vel.y=Math.max(player.vel.y-8*dt,-3);
    if(keys.Space)player.vel.y=3.5;
  } else {
    player.vel.y=Math.max(player.vel.y-28*dt,-55);
    if(keys.Space&&player.onGround){player.vel.y=9.2;player.onGround=false;}
  }
  player.onGround=false;
  collideAxis('x',player.vel.x*dt); collideAxis('y',player.vel.y*dt); collideAxis('z',player.vel.z*dt);
  if(player.pos.y<-16){player.pos={x:0.5,y:45,z:0.5};player.vel={x:0,y:0,z:0};}
  // hold-to-repeat break/place
  if(mouseDown.left){breakTimer-=dt;if(breakTimer<=0){breakTimer=0.22;doBreak();}}
  if(mouseDown.right){placeTimer-=dt;if(placeTimer<=0){placeTimer=0.22;doPlace();}}
}
function raycast(maxDist){
  const o=eyePos();
  const dir={x:-Math.sin(player.yaw)*Math.cos(player.pitch),y:Math.sin(player.pitch),z:-Math.cos(player.yaw)*Math.cos(player.pitch)};
  let x=Math.floor(o.x),y=Math.floor(o.y),z=Math.floor(o.z);
  const stepX=Math.sign(dir.x),stepY=Math.sign(dir.y),stepZ=Math.sign(dir.z);
  const tDeltaX=Math.abs(1/(dir.x||1e-9)),tDeltaY=Math.abs(1/(dir.y||1e-9)),tDeltaZ=Math.abs(1/(dir.z||1e-9));
  let tMaxX=dir.x!==0?((stepX>0?(x+1-o.x):(o.x-x))*tDeltaX):Infinity;
  let tMaxY=dir.y!==0?((stepY>0?(y+1-o.y):(o.y-y))*tDeltaY):Infinity;
  let tMaxZ=dir.z!==0?((stepZ>0?(z+1-o.z):(o.z-z))*tDeltaZ):Infinity;
  let nx=0,ny=0,nz=0,t=0;
  for(let i=0;i<128;i++){
    const id=getBlock(x,y,z);
    if(id!==B.AIR&&id!==B.WATER)return {x,y,z,id,normal:{x:nx,y:ny,z:nz},dist:t};
    if(tMaxX<tMaxY&&tMaxX<tMaxZ){x+=stepX;t=tMaxX;tMaxX+=tDeltaX;nx=-stepX;ny=0;nz=0;}
    else if(tMaxY<tMaxZ){y+=stepY;t=tMaxY;tMaxY+=tDeltaY;nx=0;ny=-stepY;nz=0;}
    else{z+=stepZ;t=tMaxZ;tMaxZ+=tDeltaZ;nx=0;ny=0;nz=-stepZ;}
    if(t>maxDist)return null;
  }
  return null;
}
function doBreak(){
  const hit=raycast(6);if(!hit)return;
  if(hit.id===B.BEDROCK){toast('Bedrock cannot be broken');return;}
  const old=hit.id;setBlock(hit.x,hit.y,hit.z,B.AIR);
  AudioSys.breakSound(old);spawnParticles(hit.x,hit.y,hit.z,old);
  if(old===B.TNT)explode(hit.x+0.5,hit.y+0.5,hit.z+0.5);
  scheduleSave();
}
function explode(cx,cy,cz){
  AudioSys.explosion();
  for(let x=Math.floor(cx-3);x<=Math.ceil(cx+3);x++)for(let y=Math.floor(cy-3);y<=Math.ceil(cy+3);y++)for(let z=Math.floor(cz-3);z<=Math.ceil(cz+3);z++){
    if(Math.hypot(x+0.5-cx,y+0.5-cy,z+0.5-cz)<=3.2&&getBlock(x,y,z)!==B.BEDROCK)setBlock(x,y,z,B.AIR);
  }
  scheduleSave();
}
function doPlace(){
  const hit=raycast(6);if(!hit||!hit.normal.x&&!hit.normal.y&&!hit.normal.z)return;
  const x=hit.x+hit.normal.x,y=hit.y+hit.normal.y,z=hit.z+hit.normal.z;
  const cur=getBlock(x,y,z);if(!REPLACABLE.has(cur))return;
  const id=state.hotbar[state.selected];
  if(isSolid(id)){
    const half=0.3;
    if(x+1>player.pos.x-half&&x<player.pos.x+half&&z+1>player.pos.z-half&&z<player.pos.z+half&&y+1>player.pos.y&&y<player.pos.y+1.8)return;
  }
  setBlock(x,y,z,id);AudioSys.placeSound();scheduleSave();
}
function pickBlock(){
  const hit=raycast(6);if(!hit)return;
  const idx=state.hotbar.indexOf(hit.id);
  if(idx>=0)selectSlot(idx); else {state.hotbar[state.selected]=hit.id;refreshHotbar();}
  showSelectedName();
}

// ============================== Save / load ==============================
const SAVE_KEY='blockcraft.save.v1',SETTINGS_KEY='blockcraft.settings.v1';
let saveDebounce=null;
function scheduleSave(){if(saveDebounce)return;saveDebounce=setTimeout(()=>{saveDebounce=null;saveWorld();},600);}
function saveWorld(){
  if(!state.started)return;
  try{localStorage.setItem(SAVE_KEY,JSON.stringify({version:1,seed:state.seed,player:{pos:player.pos,yaw:player.yaw,pitch:player.pitch,flying:player.flying},hotbar:state.hotbar,selected:state.selected,timeOfDay:state.timeOfDay,edits:[...state.edits.entries()]}));}catch(e){}
}
function loadSave(){
  try{const raw=localStorage.getItem(SAVE_KEY);return raw?JSON.parse(raw):null;}catch(e){return null;}
}
function loadSettings(){
  try{const s=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');
    state.renderDistance=s.renderDistance??6;state.fov=s.fov??75;state.dayCycle=s.dayCycle!==false;state.clouds=s.clouds!==false;state.sound=s.sound!==false;AudioSys.volume=(s.volume??70)/100;
    $('optRenderDistance').value=state.renderDistance;$('optFov').value=state.fov;$('optVolume').value=(s.volume??70);
    $('optDayCycle').checked=state.dayCycle;$('optClouds').checked=state.clouds;$('optSound').checked=state.sound;
    updateSettingsLabels();
  }catch(e){}
}
function persistSettings(){
  localStorage.setItem(SETTINGS_KEY,JSON.stringify({renderDistance:state.renderDistance,fov:state.fov,dayCycle:state.dayCycle,clouds:state.clouds,sound:state.sound,volume:Math.round(AudioSys.volume*100)}));
  AudioSys.enabled=state.sound;
}
function updateSettingsLabels(){$('rdValue').textContent=state.renderDistance;$('fovValue').textContent=state.fov;$('volValue').textContent=Math.round(AudioSys.volume*100)+'%';}

// ============================== UI ==============================
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.add('hidden'),2200);}
function showScreen(id){for(const el of document.querySelectorAll('.screen'))el.classList.add('hidden');if(id)$(id).classList.remove('hidden');}
function refreshHotbar(){
  const hb=$('hotbar');hb.innerHTML='';
  state.hotbar.forEach((id,i)=>{
    const d=document.createElement('div');d.className='slot'+(i===state.selected?' selected':'');
    d.innerHTML=`<span class="num">${i+1}</span><img alt="${BLOCKS[id]?.name||''}" src="${blockIcon(id)}">`;
    d.onclick=()=>{selectSlot(i);};
    hb.appendChild(d);
  });
  const ih=$('invHotbar');if(ih){ih.innerHTML='';state.hotbar.forEach((id,i)=>{const d=document.createElement('div');d.className='slot'+(i===state.selected?' selected':'');d.innerHTML=`<img src="${blockIcon(id)}" alt="">`;d.onclick=()=>selectSlot(i);ih.appendChild(d);});}
}
function selectSlot(i){state.selected=i;refreshHotbar();showSelectedName();scheduleSave();}
function showSelectedName(){
  const el=$('selectedName');el.textContent=BLOCKS[state.hotbar[state.selected]]?.name||'';
  el.style.opacity=1;clearTimeout(el._h);el._h=setTimeout(()=>el.style.opacity=0,1400);
}
function buildInventory(){
  const grid=$('invGrid');grid.innerHTML='';
  for(const id of INVENTORY_BLOCKS){
    const d=document.createElement('div');d.className='slot';d.title=BLOCKS[id].name;
    d.innerHTML=`<img src="${blockIcon(id)}" alt="${BLOCKS[id].name}">`;
    d.onclick=()=>{state.hotbar[state.selected]=id;refreshHotbar();showSelectedName();AudioSys.click();scheduleSave();};
    grid.appendChild(d);
  }
  refreshHotbar();
}
function openInventory(){state.inventoryOpen=true;document.exitPointerLock?.();buildInventory();showScreen('inventory');}
function closeInventory(){state.inventoryOpen=false;showScreen(null);lockPointer();}
function lockPointer(){if(!state.paused&&state.started&&!state.inventoryOpen&&!isTouch){try{const p=glCanvas.requestPointerLock?.();if(p&&p.catch)p.catch(()=>{});}catch(e){}}}
function setHearts(){
  $('hearts').textContent='♥'.repeat(10);
  $('hunger').textContent='♦'.repeat(10);
}

// ============================== World start ==============================
async function startWorld(seed,save){
  state.seed=seed>>>0;state.chunks.clear();state.edits=new Map();state.meshQueue.clear();state.genQueue=[];
  if(save&&save.edits)for(const [k,v] of save.edits)state.edits.set(k,v);
  showScreen('loadingScreen');
  const R=state.renderDistance;
  const coords=[];
  for(let dx=-R;dx<=R;dx++)for(let dz=-R;dz<=R;dz++)coords.push([dx,dz,Math.abs(dx)+Math.abs(dz)]);
  coords.sort((a,b)=>a[2]-b[2]);
  $('loadingText').textContent='Carving terrain…';
  for(let i=0;i<coords.length;i++){
    generateChunk(coords[i][0],coords[i][1]);
    if(i%4===0){$('progressBar').style.width=((i+1)/coords.length*55)+'%';await new Promise(r=>requestAnimationFrame(r));}
  }
  $('loadingText').textContent='Planting trees…';
  $('progressBar').style.width='60%';await new Promise(r=>requestAnimationFrame(r));
  $('loadingText').textContent='Building landscape…';
  for(let i=0;i<coords.length;i++){buildChunkMesh(coords[i][0],coords[i][1]);if(i%4===0){$('progressBar').style.width=(60+(i+1)/coords.length*40)+'%';await new Promise(r=>requestAnimationFrame(r));}}
  if(save&&save.player){
    player.pos={...save.player.pos};player.yaw=save.player.yaw||0;player.pitch=save.player.pitch||0;player.flying=!!save.player.flying;
    if(save.hotbar)state.hotbar=save.hotbar; if(save.selected!=null)state.selected=save.selected;
    if(save.timeOfDay!=null)state.timeOfDay=save.timeOfDay;
  } else {
    player.pos=findSpawn();player.yaw=0.6;player.pitch=0;player.flying=false;player.vel={x:0,y:0,z:0};
  }
  state.started=true;state.paused=false;
  showScreen(null);$('hud').classList.remove('hidden');setHearts();refreshHotbar();showSelectedName();
  lockPointer();
  toast('World loaded — seed '+state.seed);
}
function pauseGame(){if(!state.started||state.inventoryOpen)return;state.paused=true;document.exitPointerLock?.();showScreen('pauseMenu');}
function resumeGame(){state.paused=false;showScreen(null);lockPointer();}
function quitToTitle(){saveWorld();state.started=false;state.paused=false;$('hud').classList.add('hidden');showScreen('titleScreen');refreshSaveInfo();}
function refreshSaveInfo(){
  const s=loadSave();
  $('saveInfo').textContent=s?`Saved world found (seed ${s.seed}, ${s.edits?.length||0} edits)`:'No saved world yet — Play creates a new one.';
}

// ============================== Input ==============================
const isTouch=('ontouchstart' in window)&&matchMedia('(pointer: coarse)').matches;
let dragging=false,lastMouse={x:0,y:0};
document.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='F3'){e.preventDefault();state.debug=!state.debug;$('debug').classList.toggle('hidden',!state.debug);return;}
  if(!state.started)return;
  if(e.code==='KeyF'&&!state.paused&&!state.inventoryOpen){player.flying=!player.flying;if(player.flying)player.vel.y=0;toast(player.flying?'Flying enabled':'Flying disabled');}
  if(e.code==='KeyE'&&!state.paused){state.inventoryOpen?closeInventory():openInventory();}
  if(e.code.startsWith('Digit')){const n=+e.code.slice(5);if(n>=1&&n<=9)selectSlot(n-1);}
  if(e.code==='Space')e.preventDefault();
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&state.inventoryOpen)e.preventDefault();
});
document.addEventListener('keyup',e=>{keys[e.code]=false;});
glCanvas.addEventListener('mousedown',e=>{
  AudioSys.ensure();
  if(!state.started||state.paused||state.inventoryOpen)return;
  if(document.pointerLockElement!==glCanvas&&!isTouch){lockPointer();return;}
  if(e.button===0){mouseDown.left=true;breakTimer=0;doBreak();}
  if(e.button===2){mouseDown.right=true;placeTimer=0;doPlace();}
  if(e.button===1){e.preventDefault();pickBlock();}
});
document.addEventListener('mouseup',e=>{if(e.button===0)mouseDown.left=false;if(e.button===2)mouseDown.right=false;});
document.addEventListener('contextmenu',e=>{if(state.started)e.preventDefault();});
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement===glCanvas){
    player.yaw-=e.movementX*0.0023;player.pitch=clamp(player.pitch-e.movementY*0.0023,-Math.PI/2+0.01,Math.PI/2-0.01);
  } else if(dragging&&state.started&&!state.paused){
    player.yaw-=(e.clientX-lastMouse.x)*0.005;player.pitch=clamp(player.pitch-(e.clientY-lastMouse.y)*0.005,-Math.PI/2+0.01,Math.PI/2-0.01);
    lastMouse={x:e.clientX,y:e.clientY};
  }
});
glCanvas.addEventListener('mousedown',e=>{if(document.pointerLockElement!==glCanvas){dragging=true;lastMouse={x:e.clientX,y:e.clientY};}});
document.addEventListener('mouseup',()=>dragging=false);
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==glCanvas&&state.started&&!state.inventoryOpen&&!state.paused)pauseGame();
});
glCanvas.addEventListener('wheel',e=>{
  if(!state.started||state.paused)return;
  selectSlot((state.selected+(e.deltaY>0?1:8))%9);
},{passive:true});
window.addEventListener('resize',()=>{});
window.addEventListener('beforeunload',()=>saveWorld());

// Touch controls (basic)
if(isTouch){
  const joy=$('joystick'),knob=$('joystickKnob');let joyId=null;
  const setKeysFromJoy=(dx,dy)=>{keys.KeyW=dy<-0.35;keys.KeyS=dy>0.35;keys.KeyA=dx<-0.35;keys.KeyD=dx>0.35;};
  joy.addEventListener('touchstart',e=>{e.preventDefault();joyId=e.changedTouches[0].identifier;},{passive:false});
  document.addEventListener('touchmove',e=>{
    for(const t of e.changedTouches){
      if(t.identifier===joyId){const r=joy.getBoundingClientRect();let dx=(t.clientX-(r.left+55))/45,dy=(t.clientY-(r.top+55))/45;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}knob.style.transform=`translate(${dx*30}px,${dy*30}px)`;setKeysFromJoy(dx,dy);}
    }
  },{passive:true});
  document.addEventListener('touchend',e=>{for(const t of e.changedTouches)if(t.identifier===joyId){joyId=null;knob.style.transform='';setKeysFromJoy(0,0);}});
  $('touchJump').addEventListener('touchstart',e=>{e.preventDefault();keys.Space=true;setTimeout(()=>keys.Space=false,150);},{passive:false});
  $('touchFly').addEventListener('touchstart',e=>{e.preventDefault();player.flying=!player.flying;toast(player.flying?'Flying on':'Flying off');},{passive:false});
  $('touchBreak').addEventListener('touchstart',e=>{e.preventDefault();mouseDown.left=true;doBreak();setTimeout(()=>mouseDown.left=false,100);},{passive:false});
  $('touchPlace').addEventListener('touchstart',e=>{e.preventDefault();mouseDown.right=true;doPlace();setTimeout(()=>mouseDown.right=false,100);},{passive:false});
  glCanvas.addEventListener('touchstart',e=>{lastMouse={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
  glCanvas.addEventListener('touchmove',e=>{const t=e.touches[0];player.yaw-=(t.clientX-lastMouse.x)*0.006;player.pitch=clamp(player.pitch-(t.clientY-lastMouse.y)*0.006,-1.55,1.55);lastMouse={x:t.clientX,y:t.clientY};},{passive:true});
}

// ============================== Buttons ==============================
function bindUI(){
  $('btnPlay').onclick=()=>{AudioSys.ensure();AudioSys.click();const input=$('seedInput').value.trim();const save=loadSave();
    if(input){startWorld(parseSeed(input),null);}
    else if(save){startWorld(save.seed,save);}
    else startWorld((Math.random()*1e9)|0,null);};
  $('btnNewWorld').onclick=()=>{AudioSys.click();const input=$('seedInput').value.trim();
    if(input)startWorld(parseSeed(input),null);else startWorld((Math.random()*1e9)|0,null);};
  $('btnHow').onclick=()=>{AudioSys.click();showScreen('helpMenu');};
  $('btnHelpDone').onclick=()=>{AudioSys.click();showScreen('titleScreen');};
  $('btnSettings').onclick=()=>{AudioSys.click();$('settingsMenu').dataset.from='title';showScreen('settingsMenu');};
  $('btnPauseSettings').onclick=()=>{AudioSys.click();$('settingsMenu').dataset.from='pause';showScreen('settingsMenu');};
  $('btnSettingsDone').onclick=()=>{AudioSys.click();persistSettings();showScreen($('settingsMenu').dataset.from==='pause'?'pauseMenu':'titleScreen');if(state.renderDistance)queueChunksAroundPlayer();};
  $('btnResume').onclick=()=>{AudioSys.click();resumeGame();};
  $('btnSave').onclick=()=>{AudioSys.click();saveWorld();toast('World saved');};
  $('btnQuitTitle').onclick=()=>{AudioSys.click();quitToTitle();};
  $('btnInvDone').onclick=()=>{AudioSys.click();closeInventory();};
  $('optRenderDistance').oninput=e=>{state.renderDistance=+e.target.value;updateSettingsLabels();persistSettings();};
  $('optFov').oninput=e=>{state.fov=+e.target.value;updateSettingsLabels();persistSettings();};
  $('optVolume').oninput=e=>{AudioSys.volume=+e.target.value/100;updateSettingsLabels();persistSettings();};
  $('optDayCycle').onchange=e=>{state.dayCycle=e.target.checked;persistSettings();};
  $('optClouds').onchange=e=>{state.clouds=e.target.checked;persistSettings();};
  $('optSound').onchange=e=>{state.sound=e.target.checked;AudioSys.enabled=state.sound;persistSettings();};
  $('seedInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('btnPlay').click();});
}
function parseSeed(s){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)||1337;}

// ============================== Main loop ==============================
let lastTime=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(0.05,(now-lastTime)/1000);lastTime=now;
  state.frames++;if(now-state.fpsTime>1000){state.fps=state.frames*1000/(now-state.fpsTime);state.frames=0;state.fpsTime=now;}
  if(state.started&&!state.paused){
    if(state.dayCycle)state.timeOfDay=(state.timeOfDay+dt/600)%1;
    updatePlayer(dt);
    // chunk streaming
    state.streamTimer-=dt;
    if(state.streamTimer<=0){state.streamTimer=0.3;const k=Math.floor(player.pos.x/CHUNK)+','+Math.floor(player.pos.z/CHUNK);if(k!==state.playerChunkKey){state.playerChunkKey=k;queueChunksAroundPlayer();unloadFarChunks();}else if(state.genQueue.length)queueChunksAroundPlayer();}
    if(state.genQueue.length){const [cx,cz]=state.genQueue.shift();generateChunk(cx,cz);state.meshQueue.add(chunkKey(cx,cz));}
    let budget=2;
    for(const k of [...state.meshQueue]){if(budget--<=0)break;const [cx,cz]=k.split(',').map(Number);buildChunkMesh(cx,cz);state.meshQueue.delete(k);}
    for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=12*dt;}
    particles=particles.filter(p=>p.life>0);
    state.saveTimer+=dt;if(state.saveTimer>15){state.saveTimer=0;saveWorld();}
    if(state.debug)$('debug').textContent=`BlockCraft ${state.fps.toFixed(0)} fps\nXYZ: ${player.pos.x.toFixed(2)} / ${player.pos.y.toFixed(2)} / ${player.pos.z.toFixed(2)}\nChunk: ${Math.floor(player.pos.x/16)}, ${Math.floor(player.pos.z/16)}  Chunks loaded: ${state.chunks.size}\nSeed: ${state.seed}  Time: ${state.timeOfDay.toFixed(3)}  ${player.flying?'Flying':'Walking'}${player.sprinting?' (sprint)':''}\nTarget: ${raycast(6)?.id?BLOCKS[raycast(6).id].name:'—'}`;
  }
  render();
}

// ============================== Boot ==============================
buildAtlas();
$('titleScreen').style.backgroundImage=`url(${tileIconURL(T('dirt'))})`;
if(!initGL()){/* message shown */}
highlightBuf=gl?gl.createBuffer():null;
particleBuf=gl?gl.createBuffer():null;
loadSettings();bindUI();refreshSaveInfo();
if(isTouch)$('touchControls').classList.remove('hidden');
requestAnimationFrame(loop);

// Debug/test hooks (harmless in normal play)
window.BlockCraft={state,player,B,BLOCKS,getBlock,setBlock,generateChunk,buildChunkMesh,raycast,doBreak,doPlace,startWorld,version:'1.0'};
