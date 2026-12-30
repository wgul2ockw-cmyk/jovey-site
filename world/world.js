async function worldData(url){
  const response=await fetch(url,{credentials:'omit',redirect:'error'});
  if(!response.ok)throw Error('Model unavailable');
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
}

;globalThis.JoveyParticipation=(()=>{
  const key = 'jovey.world.role.v1';
  const roles = Object.freeze([
    ['engineer','mill','lift'], ['farmer','square','water'], ['inventor','square','hatch'],
    ['baker','square','knead'], ['explorer','mill','mark']
  ].map(([role,district,action]) => Object.freeze({role, district, action, slot:0})));
  const empty = Object.freeze({role:null, district:null, action:null, slot:null});
  const find = id => roles.find(row => row.role === id);
  function create({storage, onChange = () => {}}) {
    const {total} = JoveyCast;
    let current = empty, closed = false;
    const forget = () => { try { storage?.removeItem(key); } catch {} };
    try {
      const saved = storage?.getItem(key);
      current = (total && find(saved)) || empty;
      if (saved != null && current === empty) forget();
    } catch { /* private tabs may block storage */ }
    function publish(next) {
      if (current === next) return;
      current = next;
      onChange(current);
    }
    onChange(current);
    return Object.freeze({
      read: () => current,
      choose(id) {
        const role = find(id);
        if (closed || !role || !total) throw new RangeError('Role unavailable');
        try { storage?.setItem(key,id); } catch { forget(); }
        publish(role);
      },
      reset() { if (!closed) { forget(); publish(empty); } },
      dispose() { if (!closed) { closed=true; publish(empty); } }
    });
  }
  return Object.freeze({roles,create});
})();
;globalThis.JoveyCast=(()=>{
 const bands=Object.freeze(['13–17','18–24','25–34','35–44','45–54','55–64','65+']);
 function series(seed){let n=seed;return limit=>{
   n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n/4294967296*limit);
 }}
 const skin=[0x88442c,0xaf6241,0xdb8952,0xf2a66c,0xfac597,0x633728,0xbe7758,0xe99a79];
 const hair=[0x2e2030,0x592b22,0xc97834,0x723827,0x1e1b2a,0x39262d,0x943c25,0x392728,0xe2ae55];
 const colors=[[0x196c7b,0xf7ba48],[0xb43643,0xffde84],[0x2f558f,0x81d2bf],[0x2d7551,0xffb640],[0x72548e,0xf9c384],
   [0xc36125,0x2e535c],[0x206a92,0xf6926f],[0x333958,0xffc969],[0x9e395f,0xfc9677],[0x418381,0xf8e59e],[0xe6a027,0x264754],[0x476581,0xe88050]];
 function design(i,age,gender){
   const r=series(Math.imul(i+19,10619863)),pick=a=>a[r(a.length)];
   const tone=pick(skin),base=pick(hair),[coat,trim]=pick(colors);
   const style=gender===0?pick(['bob','braids','puffs','pony','pixie','waves']):pick(['crop','curls','sweep','waves','quiff','crop','coils','short']);
   const silver=age>=5;
   const hairColor=silver?(i%4===2&&age===5?0x70605b:pick([0xb4a798,0xded9cc,0x918787,0xc6c9c2])):base;
   return Object.freeze({index:i,band:bands[age],age,gender:gender===0?'Female':'Male',

     tone,hair:hairColor,style,base,coat,trim,look:r(6),eyes:r(4),brow:r(4),smile:r(4),
     width:.9+r(6)*.041,jaw:.80+r(6)*.048,height:.936+r(6)*.024,
     glasses:r(5)==0||age>=5&&i%2===1,freckles:r(4)===0,
     beard:gender===1&&age>1?pick(['none','none','beard','stache','goatee','none']):'none'});
 }

 const {version,total}=JSON.parse(document.getElementById('town-count').textContent);
 if(version!==1||!Number.isSafeInteger(total)||total<0)throw Error('Town unavailable');
 const town=()=>Array.from({length:Math.min(total,96)},(_,i)=>design(i,(i*3+2)%bands.length,(i+Math.floor(i/14))%2));
 return Object.freeze({bands,total,town});
})();
;/* Town-scale doubles. Read the host's route and gait transforms after its tick.
   Suppress only its original drawings. All motion continues on the same clock. */
globalThis.makeCastWalkers=function(T,scene,batches,count,farmer){
 const pairs=Math.min(count,6);
 if(!count||batches.length!==pairs*2||
    batches.some((b,k)=>b.count!==Math.ceil((count-Math.floor(k/2))/pairs)*(k%2?2:1)))
   throw Error('Unexpected walking roster');
 const prior=batches.map(b=>b.visible);
 const material=new T.MeshLambertMaterial();
 function batch(geometry,capacity){
   const m=new T.InstancedMesh(geometry,material,capacity);
   m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);
   return m;
 }
 // Reuse actual v003 surface subsets in the small figures. Discard hidden
 // detail and articulation meshes to keep the street batches inexpensive.
 function partMesh(name,swatches){
   const b=farmer.groups[name],points=[];
   for(let j=0;j<b.i.length;j+=3){
     if(!swatches.includes(b.c[3*b.i[j]]))continue;
     for(let v=0;v<3;v++){
       const i=3*b.i[j+v];
       points.push(b.p[i]*1e-5,b.p[i+1]*1e-5,b.p[i+2]*1e-5);
     }
   }
   if(!points.length)throw Error('Source material changed');
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   g.computeVertexNormals();
   return g;
 }
 const skins=batch(partMesh('head',[61517]),count),coats=batch(partMesh('coat',[562]),count);
 const hair=batch(partMesh('head',[2681,1453,4366]),count);
 const lapels=batch(partMesh('coat',[57646]),count);
 const boxes=batch(new T.BoxGeometry(),16*count),balls=batch(new T.DodecahedronGeometry(),14*count);
 const layers=[boxes,balls,skins,coats,hair,lapels],matrix=new T.Matrix4(),tmp=new T.Matrix4(),object=new T.Object3D(),color=new T.Color();
 const sources=Array.from({length:count},(_,i)=>batches[2*(i%pairs)]);
 const legs=Array.from({length:count},(_,i)=>batches[2*(i%pairs)+1]);
 let groups=[],hidden=-1;
 function dress(cast,slot){
   if(cast.length!==count||slot!==null&&(!Number.isInteger(slot)||slot<0||slot>=count))throw Error('Unknown walking slot');
   groups=[];hidden=slot;
   for(const m of layers)m.count=0;
   cast.forEach((v,i)=>{
     if(i===slot)return;
     const cluster={parts:[],source:sources[i],id:Math.floor(i/pairs)};
     groups.push(cluster);
     function part(mesh,tint,x,y,z,w,h,d,rz=0){
       const k=mesh.count++;
       if(k>=mesh.instanceMatrix.count)throw Error('Walker capacity');
       object.position.set(x,y,z);object.rotation.z=rz;object.scale.set(w,h,d);object.updateMatrix();
       mesh.setColorAt(k,color.setHex(tint));
       cluster.parts.push({mesh,k,local:object.matrix.clone()});
     }
     const box=(...p)=>part(boxes,...p),ball=(...p)=>part(balls,...p);
     const young=v.age===0,y=young?.405:.46,scale=young?.266:.311;
     const w=.382*v.width, h=.378*v.height;
     for(const [m,c] of [[coats,v.coat],[lapels,0xffefd6]])part(m,c,0,.193,0,scale,scale,scale);
     part(skins,v.tone,0,y,.012,w,h,.38);
     const long=['bob','braids','pony','waves','puffs'].includes(v.style);
     const curls=['coils','curls','puffs'].includes(v.style);
     if(!long&&!curls){
       part(hair,v.hair,0,y,.012,w,h,.38);
       ball(v.hair,0,y+.061,-.009,w*.245,.045,.079);
     }
     else{
       ball(v.hair,0,y+.065,-.003,.094,.052,.095);
       ball(v.hair,0,y+.026,-.045,.093,.096,.05);
     }
     for(const s of [-1,1]){
       ball(v.coat,s*.081,.268,0,.035,.082,.041);
       box(v.trim,s*.082,.204,0,.051,.017,.055);
       ball(v.tone,s*.082,.184,.004,.024,.028,.026);
       box(0x241c2e,s*.024,y+.008,.072,v.glasses?.019:.012,.016,.004);
       box(v.hair,s*.024,y+.034,.072,.028,.008,.005,s*.08);
       if(long)ball(v.hair,s*w*.18,y-.008,-.009,.034,.099,.055);
       if(curls)ball(v.hair,s*.046,y+.071,.044,.055,.047,.047);
       if(v.look===0||v.look===2)box(v.trim,.033*s,.295,.046,.013,.104,.01,-s*.18);
     }
     box(v.beard!=='none'?v.hair:0x702828,0,y-.028,.072,.043,.011,.004);
     if(v.glasses)box(0x352937,0,y+.011,.075,.05,.004,.004);
     if(v.look%2===0)box(v.trim,-.016,y-.128,.061,.019,.048,.018,-.42);
     if(v.look===1||v.look===3)box(0xffe9bf,0,.242,.046,.089,.113,.013);
   });
   for(const m of layers)if(m.instanceColor)m.instanceColor.needsUpdate=true;
   for(const b of batches)b.visible=false;
 }
 function tick(){
   for(const {source,id,parts} of groups){
     source.getMatrixAt(id,matrix);
     for(const p of parts)p.mesh.setMatrixAt(p.k,tmp.multiplyMatrices(matrix,p.local));
   }
   for(const m of layers)if(m.count)m.instanceMatrix.needsUpdate=true;
   // Keep the original leg animation. Exclude the pair for the resident at work.
   for(const pair of new Set(legs))pair.visible=true;
   if(hidden!==null){
     const leg=legs[hidden],j=2*Math.floor(hidden/pairs);
     tmp.makeTranslation(0,-200,0);leg.setMatrixAt(j,tmp);leg.setMatrixAt(j+1,tmp);
     leg.instanceMatrix.needsUpdate=true;
   }
 }
 function dispose(){
   batches.forEach((b,i)=>b.visible=prior[i]);
   layers.forEach(m=>{m.removeFromParent();m.geometry.dispose();m.dispose()});
   material.dispose();
 }
 return {dress,tick,dispose,get count(){return groups.length}};
};

;/* Art variations for a fictional resident. Geography never enters the model.
   Keep the farmer's eye highlights, hand joints and characteristic planar cheeks. */
globalThis.JoveyWardrobe=(()=>{
 function swatches(T,v){
   const rgb=(hex,m=1)=>new T.Color(hex).multiplyScalar(m).toArray().map(n=>Math.min(65535,Math.round(n*65535)));
   const c=v.coat,h=v.hair;
   return new Map([
     [61517,rgb(v.tone)], [62741,rgb(v.tone,1.17)],
     [2681,rgb(h)],[1453,rgb(h,.64)],[4366,rgb(h,1.4)],[2013,v.age>=5?rgb(v.age===6?0x766c69:0x614d46):rgb(v.base,.64)],
     [562,rgb(c)],[637,rgb(c,.6)],[79,rgb(c,.38)],[2521,rgb(c,1.22)],
     [1113,rgb(c,1.13)],[1391,rgb(v.trim)],[2334,rgb(v.trim,.83)],[148,rgb(c,.6)],
     [3570,rgb([0x29304a,0x264d65,0x624136,0x4f4049,0x22464c,0x443b48][v.look])],
     [1651,rgb(v.trim)],[28268,rgb(v.look%2?0xad7045:0xd59140)]
   ]);
 }
 function customize(g,b,name,v,colors){
   const position=g.attributes.position, array=g.attributes.color.array;
   const replace=name==='head'&&v.style!=='sweep';
   const isHair=i=>[2681,1453,4366].includes(b.c[3*i]);
   if(replace){
     const index=[];
     for(let j=0;j<b.i.length;j+=3)if(!isHair(b.i[j]))index.push(b.i[j],b.i[j+1],b.i[j+2]);
     g.setIndex(index);
   }
   for(let i=0;i<position.count;i++){
     const tone=colors.get(b.c[3*i]);if(tone)array.set(tone,i*3);
     if(name==='head'&&b.c[3*i]===61517){
       const depth=Math.max(0,Math.min(1,(-position.getY(i)-.015)/.142));
       position.setX(i,position.getX(i)*(1+(v.jaw-1)*depth));
     }
   }
 }
 function fit({head,coat,eyes,brows,mouth},v){
   const young=v.age===0;
   head.scale.set(v.width*(young?1.09:1),v.height,1);
   head.position.y+=.17*(v.height-1);
   const gap=[.054,.063,.068,.075][v.eyes];
   const lift=young?-.009:v.age>4?.005:0;
   for(let i=0;i<2;i++){
     const s=i?1:-1,e=eyes[i],b=brows[i];
     e.position.set(gap*s,.026+lift,.155);
     e.scale.set(young?1.19:.91+v.eyes*.064,(young?1.32:.9+v.smile*.071),1);
     b.position.set((gap+.003)*s,.095+lift,.156);
     b.scale.set(.79+v.brow*.09+(v.age>=5?.12:0),[.55,1,.81,.71][v.brow]+(v.age>=5?.20:0),1);
     b.rotation.z=s*[-.19,.17,-.07,.055][v.brow];
   }
   mouth.scale.x=[.73,.94,1.10,.81][v.smile];
   mouth.rotation.z=[0,.075,-.055,.013][v.smile];
   mouth.position.y-=v.age>=4?.004:0;
   return {gap,lift};
 }
 function style(actor,v,role,{T,box,ball,ring,add}){
   const {head:H,coat:B,gap,lift}=actor;
   const hair=v.hair,shade=(hex,k)=>new T.Color(hex).multiplyScalar(k).getHex();
   const edge=shade(hair,.61),shine=shade(hair,1.23),ink=0x302333,gold=0xf4b948;
   const poly=(p,c,...args)=>add(p,new T.DodecahedronGeometry(1,0),c,...args);
   const tuft=(c,...args)=>poly(H,c,...args);
   const cut=v.style;
   const long=['bob','braids','waves','pony','puffs'].includes(cut);
   if(cut!=='sweep'){
     // Fit a beveled hair cap under any of the five occupational hats.
     tuft(hair,0,.164,-.012,.23,.125,.225);
     tuft(edge,0,.058,-.101,.215,long?.242:.16,.142);
     for(const s of [-1,1]){
       tuft(hair,s*.159,.097,-.015,.067,.142,.179);
       tuft(edge,s*.16,.047,.084,.026,.07,.047);
       if(cut==='coils'||cut==='curls'||cut==='puffs'){
         for(let j=0;j<3;j++)tuft(j===0?edge:hair,s*.169,.02+.055*j,.069,.067,.066,.073);
       }
       if(['waves','bob','braids','pony'].includes(cut)){
         tuft(hair,.162*s,.026,-.055,.083,.219,.147,0,0,.045*s);
         tuft(shine,.183*s,.051,.077,.049,.167,.048,0,0,.106*s);
         if(cut==='bob')tuft(hair,.163*s,-.082,.026,.072,.111,.114);
         if(cut==='waves')tuft(hair,.182*s,-.106,-.052,.099,.136,.142);
       }
       if(cut==='puffs')tuft(hair,.235*s,-.048,-.072,.12,.124,.118);
       if(cut==='braids'){
         for(let j=0;j<6;j++)tuft(j%2?hair:edge,(.185+.019*(j%2))*s,-.079-.038*j,.098+j*.006,.05-j*.002,.059,.052);
         tuft(v.trim,.195*s,-.276,.133,.039,.025,.045);
       }
     }
     if(cut==='pony'){
       tuft(v.trim,-.158,.008,-.157,.071,.075,.079);
       tuft(hair,-.209,-.094,-.143,.094,.157,.107,0,0,-.31);
     }
     if(['coils','curls','puffs'].includes(cut)){
       for(let j=-3;j<=3;j++){
         tuft(j%2?shine:hair,j*.05,.174-.018*Math.abs(j%2),.157-.004*j*j,.065,.067,.071,0,.4*j);
         tuft(hair,j*.051,.193,.068,.073,.062,.084);
       }
     }else if(cut==='crop'||cut==='short'){
       box(H,hair,0,.169,.103,.304,.061,.134,0,0,cut==='crop'?.061:0);
       if(cut==='crop')for(let j=0;j<4;j++)tuft(j%2?hair:shine,-.124+.066*j,.153+j*.006,.148,.06,.042,.043,0,0,.31);
     }else if(cut==='quiff'||cut==='pixie'){
       tuft(hair,.016,.175,.126,.196,.089,.091,0,.09,.31);
       tuft(shine,-.036,.147,.167,.152,.043,.052,.03,0,.298);
       tuft(hair,.126,.169,.085,.069,.101,.087,0,0,.38);
     }else{
       for(const s of [-1,1])tuft(s>0?hair:shine,.107*s,.161,.117,.132,.064,.077,0,0,-.45*s);
       if(cut==='bob')box(H,hair,0,.164,.144,.296,.084,.057,0,0,-.075);
     }
   }
   // Expressions, cheeks, glasses, facial hair and ageing cues remain legible
   // as silhouettes and simple planes at phone sizes.
   const line=shade(v.tone,.52);
   const grey=v.age>=5?0xd4c9b9:0xa59a8e;
   const whiskers=v.age>=5?0xafa497:hair;
   for(const s of [-1,1]){
     if(v.age>=4){
       tuft(grey,s*.165,.065,.129,.016,.055,.022,0,0,-s*.19);
       if(v.age>=5){
         tuft(0x938d86,s*.174,.093,.135,.026,.067,.042,0,0,s*.12);
         tuft(grey,s*.156,.101,.151,.024,.048,.03,0,0,s*.31);
         tuft(grey,s*.176,.039,.114,.018,.06,.021);
       }
     }
     if(v.age>=5){
       for(const i of [0,1])box(H,line,s*.113,.009-.014*i,.154,.022,.004,.002,0,0,(i?-.32:.13)*s);
       box(H,line,s*.069,-.074,.154,.023,.003,.002,0,0,-.87*s);
     }
     if(v.freckles||v.age===0){
       for(const [x,y] of [[.098,-.015],[.115,-.027],[.087,-.032]])tuft(line,x*s,y,.154,.0044,.0044,.002);
     }
     if(v.glasses){
       ring(H,ink,s*gap,.027+lift,.168,.045,.0063);
       box(H,ink,.128*s,.037+lift,.165,(.17-gap-.041),.009,.008,0,.1*s,0);
       box(H,ink,.161*s,.037+lift,.104,.007,.009,.122);
       tuft(gold,.158*s,.037+lift,.164,.0067,.007,.007);
     }
     if(v.beard==='stache'||v.beard==='beard'){
       tuft(edge,s*.031,-.035,.167,.042,.014,.018,0,0,-s*.23);
     }
     if(v.beard==='beard'){
       tuft(hair,s*.105,-.109,.111,.045,.084,.054,0,0,-s*.33);
       tuft(edge,s*.111,-.134,.092,.036,.069,.048,0,0,-s*.48);
     }
     if(v.gender==='Female'&&v.index%3!==0)tuft(gold,s*.189,-.087,.093,.012,.017,.012);
   }
   if(v.glasses)box(H,ink,0,.033+lift,.17,2*gap-.084,.009,.008);
   if(v.beard==='beard')tuft(hair,0,-.153,.112,.14,.061,.06);
   if(v.beard==='goatee')tuft(whiskers,0,-.141,.151,.047,.038,.014);
   // Wardrobe layers follow the torso. Tailoring and work gear are reusable.
   const trim=v.trim,cloth=v.coat,dark=shade(cloth,.47),cream=0xffefd2;
   const apron=role==='baker'||v.look===1, bib=role==='baker'?cream:dark;
   const belt=(c,y)=>{box(B,c,0,y,.161,.39,.046,.024);box(B,gold,0,y,.181,.059,.042,.02)};
   const strap=(c,s)=>box(B,c,.115*s,.321,.153,.043,.332,.021,0,0,-s*.17);
   if(apron){
     for(const s of [-1,1])strap(bib,s);
     box(B,bib,0,.263,.169,.264,.244,.023);
     box(B,bib,0,.039,.16,.368,.262,.031);
     box(B,trim,0,.167,.181,.376,.036,.018);
     box(B,cloth,0,.076,.181,.169,.083,.018);
     box(B,trim,0,.112,.192,.172,.013,.011);
   }else if(v.look===0||v.look===2){
     for(const s of [-1,1]){
       strap(v.look===0?trim:dark,s);
       box(B,dark,s*.098,.238,.164,.053,.056,.021);
       box(B,gold,s*.098,.241,.179,.032,.036,.012);
     }
     belt(dark,.171);
   }else if(v.look===3||role==='explorer'){
     belt(0x573a31,.135);
     for(const s of [-1,1]){
       box(B,dark,s*.103,.309,.15,.107,.104,.019);
       box(B,trim,s*.103,.354,.164,.118,.033,.012);
       poly(B,gold,s*.103,.324,.169,.009,.009,.005);
     }
   }else if(v.look===4){
     box(B,dark,0,.267,.171,.062,.429,.021,0,0,-.63);
     box(B,0x8e4529,-.142,.075,.156,.196,.161,.095);
     box(B,0xc77835,-.142,.129,.203,.194,.069,.027);
     box(B,gold,-.142,.094,.226,.027,.043,.012);
   }else{
     for(const s of [-1,1]){
       box(B,trim,.091*s,.28,.151,.127,.297,.024,0,0,-.08*s);
       box(B,dark,.043*s,.312,.168,.019,.247,.016,0,0,-.086*s);
     }
   }
   if(v.look%2===0||role==='explorer'){
     for(const s of [-1,1])box(B,trim,s*.067,.497,.18,.156,.069,.031,0,0,s*.36);
     poly(B,trim,0,.465,.191,.048,.043,.032);
     box(B,trim,-.039,.407,.19,.055,.135,.019,0,0,-.5);
   }
 }
 return {swatches,customize,fit,style};
})();

;globalThis.makeJoveyFarmer = function(T,root,role,asset,person){
  if(asset?.meshes!==418)throw Error('Unexpected resident mesh');
  const wardrobe=globalThis.JoveyWardrobe,colors=person&&wardrobe.swatches(T,person);
  const parts=asset.groups,origin=name=>new T.Vector3().fromArray(parts[name].origin);
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide,flatShading:true});
  function attach(name,parent,pivot){
    const b=parts[name],g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p.map(n=>n/100000),3));
    g.setAttribute('color',new T.BufferAttribute(Uint16Array.from(b.c),3,true));
    g.setIndex(b.i);
    if(person)wardrobe.customize(g,b,name,person,colors);
    g.computeVertexNormals();
    const m=new T.Mesh(g,fabric);
    m.name=name;parent.add(m);m.castShadow=m.receiveShadow=true;
    if(pivot)m.position.copy(origin(name)).sub(origin(pivot));
    return m;
  }
  const boots=attach('boots',root),coat=attach('coat',root,'boots');
  boots.position.x=coat.position.x=-.44;
  boots.rotation.y=role==='baker'?.76:.34;
  const head=attach('head',coat,'coat');
  const hat=attach('hat',head,'head');
  hat.visible=role==='farmer'||role==='explorer';
  const mouth=attach('mouth',head,'head');
  const eyes=['R','L'].map(side=>attach('eye'+side,head,'head'));
  const brows=['R','L'].map(side=>attach('brow'+side,head,'head'));
  const fit=person&&wardrobe.fit({head,coat,eyes,brows,mouth},person);
  const mouthBase=mouth.position.clone();
  const rest=eyes.map((eye,i)=>({x:eye.position.x,y:eye.scale.y,b:brows[i].position.y}));
  const zAxis=new T.Vector3(0,0,1),normal=new T.Vector3(),up=new T.Vector3(),m=new T.Matrix4();
  const arms=['R','L'].map((side,i)=>{
    const upper=attach('upper'+side,root),lower=attach('lower'+side,root),hand=attach('hand'+side,root);
    const shoulder=origin('upper'+side).sub(origin('coat'));
    const dir=new T.Vector3(),bend=new T.Vector3(),target=new T.Vector3(),s=i?1:-1;
    return function grip(x,y,z){
      upper.position.copy(shoulder).applyQuaternion(coat.quaternion).add(coat.position);
      target.set(x,y,z);
      // Keep the source sleeve lengths. Solve the wrist inside a .329 + .299 m reach.
      dir.subVectors(target,upper.position);
      const length=dir.length();dir.normalize();
      const span=Math.min(.6279,Math.max(.066,length-.087));
      hand.position.copy(upper.position).addScaledVector(dir,span);
      const along=(span*span+.329*.329-.299*.299)/(2*span);
      bend.set(s*.68,-.57,-.82);
      bend.addScaledVector(dir,-bend.dot(dir)).normalize();
      lower.position.copy(upper.position).addScaledVector(dir,along)
        .addScaledVector(bend,Math.sqrt(Math.max(0,.329*.329-along*along)));
      upper.quaternion.setFromUnitVectors(zAxis,normal.subVectors(lower.position,upper.position).normalize());
      lower.quaternion.setFromUnitVectors(zAxis,normal.subVectors(hand.position,lower.position).normalize());
      // The source palm faces local +Z and fingers run along local +X.
      normal.set(-s*.65,role==='baker'?-1:-.39,.22);
      up.crossVectors(normal,dir).normalize();
      normal.crossVectors(dir,up).normalize();
      hand.quaternion.setFromRotationMatrix(m.makeBasis(dir,up,normal));
    };
  });
  function sample(t,p){
    const knead=role==='baker',cycle=t%4.6;
    const look=.5-.5*Math.cos(Math.min(1,Math.max(0,(cycle-1.38)/1.22))*Math.PI*2);
    coat.rotation.set((knead?.23:.048)+(knead?.136:.04)*p,knead?.95:.44,-.036*p);
    head.rotation.set(-.18+.146*p-.167*look-(knead?.12:0), (knead?-.735:-.385)+.198*p-.23*look,Math.sin(t*2.13)*.054);
    for(let i=0;i<2;i++){
      const blink=1-.94*Math.max(0,1-Math.abs(cycle-1.09-i*.017)/.103);
      eyes[i].scale.y=blink*rest[i].y;
      eyes[i].position.x=rest[i].x+.007*(p-look);
      brows[i].position.y=rest[i].b+.012*look*(i?.64:1);
    }
    mouth.position.y=mouthBase.y+.004*look;
    mouth.scale.y=(.73+.31*look)*(person?[.8,.92,1.16,.68][person.smile]:1);
    if(!knead)arms[0](-.763,.453+.02*p,.29);
  }
  return {head,coat,arms,...fit,sample,dispose:()=>fabric.dispose()};
};

;/* Place one animated stand-in at a host-provided work pad. Y up, camera on +Z.
   sample(t) uses absolute seconds. No scene, clock, input, fetch or render loop here. */
globalThis.makeWorldResident = function makeWorldResident(T, choice, farmer, person) {
  'use strict';
  const {role} = choice;
  const wood=0x98502d, lightWood=0xe3a052, cream=0xfff3d3, brass=0xffb433, sea=0x1d9aa2, iron=0x485d67;
  const root=new T.Group();
  root.name='World · '+role;
  function group(p,x=0,y=0,z=0) {
    const o=new T.Group();p.add(o);o.position.set(x,y,z);return o;
  }
  // Batch the fixed details of each joint. Only moving joints need separate draws.
  const buckets=new Map();
  function add(parent,shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const geo=shape.index ? shape.toNonIndexed() : shape;
    geo.scale(w,h,d);geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    if (!buckets.has(parent)) buckets.set(parent,{positions:[],colors:[]});
    const b=buckets.get(parent), c=new T.Color(color);
    b.positions.push(...geo.attributes.position.array);
    for(let i=0;i<geo.attributes.position.count;i++) b.colors.push(c.r,c.g,c.b);
    geo.dispose();shape.dispose();
  }
  const ball=(p,c,...a)=>add(p,new T.SphereGeometry(1,14,10),c,...a);
  const box=(p,c,...a)=>add(p,new T.BoxGeometry(1,1,1),c,...a);
  const drum=(p,c,x,y,z,r,h,s=r,rx=0,rz=0)=>add(p,new T.CylinderGeometry(r,s,h,16),c,x,y,z,1,1,1,rx,0,rz);
  const ring=(p,c,x,y,z,r,t,rx=0)=>add(p,new T.TorusGeometry(r,t,7,20),c,x,y,z,1,1,1,rx);
  const flat=Math.PI/2;
  const actor=makeJoveyFarmer(T,root,role,farmer,person);
  if(person)JoveyWardrobe.style(actor,person,role,{T,box,ball,ring,add});
  const arms=actor.arms,head=group(actor.head,0,.103,.004);
  head.scale.setScalar(.53);
  if(role==='engineer'){
    ball(head,brass,0,.223,0,.469,.31,.458);
    drum(head,0xffbd32,0,.208,.045,.503,.054);
    box(head,0xf4981e,0,.416,.03,.085,.219,.543);
    box(head,0xf4981e,0,.351,.337,.085,.195,.135);
    ball(head,cream,0,.313,.459,.071,.071,.017);
  }else if(role==='baker'){
    drum(head,cream,0,.316,0,.437,.30);
    for(let i=-1;i<=1;i++) ball(head,0xfff9ed,i*.273,.511-.075*Math.abs(i),0,.251,.227,.393);
    drum(head,0xffd8a6,0,.196,0,.447,.052);
  }else if(role==='inventor'){
    ball(head,sea,0,.233,0,.475,.307,.436);
    drum(head,wood,0,.267,0,.469,.107);
    for(const i of [-1,1]){
      drum(head,0xa2e7ee,i*.185,.314,.425,.123,.067,.123,flat);
      ring(head,brass,i*.185,.314,.465,.123,.028);
      box(head,cream,i*.185-.029,.35,.465,.032,.081,.02,0,0,-.5);
    }
  }else if(role==='explorer'){
    // The explorer wears the farmer's own hat with a small trail feather.
    ball(head,0x328959,.36,.481,.332,.088,.218,.057,0,0,-.43);
    ball(head,brass,.318,.364,.391,.049,.067,.035);
  }
  if(person)root.scale.setScalar(person.age===0?.88:person.age===1?.97:1);
  const prop=group(root,.418,0,.31), moving=group(prop);
  const pi=Math.PI;
  let update;
  if(role==='engineer'){
    box(prop,0x3aadc6,.06,.055,.015,1.13,.1,.58);
    for(const i of [-1,1])box(prop,wood,.06,.076,i*.294,1.15,.15,.051);
    box(prop,wood,0,.33,-.181,.138,.664,.11);
    moving.position.y=.51;
    for(const i of [-1,1])ring(moving,wood,0,0,i*.125,.368,.042);
    for(let j=0;j<8;j++){
      const a=pi*j/4;
      box(moving,lightWood,Math.cos(a)*.41,Math.sin(a)*.41,0,.116,.051,.36,0,0,a);
      if(j<4)box(moving,wood,0,0,.102,.732,.043,.045,0,0,a);
    }
    drum(moving,iron,0,0,0,.093,.403,.093,flat);
    drum(moving,brass,0,0,.211,.059,.026,.059,flat);
    const drops=[0,1,2].map(()=>{const d=group(prop);ball(d,0x83eaf2,0,0,0,.035,.066,.033);return d;});
    update=(t)=>{
      moving.rotation.z=-t*1.22;
      const sweep=(t*1.22)%(pi*.5),push=Math.min(1,sweep/1.13);
      const a=3.19-1.13*push+.565*(1-Math.cos(pi*Math.max(0,(sweep-1.13)/(pi*.5-1.13))));
      const back=.093*Math.sin(pi*Math.max(0,(sweep-1.13)/(pi*.5-1.13)));
      arms[1](.418+.413*Math.cos(a)-back,.51+.413*Math.sin(a),.148-back);

      drops.forEach((drop,i)=>{const f=(t*1.55+i/3)%1;drop.position.set(.356+f*.154,.595-f*f*.456,.16);});};
  }else if(role==='farmer'){
    box(prop,wood,.135,.165,.084,.732,.325,.558);
    box(prop,0x4d2924,.135,.326,.084,.677,.052,.52);
    for(const y of [.132,.288])box(prop,lightWood,.135,y,.367,.73,.122,.037);
    for(let i=0;i<3;i++){
      for(const s of [-1,1])ball(prop,0x45894b,.215*i-.155+s*.064,.399,.105,.107,.061,.118,0,0,s*.47);
      ball(prop,0x95cd42,.215*i-.155,.491,.115,.037,.085,.049);
    }
    moving.position.set(-.42,.735,.051);
    drum(moving,sea,0,0,0,.135,.224,.138);
    ring(moving,iron,-.1,.03,0,.123,.022);
    drum(moving,sea,.18,.044,0,.045,.276,.054,0,-1.04);
    const drops=[0,1,2,3].map(()=>{const d=group(prop);ball(d,0x53ccee,0,0,0,.026,.047,.026);return d;});
    update=(t)=>{moving.rotation.z=-.35-.35*Math.sin(t*2.3);
      const a=moving.rotation.z, c=Math.cos(a),s=Math.sin(a);
      arms[1](-.002-.212*c-.028*s,.735-.212*s+.028*c,.361);
      const x=-.42+.3*c-.112*s,y=.735+.30*s+.112*c;
      drops.forEach((d,i)=>{const f=(t*2.4+i/4)%1;d.position.set(x+f*.18,y-.03-f*f*(y-.45),.05);d.visible=a<-.245;});};
  }else if(role==='inventor'){
    for(const s of [-1,1])box(prop,wood,s*.32,.452,0,.095,.9,.124);
    box(prop,0xcb4935,0,.958,0,.89,.159,.29);
    box(prop,wood,0,.043,0,.75,.083,.23);
    for(let i=-1;i<=1;i++)box(moving,lightWood,i*.174,.293,.012,.166,.469,.079);
    for(const y of [.114,.475])box(moving,wood,0,y,.066,.531,.065,.057);
    ball(moving,brass,0,.286,.072,.07,.07,.046);
    const lever=group(prop,-.379,.625,.09);
    box(lever,iron,0,.106,0,.041,.212,.059);
    ball(lever,0xdb4236,0,.196,0,.07,.07,.068);
    update=t=>{const f=Math.min(1,Math.max(0,.5-.76*Math.cos(t*1.94)));
      moving.position.y=.365*f;lever.rotation.z=.29+f*.92;
      arms[1](.039-.196*Math.sin(lever.rotation.z),.625+.196*Math.cos(lever.rotation.z),.341);};
  }else if(role==='baker'){
    prop.position.set(.243,.156,.236);
    box(prop,wood,-.14,.526,0,.923,.124,.689);
    for(const x of [-.47,.188])for(const z of [-.242,.242])box(prop,lightWood,x,.162,z,.104,.636,.104);
    box(prop,lightWood,-.14,.603,0,.936,.049,.697);
    moving.position.set(-.306,.628,-.013);
    ball(moving,0xffdf99,0,.061,0,.184,.139,.278);
    drum(prop,cream,.159,.734,-.1,.072,.204,.093);
    drum(prop,brass,.159,.85,-.1,.077,.039);
    update=(t,p)=>{
      moving.scale.set(1+.22*p,1-.48*p,1+.17*p);
      arms[0](-.112+.066*p,1.025-.107*p,.318);
      arms[1](-.092+.056*p,1.027-.11*p,.127);};
  }else{
    prop.position.x=.27;
    drum(prop,wood,0,.577,0,.05,1.15);
    ball(prop,brass,0,1.184,0,.083,.083,.083);
    for(const i of [-1,1]){
      box(moving, i<0?brass:sea,i*.123,.116*i,0,.639,.207,.07);
      box(moving,i<0?brass:sea,i*.422,.116*i,0,.147,.147,.072,0,0,pi/4);
      box(moving,cream,i*.19,.116*i,.039,.24,.032,.019);
      for(const s of [-1,1])box(moving,cream,i*.306,.116*i+.033*s,.039,.108,.032,.019,0,0,-i*s*.78);
    }
    update=t=>{
      moving.position.y=.563+.318*Math.min(1,Math.max(0,.5-.755*Math.cos(t*1.6)));
      arms[1](.029,moving.position.y-.09,.257);};
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,flatShading:true});
  for(const [parent,b] of buckets){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  }
  buckets.clear();
  const shade=new T.Mesh(new T.CircleGeometry(1.09,40),new T.MeshBasicMaterial({color:0x333824,transparent:true,opacity:.18,depthWrite:false}));
  shade.rotation.x=-flat;shade.scale.y=.54;shade.position.set(.01,.016,.098);root.add(shade);
  function sample(t){
    const knead=role==='baker',p=.5-.5*Math.cos(t*(knead?4.8:2.44));
    actor.sample(t,p);
    update(t,p);
  }
  function dispose(){
    root.removeFromParent();
    root.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    actor.dispose();shade.material.dispose();material.dispose();
  }
  sample(.7);
  return {root,head,sample,dispose};
};

;/* For a new population without matching baked frames, paint only the portraits
   needed by the gallery. Use the existing WebGL renderer and restore its state. */
function makeResidentPortraits(T,renderer,asset,cast){
  const stage=new T.Scene(),size=160;
  const key=new T.DirectionalLight(0xffefd5,2.22),rim=new T.DirectionalLight(0xffead2,2.1);
  key.position.set(4,6,4);rim.position.set(-2,3,-3);
  stage.add(key,rim,new T.HemisphereLight(0xfffafa,0xffdcbb,1.85));
  const texture=new T.WebGLRenderTarget(size,size,{samples:2});
  texture.texture.colorSpace=T.SRGBColorSpace;
  const pixels=new Uint8Array(size*size*4),surface=document.createElement('canvas');
  surface.width=surface.height=size;
  const ctx=surface.getContext('2d'),img=ctx.createImageData(size,size);
  return (index,role)=>{
    const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
    const actor=makeWorldResident(T,{role},asset,cast[index]);
    try{
      actor.sample(.04);stage.add(actor.root);
      const s=(role==='portrait'?.36:.445)*actor.root.scale.x;
      const camera=new T.OrthographicCamera(-s,s,s,-s,.1,40);
      const p=new T.Vector3(-.402,1.487,.10).multiplyScalar(actor.root.scale.x);
      camera.position.copy(p).add(new T.Vector3(-.92,.55,8));camera.lookAt(p);
      renderer.setRenderTarget(texture);renderer.render(stage,camera);
      renderer.readRenderTargetPixels(texture,0,0,size,size,pixels);
      for(let row=0;row<size;row++){
        const from=(size-row-1)*size*4;
        img.data.set(pixels.subarray(from,from+size*4),row*size*4);
      }
      ctx.putImageData(img,0,0);
      return surface.toDataURL('image/webp',.9).split(',')[1];
    }finally{
      renderer.setRenderTarget(old);renderer.shadowMap.needsUpdate=shadow;
      actor.dispose();
    }
  };
}

;/* Mounted from the World controller. One clock, canvas, town, report and slot set. */
function prepareResidents(){
 'use strict';
 const $=id=>document.getElementById(id),read=id=>JSON.parse($(id).textContent);
 const P=JoveyParticipation,C=JoveyCast;
 const cast=C.town(),jobs=read('jobs');
 const slotKey='jovey.world.slot.v1';
 if(!cast.length)return;
 const cache=null,art={faces:[],jobs:[]};
 let paint=null;
 const picture=(img,index,job)=>{
   const src=job==null?art.faces[index]:art.jobs[index]?.[job];
   if(src){img.src=url(src);img.hidden=false}
   else {img.removeAttribute('src');img.hidden=true}
 };
 function portrait(index,role){
   if(!paint)return;
   if(role==null)art.faces[index]??=paint(index,'portrait');
   else{
     art.jobs[index]??=[];
     art.jobs[index][role]??=paint(index,P.roles[role].role);
   }
 }
 const url=s=>'data:image/webp;base64,'+s;
 const image=s=>{const i=new Image();i.src=url(s);i.alt='';return i};
 const visible=()=>!$('work').hidden;
 const title=v=>'Resident '+String(v.index+1).padStart(2,'0');
 const bio=v=>[v.band,v.gender].join(' · ');
 const roleNo=id=>P.roles.findIndex(r=>r.role===id);
 const buttons=[],invite=$('invite'),gallery=$('gallery'),people=$('people'),work=$('work');
 let actor=null,current=null,slot=null,sceneAPI=null,storage=null;
 try{storage=sessionStorage}catch{}
 const person=()=>cast[slot];
 function close(){
   if(!visible())return;
   work.hidden=true;document.body.classList.remove('working');
   sceneAPI?.dirty();people.focus({preventScroll:true});
 }
 function focus(){
   sceneAPI?.home();
   work.hidden=false;document.body.classList.add('working');
   sceneAPI?.dirty();
   $('back').focus({preventScroll:!!sceneAPI});
   if(!sceneAPI)work.scrollIntoView({block:'nearest'});
 }
 function apply(choice){
   current=choice;
   try{
     if(!choice.role)storage?.removeItem(slotKey);
     else storage?.setItem(slotKey,String(slot));
   }catch{}
   const v=person(),job=jobs[choice.role];
   sceneAPI?.dress(choice,job?slot:null);
   if(!job){slot=null;delete work.dataset.slot;delete work.dataset.job;close();return}
   portrait(slot);picture($('badge').querySelector('img'),slot);
   $('identity').textContent=title(v);$('bio').textContent=bio(v);
   $('task').textContent=job.headline;
   $('question').textContent=job.question;
   $('action').textContent=job.action;
   $('draft').textContent=job.prompt;
   buttons.forEach((b,i)=>{
     portrait(slot,i);picture(b.querySelector('img'),slot,i);
     b.setAttribute('aria-pressed',String(choice.role===b.dataset.role));
   });
   work.dataset.slot=String(slot);work.dataset.job=choice.role;
   if(!sceneAPI)picture($('badge').querySelector('img'),slot,roleNo(choice.role));
 }
 function select(index){
   if(!Number.isInteger(index)||!cast[index])throw Error('Unknown resident');
   slot=index;
   if(current.role)apply(current);
   else controller.choose(P.roles[index%5].role);
   focus();
 }
 for(const {role} of P.roles){
   const b=document.createElement('button');
   b.dataset.role=role;const pic=new Image();pic.alt='';
   b.append(pic,jobs[role].name);
   b.onclick=()=>controller.choose(role);
   buttons.push(b);$('choices').append(b);
 }
 function showFaces(){
   const strip=people.querySelector('.portraits');strip.replaceChildren();
   for(const index of new Set([28,3,9].map(i=>i%cast.length))){
     portrait(index);
     if(art.faces[index])strip.append(image(art.faces[index]));
   }
   strip.hidden=!strip.childElementCount;
 }
 if(cache)showFaces();
 for(const band of C.bands)$('age').add(new Option(band,band));
 const pending=new Map();
 const observer=globalThis.IntersectionObserver&&new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
     if(!isIntersecting||!pending.has(target)||!gallery.open||!paint)continue;
     const i=pending.get(target);portrait(i);picture(target,i);
     observer.unobserve(target);pending.delete(target);
   }
 },{root:gallery,rootMargin:'100px'});
 function observe(img,i){
   if(!observer){portrait(i);picture(img,i);return}
   img.hidden=false;pending.set(img,i);observer.observe(img);
 }
 function list(){
   observer?.disconnect();pending.clear();
   const age=$('age').value,gender=$('gender').value;
   const matches=cast.filter(v=>(!age||v.band===age)&&(!gender||v.gender===gender));
   $('found').textContent=matches.length?matches.length+' of '+cast.length+(C.total>cast.length?' on the map':' residents'):'No match in town';
   $('roster').replaceChildren(...matches.map(v=>{
     const b=document.createElement('button'),label=document.createElement('span');
     b.dataset.index=v.index;
     label.textContent=v.band+' · '+v.gender;
     const img=new Image();img.alt='';picture(img,v.index);
     b.append(img,title(v),label);
     if(paint&&!art.faces[v.index])observe(img,v.index);
     b.setAttribute('aria-label',title(v)+', '+bio(v));
     b.setAttribute('aria-current',String(v.index===slot));
     b.onclick=()=>{gallery.close();select(v.index)};
     return b;
   }));
 }
 function clear(){$('age').value='';$('gender').value='';list()}
 $('gender').onchange=$('age').onchange=list;$('clearFilters').onclick=clear;
 people.onclick=$('change').onclick=()=>{clear();gallery.showModal();gallery.scrollTop=0};
 $('back').onclick=close;
 $('reset').onclick=()=>{controller.reset();sceneAPI?.home()};
 $('share').onclick=()=>{$('copied').textContent='';invite.showModal()};
 for(const d of [invite,gallery])d.querySelector('.dismiss').onclick=()=>d.close();
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText($('draft').textContent);$('copied').textContent='Copied'}
   catch{
     const range=document.createRange();range.selectNodeContents($('draft'));
     const s=getSelection();s.removeAllRanges();s.addRange(range);$('copied').textContent='Text selected. Use Copy.';
   }
 };
 const controller=P.create({storage,onChange:choice=>{
   if(choice.role&&slot===null){
     let saved=null;
     try{saved=storage?.getItem(slotKey)}catch{}
     slot=typeof saved==='string'&&/^[0-9]{1,2}$/.test(saved)&&Number(saved)<cast.length?
       Number(saved):[28,3,9,4,14][roleNo(choice.role)]%cast.length;
   }
   apply(choice);
 }});
 function guide(){
   sceneAPI=null;paint=null;observer?.disconnect();pending.clear();people.classList.remove('quiet');people.hidden=false;
   $('back').setAttribute('aria-label','Back to guide');
   if(current.role)apply(current);
 }
 async function mount(T,scene,town,renderer,canvas,dirty,home){
   const batches=town.walkers;
   const asset=await (await worldData('/world/residents.bin?v=8d2ed3c1058a')).json();
   if(document.body.dataset.mode==='guide')return;
   if(!cache){
     paint=makeResidentPortraits(T,renderer,asset,cast);
     showFaces();if(current.role)apply(current);
   }
   const crowd=makeCastWalkers(T,scene,batches,town.count,asset);
   const pads={
    engineer:[-4.16,-.23,-.44,.30],farmer:[-2.04,4.16,-.25,.34],
    inventor:[3.18,.05,-.26,.32],baker:[2.24,4.21,.22,.33],explorer:[-1.85,-.12,.08,.36]
   };
   const matrix=new T.Matrix4(),p=new T.Vector3(),focusPoint=new T.Vector3();
   // The southern work sites can block the camera when framing a northern
   // street. Restore their normal visibility on every other view and role.
   const nearSites=['zone3','zone4'].map(k=>town.targets.get(k));
   const siteVisibility=nearSites.map(o=>o.visible);
   const api=sceneAPI={dirty,home,
     dress(choice,index){
       actor?.dispose();actor=null;
       crowd.dress(cast,index);
       canvas.dataset.walkers=String(crowd.count);canvas.dataset.slot=index===null?'':String(index);
       canvas.dataset.actor=choice.role||'';
       if(choice.role){
         actor=makeWorldResident(T,choice,asset,cast[index]);
         const [x,z,yaw]=pads[choice.role];
         actor.root.position.set(x,.046,z);actor.root.rotation.y=yaw;
         actor.root.scale.multiplyScalar(.445);scene.add(actor.root);
       }
       dirty();
     },
     tick(t,camera){
       crowd.tick();actor?.sample(t);
       const zoomed=!!actor&&visible();
       nearSites[0].visible=siteVisibility[0]&&!(zoomed&&['engineer','explorer'].includes(current.role));
       nearSites[1].visible=siteVisibility[1]&&!(zoomed&&current.role==='inventor');
       camera.near=.1;
       if(!actor||!visible()){camera.updateProjectionMatrix();return}
       const [x,z,yaw,tilt]=pads[current.role];
       const w=innerWidth,h=innerHeight,panel=work.getBoundingClientRect();
       const bottom=matchMedia('(max-width:850px) and (orientation:portrait)').matches;
       const left=bottom?0:panel.right+14, right=w;
       const top=$('population').getBoundingClientRect().bottom+12,base=bottom?panel.top-6:h-(h<500?70:58);
       const unit=Math.min((right-left)/1.44,(base-top)/1.23);
       const dx=(w/2-(left+right)/2)/unit-.06,dy=((top+base)/2-h/2)/unit;
       focusPoint.set(x+dx*Math.cos(yaw),.517+dy/Math.cos(tilt),z-dx*Math.sin(yaw));
       Object.assign(camera,{left:-w/(2*unit),right:w/(2*unit),top:h/(2*unit),bottom:-h/(2*unit),
         near:38.72-dy*Math.tan(tilt)});
       camera.position.set(focusPoint.x+40*Math.sin(yaw)*Math.cos(tilt),focusPoint.y+40*Math.sin(tilt),focusPoint.z+40*Math.cos(yaw)*Math.cos(tilt));
       camera.lookAt(focusPoint);camera.updateProjectionMatrix();
     },
     hit(x,y,camera){
       let match=null,min=innerWidth<651?14:13;
       for(const v of cast){
         if(v.index===slot&&actor)p.copy(actor.root.position).add(new T.Vector3(-.12,.51,.05));
         else{
           batches[2*(v.index%6)].getMatrixAt(Math.floor(v.index/6),matrix);
           p.set(0,.32,0).applyMatrix4(matrix);
         }
         p.project(camera);
         const delta=Math.hypot((1+p.x)*innerWidth/2-x,(1-p.y)*innerHeight/2-y);
         if(delta<min){min=delta;match=v.index}
       }
       if(match===null)return false;
       select(match);return true;
     }
   };
   api.dress(current,slot);
   people.hidden=false;
 }
 return {mount,guide,close,visible,
   tick:(t,camera)=>sceneAPI?.tick(t,camera),
   hit:(x,y,camera)=>sceneAPI?.hit(x,y,camera),
   modal:()=>gallery.open||invite.open,
   quiet:hidden=>people.classList.toggle('quiet',hidden)};
}

;function workSite(d,parent,kit){
  const {box,ball,cyl,batch,hauler,moves}=kit;
  const [x,z,w,h]=d.lot;
  if(Math.min(w,h)<2.45){
    // Keep machinery inside smaller fences without changing the surveyed area.
    const k=Math.min(w,h)/2.45;
    parent.position.set(x,0,z);parent.scale.setScalar(k);
    return workSite({...d,lot:[0,0,w/k,h/k]},parent,kit)
  }
  const state=['hold','planning','foundation','frame','finish'].indexOf(d.phase==='layout'?'planning':d.phase);
  const clay=0xd89055,sand=0xeabc75,beam=0x436277,light=0xedede2,ink=0x293e50,
        yellow=0xffb82b,orange=0xea5c32,gray=0x8499a3,lumber=0xc8894f;
  const s=Math.min(w/4.18,h/2.84),left=x-w/2,back=z-h/2,front=z+h/2;
  box(clay,x,.066,z,w,.122,h);box(sand,x,.134,z,w-.082,.026,h-.082);
  // Mesh railings, alternating hazard boards and an opening on the road side.
  for(const side of [-1,1]){
    for(let j=0;j<=6;j++){
      const u=left+w*j/6,v=back+h*j/6;
      box(beam,u,.321,z+side*h*.495,.046,.4,.046);
      box(beam,x+side*w*.495,.32,v,.043,.394,.043);
      if(j<6){
        box(gray,x+side*w*.495,.279,v+h/12,.038,.238,h/6);
        if(side===-1||j!==3&&j!==2)box(side===1?light:gray,u+w/12,.288,z+side*h*.495,w/6,.224,.049)
      }
    }
    const u=x+side*w*.333;
    box(orange,u,.32,front+.008,w*.295,.156,.055);
    for(let j=-2;j<=2;j++)box(light,u+j*w*.055,.32,front+.044,.071,.161,.019,0,0,-.41)
  }
  function cone(u,v){
    box(ink,u,.17,v,.151,.05,.151);
    cyl(orange,u,.294,v,.074,.216,.013,8);cyl(light,u,.31,v,.052,.052,.037,8)
  }
  for(let j=0;j<3;j++)cone(x-.47+j*.41,front-.137);
  if(state<1){
    // Fenced reserve. Removable barriers and stored supplies, no building.
    const dir=d.slot%2?1:-1;
    const a=x+dir*w*.285,b=back+.62;
    box(beam,a,.265,b,1.34,.18,.74);
    box(d.slot%2?0x478aa1:0xdd673b,a,.61,b,1.28,.56,.678);
    for(let n=-5;n<=5;n++)box(d.slot%2?0x377790:0xb84d32,a+n*.109,.615,b+.34,.04,.51,.032);
    box(light,a,.914,b,1.365,.076,.737);
    for(let n=-4;n<=4;n++)box(0xc5d0ce,a+n*.14,.96,b,.031,.027,.72);
    for(const k of [-1,1]){
      const u=x+k*.57;
      box(ink,u,.182,z+.23,.186,.074,.41);
      box(yellow,u,.49,z+.23,.069,.65,.075);
      ball(orange,u,.842,z+.23,.092)
    }
    box(light,x,.617,z+.23,1.57,.268,.082);
    for(let i=-3;i<=3;i++)box(orange,x+i*.207,.617,z+.281,.105,.264,.037,0,0,-.45);
    for(let n=0;n<3;n++){
      const u=x-dir*w*.318;
      box(lumber,u,.24+n*.134,back+.66,1,.125,.5);
      for(const k of [-1,1])box(beam,u+k*.329,.24+n*.134,back+.66,.044,.137,.525)
    }
    cone(x+dir*1.39,z+.69);cone(x+dir*1.12,z+.54);
    batch(parent);return
  }

  const u=x-.052*w,v=z-.085*h;
  // Survey pegs and chalk marks do not count as permanent foundations.
  for(const i of [-1,1]){
    box(light,u,.168,v+i*h*.232,w*.56,.027,.045);
    box(light,u+i*w*.28,.168,v,.044,.027,h*.465);
    for(const j of [-1,1]){
      box(lumber,u+i*w*.28,.287,v+j*h*.232,.048,.25,.048);
      box(orange,u+i*w*.28+.058,.405,v+j*h*.232,.145,.084,.028)
    }
  }
  function worker(a,b){
    cyl(ink,a,.247,b,.084,.19);cyl(orange,a,.386,b,.102,.122,.09);
    cyl(light,a,.365,b,.105,.03);ball(0xf2b67a,a,.52,b,.109);
    cyl(yellow,a,.61,b,.135,.041);ball(yellow,a,.632,b,.115,.068,.115)
  }
  worker(left+w*.25,front-.39);
  if(w>3.2)worker(left+w*.35,front-.33);
  for(let j=0;j<4;j++){
    box(lumber,left+w*.16,.214+j*.093,back+h*.203,.77*s,.089,.28*s);
    for(const k of [-1,1])box(beam,left+w*.16+k*.223*s,.217+j*.093,back+h*.203,.041,.093,.299*s)
  }
  if(d.phase==='layout'){
    // The previous storyboard was reopened. Survey crew and plans only.
    const a=x+.16*w,b=z-.12*h;
    box(lumber,a,.375,b,.608,.44,.081);
    box(light,a,.606,b,.774,.055,.526);
    for(let i=-1;i<=1;i++)box(0x7096a2,a+i*.163,.641,b,.023,.02,.34);
    worker(a-.16,b+.48);
    for(let i=0;i<3;i++)box(yellow,x-.7,.4,z,.039,.62,.044,0,i*2.094,.375);
    box(orange,x-.7,.723,z,.25,.144,.131);
    batch(parent);return
  }
  if(state>=2){
    box(gray,u,.237,v,w*.55,.163,h*.45);box(0xd6d5c4,u,.341,v,w*.54,.05,h*.434);
    for(let j=0;j<5;j++)box(beam,u+w*(j-2)*.107,.393,v,.032,.043,h*.398)
  }
  if(state>=3){
    for(let j=0;j<=4;j++){
      const dx=w*.13*(j-2);
      for(const side of [-1,1])box(beam,u+dx,1.02,v+side*.207*h,.067,1.437,.067);
      box(light,u+dx,1.76,v,.087,.072,h*.436)
    }
    for(const side of [-1,1])for(const y of [1.04,1.69])box(beam,u,y,v+side*h*.207,w*.537,.067,.067)
  }
  if(state>=4){
    box(0x76969e,u,1.06,v,w*.506,1.38,h*.395);
    box(0x496476,u,1.84,v,w*.57,.126,h*.47);
    for(let j=-1;j<=1;j++)box(0xa4c5c0,u,1+j*.339,v+h*.223,w*.54,.15,.023)
  }
  const craneX=x+w*.31,craneZ=z-h*.235;
  const height=(d.slot%2?1.83:2.41)+(state>2?.76:0);
  if(d.slot!==3||state>1){
    // A mobile crane parked at the boundary, clear of the centre of the site.
    box(beam,craneX,.308,craneZ,.55,.26,.58);
    for(const i of [-1,1])for(const j of [-1,1])
      box(yellow,craneX+.133*i,height*.5+.154,craneZ+.133*j,.06,height,.06);
    for(let i=.43;i<height;i+=.294){
      for(const j of [-1,1]){
        box(yellow,craneX,i,craneZ+.128*j,.045,.403,.044,0,0,.756);
        box(yellow,craneX+.128*j,i,craneZ,.042,.417,.044,-.756)
      }
    }
    box(yellow,craneX,height+.17,craneZ,.484,.217,.482);
    box(ink,craneX,height+.328,craneZ,.39,.174,.436);
    batch(parent);
    const reach=w*.554;
    for(const y of [0,.19])box(yellow,.292-reach*.5,y,0,reach+.637,.055,.17);
    for(let k=0;k<11;k++)box(yellow,-reach+.048+(reach+.552)*k/10,.096,0,.043,.259,.057,0,0,k%2?.742:-.742);
    box(beam,.477,-.036,0,.397,.321,.314);
    box(yellow,0,.431,0,.09,.47,.09);
    for(const a of [-reach,.55])box(ink,a*.5,.43,0,Math.hypot(a,.48),.022,.021,0,0,-Math.atan(.48/a));
    const hook=state>=3?.438:.78;
    cyl(ink,-reach*.84,-hook*.5,0,.017,hook);
    box(orange,-reach*.84,-hook,0,.13,.156,.142);
    const jib=batch(parent);
    jib.position.set(craneX,height+.443,craneZ);
    moves.push(t=>{jib.rotation.y=.285+.205*Math.sin(.38*t+d.slot)})
  }
  if(state<2){
    const ex=x+(d.slot%2?.02:-.104)*w,ez=z+.06*h;
    box(ink,ex,.287,ez,.846,.234,.536);
    box(yellow,ex,.515,ez,.714,.268,.446);
    box(beam,ex-.149,.79,ez,.329,.346,.389);
    box(yellow,ex-.149,.984,ez,.41,.048,.442);
    for(const k of [-1,1])for(let j=-1;j<=1;j++)ball(gray,ex+j*.235,.295,ez+k*.27,.095,.095,.027);
    box(yellow,ex+.334,.834,ez,.132,.88,.145,0,0,-.45);
    box(yellow,ex+.712,.94,ez,.107,.78,.134,0,0,.59);
    box(beam,ex+.878,.529,ez,.27,.271,.35,0,0,.32);
    if(d.slot===3){
      hauler(x+1.43,z+.668,orange);
      for(let j=0;j<4;j++)ball(clay,x+1.35+j*.142,.245,back+.53,.306,.312,.33)
    }
  }
  if(state<2)batch(parent)
}

// A single expansion corridor on the east shore. The existing four lots
// remain fixed. The site, service road and bridge use distinct footprints.
function eastShore(T,region,d,kit){
  const {box,tree,ball,strip,batch}=kit,[x,,w,h]=d.lot;
  const island=d.east==='island',pier=d.east==='quay';
  const sand=0xffd18c,red=0xed613f,white=0xfff8dd,blue=0x23566c;
  const rx=w*.72+1,rz=h*.72+1,landing=x-w/2-.41;
  if(pier){
    const length=x+w/2+.47-8;
    box(blue,8+length/2,-.128,0,length,.258,h+.99);
    for(let i=0;i<20;i++)box(i%2?0xd8925c:0xdf9f67,8+length*(i+.5)/20,.018,0,length/20,.032,h+.99);
    for(const k of [-1,1])for(let i=0;i<=3;i++){
      const u=8.2+(length-.3)*i/3;
      box(blue,u,-.483,k*(h/2+.42),.136,1.38,.136);
      box(white,u,.24,k*(h/2+.42),.15,.073,.15)
    }
  }else{
    const rim=new T.Group();rim.position.x=x;region.add(rim);
    const tiers=[[0,0,.004],[rx,rz,.004,0xb3da70],[rx+.28,rz+.28,-.19,0x82bf61],
      [rx+.46,rz+.46,-.49,0x639c48],[rx+.51,rz+.51,-.59,0xd79a5d],
      [rx+.8,rz+.8,-.84,0xffcd83],[rx+1,rz+1,-.9,0xfff1bf],[rx+1.5,rz+1.5,-.97,0x8fe5d3]];
    for(let i=1;i<tiers.length;i++)strip(tiers[i-1],tiers[i],0,tiers[i][3],true);
    const pw=w+1.53,ph=h+1.56;
    for(const k of [-1,1]){
      box(sand,0,.029,k*ph/2,pw+.53,.034,.535);
      box(sand,k*pw/2,.032,0,.54,.038,ph);
      for(let i=-2;i<=2;i++)box(white,i*pw/5,.054,k*ph/2,.23,.02,.056);
      for(let i=-1;i<=1;i++)tree(i*.69,k*(ph/2+.575),.58+.082*i,i!==0);
      tree(pw/2+.614,k*.46,.71,k>0)
    }
    for(let i=0;i<12;i++){
      const u=i*.52;
      if(Math.cos(u)<-.88)continue;
      ball(i%2?0x677d7c:0x9da68e,Math.cos(u)*(rx+.63),-.6,Math.sin(u)*(rz+.67),.33,.38,.39)
    }
    batch(rim)
  }
  const a=8.32,b=landing,len=b-a;
  box(blue,(a+b)/2,-.045,0,len,.176,.94);
  box(sand,(7.95+b)/2,.063,0,b-7.95,.05,.86);
  if(island){
    for(let j=1;j<16;j++)box(white,a+len*j/16,.098,0,.173,.018,.056);
    for(const k of [-1,1]){
      const z=.45*k;
      box(red,(a+b)/2,.167,z,len,.193,.07);
      for(const q of [.25,.75]){
        const px=a+len*q;
        box(blue,px,-.49,z,.364,1.13,.41);
        box(red,px,1.19,z,.185,2.46,.15);
        box(white,px,2.444,z,.199,.081,.166);
        if(k===1)for(const y of [1.6,2.22])box(red,px,y,0,.184,.16,1)
      }
      const cable=t=>t<.25?.29+8*t:t>.75?.29+8*(1-t):.95+21.44*(t-.5)**2;
      for(let j=0;j<32;j++){
        const y0=cable(j/32),y1=cable((j+1)/32);
        box(white,a+len*(j+.5)/32,(y0+y1)/2,z,Math.hypot(len/32,y1-y0)+.016,.046,.048,0,0,Math.atan2(y1-y0,len/32));
        if(j%2)box(red,a+len*j/32,.12+y0/2,z,.034,y0-.22,.034)
      }
    }
  }
  batch(region)
}

;// An orthographic seascape. The wide shelf ensures the map still has a
// backdrop when viewed nearly edge-on or zoomed all the way out.
function buildCoast(T,scene,kit){
  const {tri,box,cyl,ball,shape,gem,tree,batch,moves}=kit;
  const {cos,sin,PI}=Math,tau=PI*2;
  let seed=877;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const water=new T.PlaneGeometry(210,210,186,186);
  water.rotateX(-PI/2);
  const a=water.attributes.position;
  for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)+.61*(random()-.5),-.995,a.getZ(i)+.56*(random()-.5));
  const ocean=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`
      uniform float clock;
      varying vec3 point;
      void main(){
        vec3 p=position;
        p.y+=.043*sin(1.7*p.x+.8*p.z+clock*.74)+.031*cos(p.z*2.9+.3*p.x-clock*.9);
        point=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform float clock;
      void main(){
        vec2 p=point.xz;
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        float d=length(p*vec2(.094,.118))+.028*sin(2.15*p.x+1.5*p.y)+.018*cos(3.2*p.y);
        float stripe=.5+.5*sin(p.x*.83+p.y*1.27+1.26*sin(.69*p.y)+clock*.35);
        vec3 deep=mix(vec3(.037,.4,.585),vec3(.049,.517,.64),stripe);
        vec3 surf=mix(vec3(.255,.836,.759),deep,smoothstep(.94,1.59,d));
        surf+=.51*dot(n,vec3(.5,0.,.78))+.018*sin(p.x*4.+clock);
        float l=d+.012*sin(p.x*4.+clock);
        float white=(1.-smoothstep(.0,.008,abs(l-1.058)))*smoothstep(.22,.72,stripe);
        gl_FragColor=vec4(mix(surf,vec3(.82,1.,.966),white*.74),1.);
        #include <colorspace_fragment>
      }`
  });
  const sheet=new T.Mesh(water,ocean);sheet.renderOrder=2;scene.add(sheet);
  moves.push(t=>{ocean.uniforms.clock.value=t});
  // A ring of irregular shelves, fractured headlands and sea stacks.
  function bench(x,z,rx,rz,y0,y1,k,side,top,tilt=0){
    const vs=[];
    for(let i=0;i<10;i++){
      const t=tau*i/10,r=1+.09*cos(3*t)+.07*sin(4*t);
      const dx=rx*r*cos(t),dz=rz*r*sin(t);
      vs.push([[x+dx,y0,z+dz],[x+k*dx+tilt,y1,z+k*dz]])
    }
    for(let i=0;i<vs.length;i++){
      const [p,q]=vs[i],[v,w]=vs[(i+1)%vs.length];
      tri(p,q,w,side);tri(p,w,v,side);tri(q,[x+tilt,y1,z],w,top)
    }
  }
  function seaStack(x,z,s,high){
    const h=s*high;
    bench(x,z,s*1.22,s,-1.22,-.89,.91,0x2999a1,0x6ddcc8);
    bench(x,z,s*1.09,s*.9,-.89,-.863,.91,0xa1ebde,0xe8fff4);
    bench(x,z,s*.89,s*.75,-.856,-.79+h*.38,.88,0x3e6373,0x63898c);
    bench(x,z,s*.76,s*.64,-.80+h*.38,-.79+h,.62,0x638595,0x99b3ae,-s*.1);
    for(let j=0;j<5;j++){
      const a=random()*tau,r=(.09+random()*.27)*s;
      shape(gem,j%2?0x557e90:0x86a7a6,x+cos(a)*s*.86,-.82,z+sin(a)*s*.73,r,r*(.5+random()),r*.8,.21,j,.3)
    }
  }
  function skerry(x,z,s,h){
    seaStack(x,z,s,h);
    seaStack(x+1.19*s,z+.25*s,.53*s,h*.9);
    seaStack(x-.55*s,z+.89*s,.39*s,h*.79);
    seaStack(x-1.12*s,z+.25*s,.27*s,h*.74);
    for(let i=0;i<7;i++){
      const phase=tau*i/7;
      const u=x+cos(phase)*s*1.2,v=z+sin(phase)*s;
      box(0xd0fff2,u,-.863,v,.36*s,.018,.044,0,-phase+1.55)
    }
  }
  skerry(-10.11,5.01,.99,1.11);
  skerry(9.58,5.68,.86,1.37);
  skerry(6.21,8.36,.55,.87);
  skerry(-6.05,8.03,.4,.76);
  skerry(-7.33,-7.31,.77,.82);
  skerry(3.12,-9.48,.64,.63);
  skerry(-1.67,-10.43,.43,.61);
  function island(x,z,s,count){
    bench(x,z,s*1.48,s*1.02,-1.2,-.89,.97,0x44abbd,0x8ce6d3);
    bench(x,z,s*1.34,s*.94,-.88,-.842,.97,0x82dac8,0xfff9d4);
    bench(x,z,s*1.27,s*.88,-.84,-.69,.9,0xe5b773,0xffdb8f);
    bench(x,z,s*1.08,s*.74,-.7,-.1,.82,0x66828b,0x8ab472);
    bench(x,z,s*.92,s*.64,-.13,.014,.94,0x71b964,0xb0d872);
    for(let j=0;j<count;j++){
      const ang=2.38*j;
      tree(x+.65*s*sin(ang),z+.37*s*cos(ang),.52+random()*.47,true)
    }
    for(let i=0;i<9;i++){
      const ang=i*tau/9;
      shape(gem,i%2?0x96a296:0x627f85,x+cos(ang)*s*1.07,-.59,z+sin(ang)*s*.76,.14*s,(.12+random()*.17)*s,.16*s,.14,ang,.31)
    }
  }
  island(-10.96,-6.57,1.5,4);island(10.34,-5.47,1.34,0);
  island(-5.6,-15,2.16,7);island(8.1,-12.36,1.91,6);
  island(6.45,15.82,2.12,7);island(-8.4,13.82,1.53,5);
  island(-15.8,1.45,1.86,5);if(!kit.east)island(16.9,2,2.16,7);
  skerry(1.89,13,.81,1.06);skerry(-2.22,17.28,1.04,1.24);
  skerry(3.58,-18.39,1,1.6);skerry(-9.4,-11.5,.93,1.16);
  // A painted lighthouse, balcony and lantern.
  const lx=10.32,lz=-5.38;
  cyl(0x304961,lx,.09,lz,.47,.18,.42,12);
  for(let i=0;i<4;i++)cyl(i%2?0xee6444:0xfff4d0,lx,.39+i*.41,lz,.38-i*.035,.41,.345-i*.035,12);
  cyl(0x254762,lx,1.89,lz,.42,.13,.42,12);cyl(0xffd56a,lx,2.15,lz,.234,.44,.234);
  for(let i=0;i<8;i++)cyl(0x254762,lx+.27*cos(i*PI/4),2.15,lz+.27*sin(i*PI/4),.028,.48);
  cyl(0xd44735,lx,2.53,lz,.385,.31,.08,12);ball(0xffcc46,lx,2.73,lz,.073);
  box(0x345876,lx,.37,lz+.37,.174,.37,.044);
  box(0x244559,lx,1.19,lz+.323,.109,.155,.033);
  for(let i=0;i<1150;i++){
    const x=random()*48-24,z=random()*61-30;
    if(x*x/106+z*z/70<1)continue;
    const r=.08+random()*.54;
    shape(gem,i%5===0?0xe7fff3:0x82e3e1,x,-.902,z,r,.009,.023+random()*.034,0,random()*.28,.006);
    if(i%4===0)shape(gem,0xc6f4e5,x+.15,-.901,z+.11,r*.41,.01,.03)
  }
  const coast=batch();coast.castShadow=false;
  // Tiny glitter patches and wheeling gulls. All use the town's one motion clock.
  for(let j=0;j<3;j++){
    for(let i=0;i<94;i++){
      const x=random()*32-16,z=random()*43-21;
      if(x*x/108+z*z/71<1)continue;
      shape(gem,0xfffee3,x,0,z,.12,.01,.036);
      shape(gem,0xfffee3,x,0,z,.025,.009,.097)
    }
    const sparkle=batch();sparkle.castShadow=false;
    moves.push(t=>{sparkle.position.set(.13*sin(t*.66+j),-.992+.138*sin(1.82*t+j*2.09),0)})
  }
  for(let i=0;i<7;i++){
    const gull=new T.Group();scene.add(gull);
    shape(gem,0xfffbee,0,0,0,.21,.065,.074);shape(gem,0xf8a244,.18,0,0,.094,.033,.031);batch(gull);
    const wings=[];
    for(const s of [-1,1]){
      tri([-.08,0,0],[.08,0,0],[.034,.14,.27*s],0xfffbee);
      tri([-.08,0,0],[.034,.14,.27*s],[-.087,.12,.28*s],0xfffbee);
      tri([-.087,.12,.28*s],[.034,.14,.27*s],[-.17,.04,.48*s],0x556e81);
      wings.push(batch(gull))
    }
    const a=i%2?-1:1;
    moves.push(t=>{
      const k=.194*t+i*.62;
      gull.position.set(a*(9.79+1.6*cos(k)),1+.77*Math.sin(k*1.5)+.18*i,2.77*sin(k)+.88*(i%3));
      gull.rotation.y=Math.atan2(-2.77*cos(k),-1.6*a*sin(k));
      wings[0].rotation.x=.39*sin(t*4+i);wings[1].rotation.x=-wings[0].rotation.x
    })
  }
  function boat(x,z,angle,s){
    const hull=new T.Group();scene.add(hull);
    box(0xc7482e,0,.16,0,1.19,.25,.52);
    box(0xfff4d5,0,.305,0,1.3,.108,.56);
    for(const side of [-1,1]){
      tri([.65,.36,.28*side],[.65,.36,-.28*side],[1,.36,0],0xfff4d5);
      tri([.64,.36,.28*side],[1,.36,0],[.55,.05,.22*side],0xc7482e);
      box(0x6b5543,-.25,.373,side*.15,.34,.06,.04)
    }
    cyl(0x684a3a,0,1,0,.028,1.36);
    tri([.046,.5,0],[.046,1.57,0],[.73,.5,0],0xfffbeb);
    tri([-.05,.5,0],[-.05,1.48,0],[-.6,.5,0],0xffc54e);
    tri([0,1.7,0],[0,1.53,0],[-.33,1.625,0],0xe5473b);
    for(const a of [-1,1])for(let k=0;k<3;k++)shape(gem,0xd9ffef,-.38-k*.37,.087,a*(.36+k*.091),.29,.02,.039,0,a*.23);
    batch(hull);hull.scale.setScalar(s);
    moves.push(t=>{hull.position.set(x+.43*sin(t*.36),-.96+.039*sin(1.75*t),z+.29*cos(t*.43));hull.rotation.set(.052*cos(t),angle,.067*sin(1.65*t))})
  }
  boat(1.89,8.56,-.42,.86);boat(-10.92,-2.57,.6,1.02);if(!kit.east)boat(10.94,-1.18,-.63,.94);
  boat(-3.69,11.94,-.68,1.1);boat(2.53,-14.91,.89,1.26)
}

;function makeTown(T,scene,places,population) {
  const PI=Math.PI,TAU=2*PI,{sin,cos}=Math, V=T.Vector3;
  let seed=53;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const pick=a=>a[Math.floor(rand()*a.length)];
  const lawn=0xa8d975,leaf=0x62b569,pine=0x299476,dark=0x236e65,cedar=0x965333,
    white=0xfff6d9,wood=0xc78249,cream=0xffe9ac,path=0xf4cf8b,blue=0x369cad,slate=0x315870,
    coral=0xe65b43,lemon=0xffbf31,apricot=0xf99249,berry=0xe2314d;
  const moves=[],models=new Map(),v=new V(),matrix=new T.Matrix4(),q=new T.Quaternion(),color=new T.Color();
  const staticMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const cube=new T.BoxGeometry(),orb=new T.DodecahedronGeometry(1,0),gem=new T.IcosahedronGeometry(1,0);
  let xyz=[],rgb=[];
  function tri(a,b,c,col){
    xyz.push(...a,...b,...c);color.setHex(col);
    for(let i=0;i<3;i++)rgb.push(color.r,color.g,color.b)
  }
  function shape(geo,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    color.setHex(col);
    matrix.compose(new V(x,y,z),q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new V(w,h,d));
    const a=geo.attributes.position,idx=geo.index;
    for(let i=0;i<(idx?idx.count:a.count);i++){
      v.fromBufferAttribute(a,idx?idx.getX(i):i).applyMatrix4(matrix);
      xyz.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b)
    }
  }
  function box(...p){shape(cube,...p)}
  function ball(c,x,y,z,w,h=w,d=w){shape(orb,c,x,y,z,w,h,d)}
  const solids=new Map();
  function cyl(c,x,y,z,r,h,r2=r,n=10){
    const k=r2/r+':'+n;
    if(!solids.has(k))solids.set(k,new T.CylinderGeometry(r2/r,1,1,n));
    shape(solids.get(k),c,x,y,z,r,h,r)
  }
  function batch(parent=scene,count=0){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
    const m=count?new T.InstancedMesh(g,staticMat,count):new T.Mesh(g,staticMat);
    m.castShadow=m.receiveShadow=true;
    if(count){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false}
    parent.add(m);xyz=[];rgb=[];return m
  }

  const east=places.find(d=>d.east);
  // Scalloped shoreline and concentric paths.
  function strip(a,b,y,c,coast=false){
    const point=(r,i)=>{
      const t=TAU*i/80, k=coast?1+.031*cos(5*t)+.016*sin(9*t)+.014*cos(13*t)+.067*sin(2*t)**2 : a[0]>6?road(t):1;
      return [r[0]*k*cos(t),r[2]??y,r[1]*k*sin(t)]
    };
    for(let i=0;i<80;i++){
      const p=point(a,i),r=point(a,i+1),s=point(b,i+1),u=point(b,i);
      if(a[0])tri(p,r,u,c);
      tri(r,s,u,c)
    }
  }
  const tiers=[[0,0,0],[9.13,7.06,0,lawn],[9.36,7.25,-.15,0x89c65c],[9.45,7.33,-.45,0x72af52],
    [9.53,7.41,-.52,0xd39854],[9.74,7.62,-.77,0xeeb76a],[10.03,7.92,-.88,0xffdf9a],
    [10.13,8.02,-.91,0xfff4cf],[10.53,8.41,-.94,0x8ee6d4],[11.02,8.81,-.98,0x73d9d1]];
  for(let i=1;i<tiers.length;i++)strip(tiers[i-1],tiers[i],0,tiers[i][3],true);
  function road(t){return Math.pow(Math.abs(cos(t))**3.3+Math.abs(sin(t))**3.3,-1/3.3)}
  const route=(t,off=0)=>{const k=road(t);return [(7.45+off)*cos(t)*k,(5.55+off)*sin(t)*k]};
  strip([6.81,4.91],[8.09,6.19],.012,0xdbb573);
  strip([6.87,4.97],[8.03,6.13],.022,path);
  box(path,0,.024,0,15,.012,.94);
  box(path,0,.024,0,1.02,.012,11.2);
  cyl(cream,0,.036,0,1.55,.02,1.55,24);
  for(let i=0;i<92;i++){
    const t=TAU*i/92,[x,z]=route(t,i%2?.48:-.48);
    box(i%4?cream:0xe9bb76,x,.037,z,.18,.012,.09,0,Math.atan2(-5.55*cos(t),-7.45*sin(t)))
  }
  // Town fountain and paving.
  cyl(0xc99061,0,.14,0,1.03,.19,1.03,16);
  cyl(white,0,.27,0,1.11,.14,1.11,16);
  cyl(0x38bec9,0,.35,0,.93,.04,.93,16);
  cyl(white,0,.64,0,.24,.6,.16);
  cyl(0xffefbc,0,.96,0,.36,.19,.54);
  cyl(0x5fd9d6,0,1.07,0,.47,.04);
  ball(0x67e8ea,0,1.24,0,.12,.26,.12);
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    for(let i=0;i<4;i++)ball(0x8ee9ed,cos(a)*(.49+i*.066),1.06-i*i*.058,sin(a)*(.49+i*.066),.043,.09,.045)
  }
  function tree(x,z,s,conifer){
    cyl(cedar,x,.49*s,z,.14*s,.98*s,.09*s,6);
    if(conifer){
      for(let i=0;i<3;i++)cyl([dark,pine,0x69bd76][i],x,(1.03+i*.42)*s,z,(.62-.1*i)*s,.94*s,.04*s,8)
    }else{
      const c=pick([leaf,0x84c64e,0x54b458,0x9ec943]);
      ball(c,x,1.13*s,z,.69*s,.87*s,.67*s);
      ball(c,x+.39*s,.96*s,z+.18*s,.42*s,.49*s,.42*s);
      if(rand()>.5)for(let j=0;j<5;j++)ball(apricot,x+(.42-j*.19)*s,(1.2+sin(3.8*j)*.31)*s,z+.52*s,.12*s)
    }
  }
  for(let i=0;i<64;i++){
    const t=TAU*i/64,[x,z]=route(t,1.06+rand()*.14);
    if((i>=14&&i<=19)||(east&&(i<2||i===63)))continue;
    if((i>31||i<6||i>26)&&i%5!==0)tree(x,z,.59+rand()*.51,i%3!==0);
    else ball(pick([leaf,pine,0xa1ce41]),x,.23,z,.45,.24+rand()*.3,.43)
  }
  function flowers(x,z,n,shade){
    for(let i=0;i<n;i++){
      const u=x+rand()*.85-.42,w=z+rand()*.65-.32;
      shape(gem,0x519856,u,.12,w,.115,.2,.105,0,0,rand()-.5);
      shape(gem,shade||pick([white,lemon,coral]),u,.27,w,.093,.095,.089)
    }
  }
  for(let i=0;i<18;i++){
    const [x,z]=route(TAU*i/18,1.02);
    if(Math.abs(x)>.9&&(!east||i))flowers(x,z,6,i%3===0?lemon:0)
  }
  // Factory modules use the same metre grid as the road and loading aprons.
  const steel=0x365c71, tile=0xf8f2d9, ice=0x8ae0e4, ink=0x213e59;
  function hall(x,z,w,d,h,wall,roof,ridge=.35,trim=tile,glass=steel){
    const r=Math.atan2(ridge,w*.5),l=Math.hypot(ridge,w*.5);
    box(wall,x,h*.5+.055,z,w,h,d);
    for(const k of [-1,1]){
      const f=z+k*d*.5;
      tri([x-w*.5,h+.055,f],[x+w*.5,h+.055,f],[x,h+ridge+.055,f],wall);
      box(roof,x+k*.25*w,h+.084+ridge*.5,z,l+.075,.085,d+.12,0,0,-k*r);
      box(trim,x+k*w*.5,h+.06,z,.055,.084,d+.15);
      for(let i=0;i<=6;i++){
        const u=z+d*(i/6-.5);
        box(trim,x+k*.25*w,h+.134+ridge*.5,u,l+.07,.018,.018,0,0,-k*r);
        box(trim,x+k*.5*w,h*.51,u,.038,h,.033)
      }
      box(glass,x,h*.73,f,w*.92,h*.23,.05);
      for(let j=-2;j<=2;j++)box(trim,x+w*.18*j,h*.73,f,.027,h*.24,.068)
    }
    box(trim,x,h+ridge+.114,z,.05,.056,d+.18)
  }
  function terminal(x,z,w,h,wall,roof,trim=tile,glass=steel){
    const b=Math.max(1,Math.round(w/.58));
    box(wall,x,h*.5+.054,z,w,h,.82);
    box(roof,x,h+.09,z,w+.1,.095,.94);
    box(trim,x,h*.67,z+.46,w+.12,.07,.27);
    for(let i=0;i<b;i++){
      const u=x+w*((i+.5)/b-.5);
      box(glass,u,.085+h*.28,z+.424,.72*w/b,h*.55,.051);
      box(glass,u,.085+h*.81,z+.42,.84*w/b,h*.15,.052);
      box(trim,u,.08+h*.51,z+.458,.7*w/b,.048,.024);
      box(trim,u,.084,z+.5,.032,.02,.21)
    }
    for(let i=-1;i<=1;i++){
      box(wall,x+w*.285*i,h+.22,z,.33,.17,.46);
      cyl(glass,x+w*.285*i,h+.319,z,.122,.045,.122,10)
    }
  }
  function tank(x,z,r,h,wall,trim=tile,cap=steel){
    cyl(wall,x,.05+h/2,z,r,h,r,14);
    for(let i=0;i<4;i++)cyl(trim,x,.13+i*(h-.16)/3,z,r+.023,.039,r+.023,14);
    cyl(cap,x,h+.175,z,r+.015,.25,r*.49,14);
    cyl(trim,x,h+.29,z,r*.29,.118,r*.29,10)
  }
  function glasshouse(x,z,n,w,d,h,c,trim=tile){
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)*.5)*w;
      hall(u,z,w,d,h,0x4db1b1,c,.28,trim,0x236a7c);
      const f=z+d*.5;
      for(let j=0;j<4;j++){
        const a=u-w*.405+j*w*.27;
        box(0x297d79,a,.35,f+.023,w*.226,.51,.026);
        box(0x66ba4c,a,.205,f+.043,w*.16,.208,.026);
        box(0x48a749,a,.375,f+.043,w*.096,.2,.029)
      }
      const slope=Math.atan2(.28,w*.5);
      for(const k of [-1,1])for(let j=0;j<6;j++){
        const tint=[0x84dedf,0x95e5dd,0x76ceda,0x98e4eb][(i*5+j+(k+1))%4];
        box(tint,u+k*w*.25,h+.263,z+d*((j+.5)/6-.5),Math.hypot(.28,w*.5)-.028,.01,d/6-.035,0,0,-k*slope)
      }
    }
  }
  function hauler(x,z,c){
    box(ink,x,.185,z,.72,.135,.32);
    box(white,x-.1,.367,z,.55,.32,.34);box(c,x+.29,.305,z,.245,.292,.328);
    box(steel,x+.29,.373,z,.258,.083,.343);
    for(const j of [-1,1])for(const k of [-1,1])cylTyre(x+.241*j,z+.16*k)
  }
  const wheel=new T.CylinderGeometry(1,1,1,8);
  function cylTyre(x,z){shape(wheel,ink,x,.138,z,.084,.057,.084,PI/2)}
  function dutch(){
    // Four linked climate bays, roof ridges, water recovery and loading docks.
    box(0xe3d6ab,-2.29,.046,-2.55,3.04,.08,3.44);
    glasshouse(-2.31,-2.85,4,.73,2.73,1.26,0x5ebec9);
    terminal(-2.41,-1.31,2.32,.71,tile,0x316589,0xffca52);
    for(let j=0;j<2;j++)tank(-1.04,-1.01-j*.53,.222,1.05,0x427d95,tile,0x76c4cf);
    hauler(-2.37,-.64,0xe16e36);
    for(let j=0;j<3;j++){
      box(0x814d32,-4.81,.065,-1.32+j*.21,1.91,.09,.193);
      for(let i=0;i<11;i++){
        const u=-5.65+i*.168;
        box(leaf,u,.14,-1.32+j*.21,.048,.17,.047);
        shape(gem,[coral,lemon,white][j],u,.24,-1.32+j*.21,.091,.11,.082)
      }
    }
    tree(-5.84,-2.07,.71,true);tree(-5.49,-2.85,.62,true)
  }
  batch();
  const kit={east,strip,tri,box,ball,cyl,shape,gem,moves,batch,tree,hall,terminal,glasshouse,tank,hauler,steel,tile};
  buildCoast(T,scene,kit);
  const targets=new Map();
  const workers=[];
  function extension(d){
    const site=targets.get(d.key);
    site.traverse(c=>c.geometry?.dispose());
    site.clear();workers.length=0;
    const shore=new T.Group();
    const old=targets.get('shore');
    if(old){scene.remove(old);old.traverse(c=>c.geometry?.dispose())}
    targets.set('shore',shore);scene.add(shore);
    const saved=seed;
    seed=3569;
    eastShore(T,shore,d,kit);
    seed=saved;
    const plot=new T.Group();site.add(plot);
    workSite(d,plot,{...kit,moves:workers})
  }
  for(const d of places){
    const target=new T.Group();scene.add(target);targets.set(d.key,target);
    if(d.east&&d.locked){extension(d);continue}
    if(d.locked){workSite(d,target,kit);continue}
    if(d.slot===1)dutch();
    else throw Error('District closed');
    batch(target);
    // Normalise each artist's layout to its own reference footprint.
    const [cx,cz,w,h]=d.lot;
    const [ax,az,aw,ah]=[[0,0,0,0],[-3.34,-2.36,5.32,3.73],[3.36,-2.29,4.55,3.61],
      [-3.29,2.46,4.69,3.23],[3.32,2.53,4.87,3.25]][d.slot];
    const sx=w/aw,sz=h/ah;
    target.scale.set(sx,Math.sqrt(sx*sz),sz);
    target.position.set(cx-ax*sx,0,cz-az*sz)
  }
  // The harbour wordmark shares one baseline and cap height across all five letters.
  const letters={
    J:[[.09,1],[.8,1],[.8,.32],[.75,.14],[.59,.015],[.29,0],[.08,.095],[0,.31],[.215,.35],[.27,.23],[.45,.2],[.56,.27],[.57,.8],[.09,.8]],
    O:[[0,.29],[0,.71],[.09,.9],[.27,1],[.62,1],[.8,.9],[.89,.71],[.89,.29],[.8,.1],[.62,0],[.27,0],[.09,.1]],
    V:[[0,1],[.24,1],[.46,.31],[.675,1],[.92,1],[.59,0],[.32,0]],
    E:[[0,0],[.76,0],[.76,.202],[.23,.202],[.23,.406],[.67,.406],[.67,.61],[.23,.61],[.23,.799],[.76,.799],[.76,1],[0,1]],
    Y:[[0,1],[.252,1],[.45,.63],[.66,1],[.91,1],[.565,.415],[.565,0],[.332,0],[.332,.415]]
  };
  const sign=new T.Group();sign.position.set(0,.97,6.41);sign.rotation.x=-.42;
  const cap=.53,word='JOVEY',heights=[];
  let pen=-1.285;
  for(const ch of word){
    const glyph=new T.Shape(letters[ch].map(p=>new T.Vector2(...p)));
    if(ch==='O'){
      const hole=new T.Path();
      hole.absellipse(.445,.5,.218,.304,0,TAU,false,0);
      glyph.holes.push(hole)
    }
    const g=new T.ExtrudeGeometry(glyph,{depth:.21,bevelEnabled:false,curveSegments:9});
    g.computeBoundingBox();heights.push(g.boundingBox.max.y-g.boundingBox.min.y);
    const letter=new T.Mesh(g,[new T.MeshLambertMaterial({color:0xfff6ce}),new T.MeshLambertMaterial({color:0xefa444})]);
    letter.name=ch;letter.scale.setScalar(cap);letter.position.set(pen,0,0);
    letter.castShadow=true;sign.add(letter);pen+=cap*(g.boundingBox.max.x+.14)
  }
  if(heights.some(h=>Math.abs(h-1)>.001))throw Error('Wordmark cap mismatch');
  const plaque=new T.Mesh(new T.BoxGeometry(2.87,.72,.145),new T.MeshLambertMaterial({color:0x17506b}));
  plaque.position.set(0,.27,-.083);sign.add(plaque);scene.add(sign);
  for(const x of [-1.06,1.06]){box(cedar,x,.54,6.38,.115,1.14,.132);box(cream,x,.21,6.38,.215,.42,.221)}
  // Timber landing at the end of the south lane.
  for(let i=0;i<9;i++)box(i%2?wood:0xd69b62,0,.1-Math.max(0,i-3)*.119,6.16+i*.31,1.4,.12,.33);
  for(const x of [-.59,.59])for(let i=0;i<4;i++){
    const h=1.9-i*.33;
    cyl(cedar,x,-.52,6.48+i*.79,.092,h);
    cyl(cream,x,-.55+h/2,6.48+i*.79,.095,.058)
  }
  batch();
  const count=Math.min(population,96),walkers=[];
  if(count){
    const outfits=[coral,blue,lemon,pine,0x9759b0,0xf28fa1];
    for(let k=0;k<Math.min(count,outfits.length);k++){
      const n=Math.ceil((count-k)/outfits.length),shirt=outfits[k],skin=[0xf4bd82,0xb26c48,0xfad2a6][k%3];
      cyl(shirt,0,.25,0,.119,.206,.091,7);
      shape(gem,skin,0,.43,0,.148,.157,.141);
      cyl(k%2?cedar:slate,0,.517,0,.153,.107,.108,8);
      cyl(k%3?shirt:lemon,0,.535,0,.18,.041,.17,8);
      for(const sign of [-1,1]){
        box(slate,.046*sign,.42,.118,.025,.035,.022);
        box(skin,.113*sign,.241,0,.056,.11,.072)
      }
      const body=batch(scene,n);
      box(slate,0,-.067,.012,.073,.15,.098);
      const legs=batch(scene,n*2),obj=new T.Object3D(),foot=new T.Object3D();
      walkers.push(body,legs);
      moves.push(t=>{
        for(let j=0;j<n;j++){
          const i=k+j*outfits.length,dir=i%2?1:-1;
          const pair=Math.floor(i/2);
          const phase=pair<21?pair:pair<42?pair-21+.5:pair-42+.25;
          const theta=TAU*phase/21+dir*(t*.077+.061);
          const [x,z]=route(theta,dir*.243),stride=sin(t*7.8+i);
          obj.scale.setScalar(.82);obj.position.set(x,.047+.019*Math.abs(stride),z);
          obj.rotation.y=Math.atan2(-7.45*sin(theta)*dir,5.55*cos(theta)*dir);
          obj.updateMatrix();body.setMatrixAt(j,obj.matrix);
          for(let l=0;l<2;l++){
            foot.position.set(l?.055:-.055,.155,0);foot.rotation.x=(l?.59:-.59)*stride;
            foot.updateMatrix();legs.setMatrixAt(2*j+l,matrix.multiplyMatrices(obj.matrix,foot.matrix))
          }
        }
        body.instanceMatrix.needsUpdate=legs.instanceMatrix.needsUpdate=true
      })
    }
  }
  function add(d,bytes){
    const group=new T.Group();targets.get(d.key).add(group);
    group.position.fromArray(d.model);group.rotation.y=d.angle;
    const scale=targets.get(d.key).scale;
    const correctAspect=()=>{group.scale.x*=scale.y/scale.x;group.scale.z*=scale.y/scale.z};
    {
      const len=new DataView(bytes.buffer).getUint32(12,true);
      const g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
      const array=i=>{
        const a=g.accessors[i],b=g.bufferViews[a.bufferView];
        const Kind=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
        return new T.BufferAttribute(new Kind(bytes.buffer,28+len+b.byteOffset,b.byteLength/Kind.BYTES_PER_ELEMENT),
          {VEC3:3,VEC4:4,SCALAR:1}[a.type],!!a.normalized)
      };
      group.scale.setScalar(d.scale);
      for(const node of g.nodes){
        const p=g.meshes[node.mesh].primitives[0],geo=new T.BufferGeometry();
        geo.setAttribute('position',array(p.attributes.POSITION));
        geo.setAttribute('color',array(p.attributes.COLOR_0));geo.setIndex(array(p.indices));
        geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:d.key==='mill',side:T.DoubleSide,roughness:.82}));
        mesh.castShadow=mesh.receiveShadow=true;mesh.position.fromArray(node.translation);group.add(mesh);
        if(node.extras.axis){
          const axis=new V(...node.extras.axis).normalize();
          moves.push(t=>mesh.quaternion.setFromAxisAngle(axis,1.02+.54*t))
        }

      }
    }
    correctAspect();models.set(d.key,group)
  }
  return {add,models,targets,count,walkers,word,heights,extension,tick(t){for(const fn of moves)fn(t);for(const fn of workers)fn(t)}}
}

// The public Dutch release is the only district with a replay.
// No film data or interaction is attached to construction sites.
function connectFarm(guide,report,peopleButton,plots){
  const farm=plots.find(d=>d.key==='mill'&&d.slot===1&&!d.locked);
  const info=document.getElementById('info-mill');
  if(!farm||!info)return;
  const movie='/world/dutch-farming.mp4?v=7bd6e7cf4719';
  const stops=[
    {name:'Windmill',heading:'How do the fields stay dry?',
     answer:'The windmill lifts water out of low fields and into a higher channel.',
     x:-4.32,z:-2.06,camera:[.29,.54,1.41,5.35]},
    {name:'Glass roofs',heading:'Where does the rain go?',
     answer:'The sloped greenhouse roofs catch rain. Gutters collect it so growers can use it again.',
     x:-2.32,z:-2.65,camera:[.78,.87,.78,4.82]},
    {name:'Water tanks',heading:'Can water return from the air?',
     answer:'Water condenses as greenhouse air cools. Growers can collect the droplets and reuse the water.',
     x:-1.43,z:-1.6,camera:[.89,.50,.52,3.48]}
  ];
  const action=document.createElement('div');
  action.id='town-actions';
  peopleButton.before(action);action.append(peopleButton);
  const playIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4 20 12 7 20Z" fill="currentColor"/></svg>';
  action.insertAdjacentHTML('beforeend','<button class="plate" id="replay" aria-label="Replay the Dutch Farming build, 11 seconds" aria-haspopup="dialog">'+playIcon+'<span>Replay<span class="long-action"> the build</span></span></button>');
  const detail=document.createElement('div');
  detail.id='water-tour';
  detail.innerHTML='<div class="water-stops" role="group" aria-label="Explore the farm in 3D"></div>'+
    '<div class="water-note" aria-live="polite"><strong></strong><p></p></div>';
  const play=document.createElement('button');
  play.id='mill-replay';play.setAttribute('aria-haspopup','dialog');
  play.innerHTML=playIcon+' Replay the build · 11 s';
  info.querySelector('p').after(detail,play);
  const lock='<span class="vote-status"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Town voting is locked until the next film is released.</span>';
  report.insertAdjacentHTML('beforeend',lock);
  const gallery=document.getElementById('gallery');
  gallery.querySelector('p').textContent='Pick an existing character and try a job, or close this window to explore as a guest. Your choice stays in this tab. No account or subscription is needed.';
  gallery.querySelector('p').insertAdjacentHTML('afterend',lock);
  const player=document.createElement('dialog');
  player.id='farm-story';player.className='plate';player.setAttribute('aria-labelledby','story-name');
  player.innerHTML='<button class="dismiss" aria-label="Close replay">×</button>'+
    '<small>Dutch Farming · 11 seconds</small><h2 id="story-name">A farm takes shape</h2>'+
    '<video controls muted playsinline preload="none" aria-label="Silent time-lapse of the Dutch farm" aria-describedby="story-caption"></video>'+
    '<p id="story-caption">The tower and four glasshouses rise. The sails unfold and start to turn as a truck arrives.</p>'+
    '<p class="movie-error" role="status" hidden>The replay is unavailable. Explore the working farm in the town instead.</p>'+
    '<div class="arrival-actions"><button id="play-build" hidden>Play build</button><button id="skip-build" hidden>Skip to town</button></div>'+
    '<div class="story-actions"><button id="explore-water">Explore the farm in 3D</button><button id="meet-cast">Choose a resident</button></div>';
  document.body.append(player);
  const film=player.querySelector('video'),error=player.querySelector('.movie-error');
  const visit=player.querySelector('#explore-water'),meet=player.querySelector('#meet-cast');
  const shortcut=document.getElementById('replay');
  let focus=null,home=null,active=-1;
  const buttons=stops.map((point,i)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=point.name;button.dataset.stop=String(i);
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>choose(i===active?-1:i);
    detail.firstChild.append(button);return button
  });
  function choose(i,move=true){
    active=i;
    const point=stops[i];
    for(const [j,b] of buttons.entries())b.setAttribute('aria-pressed',String(j===i));
    detail.lastChild.hidden=!point;info.querySelector('p').hidden=!!point;
    detail.querySelector('strong').textContent=point?.heading||'';
    detail.querySelector('p').textContent=point?.answer||'';
    if(move&&focus)focus(point||farm);
  }
  choose(-1,false);
  // A milestone is specific to a released landmark. Population and code revisions never advance it.
  const seenKey='jovey.world.seen.dutch-farming.v1';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const actions=player.querySelector('.story-actions'),dismiss=player.querySelector('.dismiss');
  const skip=player.querySelector('#skip-build'),begin=player.querySelector('#play-build');
  const headline=player.querySelector('#story-name'),caption=player.querySelector('#story-caption');
  let intro=false,ran=false,interacted=false,resume=false,timer=0,unlock=null;
  const input=new AbortController();
  for(const event of ['pointerdown','keydown','wheel']){
    addEventListener(event,()=>{interacted=true;input.abort()},{capture:true,passive:true,signal:input.signal});
  }
  function seen(){
    let readable=false;
    for(const name of ['localStorage','sessionStorage']){
      try{
        const value=window[name].getItem(seenKey);readable=true;
        if(value==='1')return true;
      }catch{}
    }
    return !readable;
  }
  function remember(){
    for(const name of ['localStorage','sessionStorage']){
      try{window[name].setItem(seenKey,'1');break}catch{}
    }
    release();
  }
  function release(){
    clearTimeout(timer);unlock?.();unlock=null;
  }
  function leave(skipped=false){
    if(!intro)return;
    if(skipped)remember();
    film.pause();resume=false;intro=false;release();
    player.close();
    if(!film.readyState&&film.hasAttribute('src')){film.removeAttribute('src');film.load()}
    shortcut.focus({preventScroll:true});
  }
  function failed(){
    if(intro){leave();return}
    film.hidden=true;error.hidden=false;film.removeAttribute('src');
  }
  function runFilm(){
    if(intro)timer=setTimeout(()=>{if(intro&&!film.currentTime)leave()},9000);
    film.play().catch(err=>{
      if(!intro||!player.open||document.hidden)return;
      if(err.name==='NotAllowedError'){
        clearTimeout(timer);begin.hidden=false;
      }else if(err.name!=='AbortError')leave();
    });
  }
  function start(first=false){
    if(player.open)return;
    intro=first;resume=false;
    player.classList.toggle('first-build',first);
    dismiss.hidden=actions.hidden=first;
    skip.hidden=!first;begin.hidden=true;
    headline.textContent=first?'Dutch Farming':'A farm takes shape';
    player.querySelector('small').textContent=first?'New in JOVEY World · 11 seconds':'Dutch Farming · 11 seconds';
    caption.textContent=first?'Watch the windmill and glasshouses rise. The town opens when the build finishes.':
      'The tower and four glasshouses rise. The sails unfold and start to turn as a truck arrives.';
    error.hidden=true;film.hidden=false;film.muted=true;
    visit.textContent=focus?'Explore the farm in 3D':'Explore the farm guide';
    meet.hidden=peopleButton.hidden;
    player.showModal();player.scrollTop=0;
    if(first)skip.focus({preventScroll:true});
    if(!film.hasAttribute('src')||film.error)film.src=movie;
    else film.currentTime=0;
    runFilm();
  }
  function eligible(){
    return !interacted&&!document.hidden&&!reduced.matches&&!navigator.connection?.saveData&&
      !document.querySelector('dialog[open]')&&!seen();
  }
  function arrive(){
    if(ran)return;
    if(document.hidden){
      document.addEventListener('visibilitychange',arrive,{once:true});return;
    }
    ran=true;
    if(!eligible()){input.abort();return}
    function offer(){
      input.abort();
      if(!eligible())return;
      // Hold across simultaneous loads only until playback, skip or failure.
      return new Promise(resolve=>{
        unlock=resolve;
        try{start(true)}catch{leave();release()}
      });
    }
    if(navigator.locks){
      navigator.locks.request(seenKey,{ifAvailable:true},lock=>{
        if(lock)return offer();
        input.abort();
      }).catch(()=>{if(!intro)offer()});
    }else offer();
  }
  film.addEventListener('playing',()=>{
    if(player.open&&!document.hidden){begin.hidden=true;remember()}
  });
  film.addEventListener('ended',()=>leave());
  film.onerror=failed;
  shortcut.onclick=play.onclick=()=>start();
  skip.onclick=()=>leave(true);
  begin.onclick=()=>{begin.hidden=true;runFilm()};
  dismiss.onclick=()=>player.close();
  player.addEventListener('cancel',e=>{if(intro){e.preventDefault();leave(true)}});
  player.addEventListener('close',()=>{if(!player.open){film.pause();intro=false;release()}});
  document.addEventListener('visibilitychange',()=>{
    if(!intro)return;
    if(document.hidden){
      resume=!film.paused;film.pause();clearTimeout(timer);
    }else if(resume){resume=false;runFilm()}
  });
  reduced.addEventListener('change',()=>{if(reduced.matches)leave()});
  addEventListener('pagehide',()=>leave());
  visit.onclick=()=>{
    player.close();
    if(focus)focus(stops[0],true);
    choose(0);
    buttons[0].focus({preventScroll:!!focus});
    if(!focus)info.scrollIntoView({block:'center'});
  };
  meet.onclick=()=>{
    player.close();home?.();
    if(!peopleButton.hidden)peopleButton.click();
  };
  return {
    arrive,modal:()=>player.open,
    mount(go,reset){focus=go;home=reset},
    clear(){choose(-1,false)},
    view:d=>d===farm&&active>=0?stops[active]:d,
    fallback(){focus=home=null;choose(-1,false);visit.textContent='Explore the farm guide'}
  }
}

;(async function(){
  'use strict';
  const $=id=>document.getElementById(id), canvas=$('town'),guide=$('guide'),report=$('report'),pins=$('pins');
  const districts=JSON.parse($('districts').textContent);
  const articles=[...document.querySelectorAll('article')],mobile=()=>innerWidth<=650;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=motion.matches,eco=mobile(),stopped=false,dirty=true,selected=null,origin=null;
  const people=globalThis.prepareResidents?.();
  const farmGuide=connectFarm(guide,report,$('people'),districts);
  function fallback(message){
    farmGuide?.fallback();stopped=true;document.body.classList.remove('live');
    $('map').hidden=$('controls').hidden=$('close').hidden=true;
    $('notice').hidden=guide.hidden=report.hidden=$('guide-title').hidden=false;
    guide.classList.remove('detail');
    $('notice').textContent=message;
    for(const a of articles){a.hidden=false;a.querySelector('.visit')?.remove()}
    $('population').setAttribute('aria-expanded','true');
    $('population').onclick=()=>report.scrollIntoView();
    document.body.dataset.mode='guide';people?.guide();farmGuide?.arrive()
  }
  try{
    const T=window.THREE;
    if(!T||!window.DecompressionStream||!canvas.getContext('webgl2',{alpha:true,antialias:true}))
      return fallback('3D is unavailable here. Explore all four districts below.');
    const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    canvas.addEventListener('webglcontextlost',()=>fallback('The 3D view closed. Reload to try again or use the guide.'));
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,115);
    const sun=new T.DirectionalLight(0xffedd2,2.04);
    sun.position.set(-9,16,8);sun.castShadow=true;
    const east=districts.find(d=>d.east),extent=east?30:14;
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:60});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.019;sun.shadow.bias=-.00035;
    sun.shadow.mapSize.set(mobile()?1024:2048,mobile()?1024:2048);
    scene.add(new T.HemisphereLight(0xfffbf4,0xffebcb,1.82),sun);
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
    r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
    const town=makeTown(T,scene,districts,JoveyCast.total);
    canvas.dataset.walkers=String(town.count);
    await people?.mount(T,scene,town,r,canvas,()=>{dirty=true},()=>reset());
    if(stopped)return;
    const aim=new T.Vector3(),projected=new T.Vector3(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.9);
    const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
    const portrait=()=>innerHeight>innerWidth*1.22;
    const length=()=>east.x+east.lot[2]*.72+12.1;
    const portraitSpan=()=>Math.max(20.8,(length()+1.2)*.81*innerWidth/Math.max(210,innerHeight-268));
    const base=()=>east?{x:length()/2-10.6,y:portrait()?55*portraitSpan()/innerWidth/Math.cos(.866):.24,z:0,yaw:portrait()?1.49:.18,pitch:.866,zoom:1}:({x:0,y:.13,z:0,yaw:.065,pitch:mobile()?.924:.78,zoom:1});
    let view=base(),end={...view},width,height,span,t=.36,prev=0,frame=0;
    function resize(){
      width=innerWidth;height=innerHeight;
      r.setPixelRatio(Math.min(devicePixelRatio,eco?1.45:2,Math.sqrt((eco?1050000:3250000)/(width*height))));
      r.setSize(width,height,false);
      span=east?(portrait()?portraitSpan():
        Math.max(length()+2.3,19*width/height)):Math.max(mobile()?22.5:23.8,17.65*width/height);dirty=true
    }
    function render(){
      const {x,y,z,yaw,pitch,zoom}=view;
      const hw=span/(2*zoom),hh=hw*height/width;
      Object.assign(camera,{left:-hw,right:hw,top:hh,bottom:-hh});
      camera.position.set(x+40*Math.sin(yaw)*Math.cos(pitch),y+40*Math.sin(pitch),z+40*Math.cos(yaw)*Math.cos(pitch));
      camera.lookAt(aim.set(x,y,z));camera.updateProjectionMatrix();
      town.tick(t);
      people?.tick(t,camera);
      r.shadowMap.needsUpdate=true;r.render(scene,camera);
      const boxes=[...document.querySelectorAll('h1,#population,.dock,.zoom,#town-actions')].map(el=>{
        const {left:l,right:r,top:u,bottom:b}=el.getBoundingClientRect();return {l,r,u,b}
      });
      for(const d of districts){
        const button=d.pin;
        if(!button)continue;
        button.hidden=!!selected;
        if(selected)continue;
        const leftRow=d.z<0;
        const off=mobile()&&height>width&&!east;
        projected.set(off?Math.sign(d.x)*5.12:d.x,leftRow?4.5:0,leftRow?-5:(height<=480&&width>height?2.65:6.22)).project(camera);
        if(d.east)projected.set(d.x,2.9,d.z-d.lot[3]/2).project(camera);
        const w=button.offsetWidth,h=button.offsetHeight;
        const px=(projected.x+1)*width*.5,py=(1-projected.y)*height*.5;
        const l=clamp(px-w*.5,6,width-w-6),u=py-h*.5+(off?(leftRow?-1:1)*43:0);
        button.hidden=px<0||px>width||u<10||u+h>height-12||boxes.some(b=>l+w+3>b.l&&l<b.r+3&&u+h+8>b.u&&u<b.b+8);
        if(!button.hidden)boxes.push({l,r:l+w,u,b:u+h});
        button.style.transform='translate('+Math.round(l)+'px,'+Math.round(u)+'px)'
      }
      canvas.dataset.frames=String(++frame);
      canvas.dataset.zoom=view.zoom.toFixed(3);canvas.dataset.yaw=view.yaw.toFixed(3);
      canvas.dataset.center=[view.x.toFixed(3),view.z.toFixed(3)].join(',');
      dirty=false
    }
    function loop(now){
      if(stopped)return;
      if(!document.hidden&&!farmGuide?.modal()&&!people?.modal()&&(dirty||!paused)&&now-prev>=(eco?54:31)){
        const dt=Math.min(.12,(now-prev)/1000);prev=now;
        if(!paused)t+=dt;
        let moving=false;
        for(const k in view){
          const diff=end[k]-view[k];
          if(Math.abs(diff)>.001&&!paused){view[k]+=diff*(1-Math.exp(-dt*9));moving=true}
          else view[k]=end[k]
        }
        render();dirty=moving;
      }
      requestAnimationFrame(loop)
    }
    function toggleReport(on){
      people?.quiet(on||!guide.hidden);
      report.hidden=!on;$('population').setAttribute('aria-expanded',String(on))
    }
    function focusView(d){
      const [yaw,pitch,level,size]=d.camera;
      const bottomSheet=mobile()&&height>480;
      const available=height-(bottomSheet?guide.offsetHeight+159:85);
      const unit=Math.min((bottomSheet?width:width*.62)/size,Math.max(44,available/size));
      const shift=bottomSheet?0:Math.min(guide.offsetWidth*.48/ unit,1.48);
      return {yaw,pitch,x:d.x-shift*Math.cos(yaw),z:d.z+shift*Math.sin(yaw),
        y:level-(bottomSheet?guide.offsetHeight*.5/unit/Math.cos(pitch):0),zoom:unit*span/width}
    }
    function show(d,trigger){
      farmGuide?.clear();people?.close();toggleReport(false);people?.quiet(true);origin=trigger;
      selected=d;guide.hidden=false;guide.classList.toggle('detail',!!d);
      $('guide-title').hidden=!!d;
      $('places').setAttribute('aria-expanded','true');
      for(const a of articles){
        a.hidden=!!d&&a.id!=='info-'+d.key;
        a.querySelector('.visit').hidden=!!d
      }
      guide.scrollTop=0;
      end=d?focusView(d):base();
      document.body.dataset.district=d?.key||'';
      $('close').focus({preventScroll:true});dirty=true
    }
    function reset(returnFocus=false){
      farmGuide?.clear();people?.close();guide.hidden=true;toggleReport(false);selected=null;
      $('places').setAttribute('aria-expanded','false');
      document.body.dataset.district='';
      end=base();dirty=true;
      if(returnFocus)(origin&&!origin.hidden&&origin.offsetParent!==null?origin:$('places')).focus()
    }
    function zoom(factor){if(people?.visible())return;end.zoom=clamp(end.zoom*factor,.7,6);dirty=true}
    function turn(dx,dy){end.yaw-=dx*.007;end.pitch=clamp(end.pitch+dy*.006,.15,1.35);dirty=true}
    function pan(dx,dy){
      const k=span/width/end.zoom,cos=Math.cos(end.yaw),sin=Math.sin(end.yaw);
      dy/=Math.sin(end.pitch);
      end.x=clamp(end.x-k*(dx*cos+dy*sin),-10,east?east.x+6:10);
      end.z=clamp(end.z-k*(-dx*sin+dy*cos),-9,9);dirty=true
    }
    function updatePause(){
      $('pause').title=paused?'Play motion':'Pause motion';
      $('pause').setAttribute('aria-label',$('pause').title);
      $('pause').querySelector('path').setAttribute('d',paused?'M6 5v14l12-7z':'M8 5v14m8-14v14');
      $('pause').querySelector('path').setAttribute('stroke-width',paused?'2':'4');
      dirty=true
    }
    for(const d of districts){
      const pin=d.pin=document.createElement('button');pin.textContent=d.title;
      if(d.locked){
        pin.className='locked';
        pin.setAttribute('aria-label',d.title+' · Under construction');
        pin.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 15a8 8 0 0 1 6-8m4 0a8 8 0 0 1 6 8M10 11V5h4v6M2 15h20v4H2z"/></svg>');
      }
      pin.style.setProperty('--accent',d.tag);
      pin.onclick=()=>show(d,pin);pins.append(pin);
      const visit=document.createElement('button');visit.className='visit';visit.textContent='Visit '+d.title;
      visit.onclick=()=>show(d,$('places'));$('info-'+d.key).append(visit)
    }
    farmGuide?.mount((point,open)=>{
      if(open)show(districts.find(d=>d.key==='mill'),$('replay'));
      guide.scrollTop=0;end=focusView(point);dirty=true;
    },()=>reset());
    $('population').onclick=e=>{e.preventDefault();const open=report.hidden;if(open)reset();toggleReport(open)};
    $('home').onclick=()=>reset();
    $('close').onclick=()=>reset(true);
    $('places').onclick=()=>guide.hidden||selected?show(null,$('places')):reset(true);
    $('plus').onclick=()=>zoom(1.25);$('minus').onclick=()=>zoom(.8);
    $('pause').onclick=()=>{paused=!paused;updatePause()};
    motion.addEventListener('change',()=>{paused=motion.matches;updatePause()});
    $('eco').onclick=()=>{eco=!eco;$('eco').setAttribute('aria-pressed',String(eco));resize()};
    $('eco').setAttribute('aria-pressed',String(eco));updatePause();
    window.addEventListener('keydown',e=>{
      if(farmGuide?.modal()||people?.modal())return;
      if(people?.visible()){if(e.key==='Escape')people.close();return}
      if(stopped)return;
      if(e.key==='Escape'){
        if(!report.hidden){toggleReport(false);$('population').focus()}else reset(true)
      }
      if(e.target!==canvas)return;
      const actions={'+':()=>zoom(1.25),'=':()=>zoom(1.25),'-':()=>zoom(.8),Home:()=>reset(),
        ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,35],ArrowDown:[0,-35]};
      if(!Object.hasOwn(actions,e.key))return;
      e.preventDefault();const op=actions[e.key];
      if(Array.isArray(op))(e.shiftKey?turn:pan)(...op);else op()
    });
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-.002*clamp(e.deltaY,-200,200)))},{passive:false});
    canvas.oncontextmenu=e=>e.preventDefault();
    const fingers=new Map();let tap=null;
    canvas.onpointerdown=e=>{
      if(people?.visible())return;
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,[e.clientX,e.clientY]);tap=fingers.size===1?[e.clientX,e.clientY]:null
    };
    const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    canvas.onpointermove=e=>{
      const last=fingers.get(e.pointerId);if(!last)return;
      const pos=[e.clientX,e.clientY],dx=pos[0]-last[0],dy=pos[1]-last[1];
      if(tap&&dist(tap,pos)>5)tap=null;
      if(fingers.size===2){
        const other=[...fingers.values()].find(a=>a!==last);
        zoom(dist(pos,other)/Math.max(1,dist(last,other)));pan(dx*.5,dy*.5)
      }else if(e.shiftKey||(e.buttons&2))pan(dx,dy);
      else if(!tap)turn(dx,dy);
      fingers.set(e.pointerId,pos)
    };
    canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null};
    canvas.onpointerup=e=>{
      fingers.delete(e.pointerId);if(!tap)return;
      tap=null;
      if(!report.hidden||!guide.hidden){reset();return}
      if(people?.hit(e.clientX,e.clientY,camera))return;
      ray.setFromCamera({x:e.clientX/width*2-1,y:1-e.clientY/height*2},camera);
      const point=ray.ray.intersectPlane(plane,new T.Vector3());
      let nearest=null,dist=2.37;
      for(const d of districts){
        const obj=town.targets.get(d.key);
        if(obj&&ray.intersectObject(obj,true).length){nearest=d;break}
        if(point){
          const distance=Math.hypot(d.x-point.x,d.z-point.z);
          if(distance<dist){dist=distance;nearest=d}
        }
      }
      if(nearest)show(nearest,canvas)
    };
    addEventListener('resize',()=>{resize();if(selected)end=focusView(farmGuide?.view(selected)||selected);else if(east)reset()});
    document.body.classList.add('live');
    $('close').hidden=$('map').hidden=$('controls').hidden=false;
    $('notice').hidden=true;reset();resize();render();
    performance.mark('town-base');
    canvas.dataset.sign=town.word;
    canvas.dataset.caps=town.heights.join(',');
    canvas.dataset.total=String(JoveyCast.total);
    canvas.dataset.locked=String(districts.filter(d=>d.locked).length);
    for(const d of districts){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(stopped)return;
      if(d.locked)continue;
      town.add(d,new Uint8Array(await (await worldData('/world/windmill.bin?v=15a58e756a4b')).arrayBuffer()));
      r.shadowMap.needsUpdate=true;render()
    }
    document.body.dataset.mode='ready';canvas.dataset.models=String(town.models.size);
    performance.mark('town-ready');requestAnimationFrame(loop);farmGuide?.arrive()
  }catch(error){
    console.error('Town initialization failed',error);
    fallback('The map could not load. Explore the districts below.')
  }
})();
