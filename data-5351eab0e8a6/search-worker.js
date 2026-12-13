// Keep the full-text search off the UI thread. Partial results stay in archive order.
let rows=[], total=0, batchSize=0, running=false, paused=false, query='', serial=0;
function scan(from){
 const matches=[];
 if(query){
  for(let i=from;i<rows.length;i++){
   if(rows[i].some(field=>field.includes(query)))matches.push(i);
  }
  postMessage({serial,matches,loaded:rows.length});
 }
}
async function load(){
 if(running)return;
 running=true;
 try{
  while(rows.length<total && (!paused||query)){
   const from=rows.length;
   const reply=await fetch('search/'+Math.floor(from/batchSize)+'.bin',{priority:query?'auto':'low'});
   if(!reply.ok)throw Error('HTTP '+reply.status);
   const stream=reply.body.pipeThrough(new DecompressionStream('gzip'));
   const part=await new Response(stream).json();
   if(part.length!==Math.min(total-from,batchSize))throw Error('Incomplete index');
   for(const fields of part)rows.push(fields.map(s=>s.toLowerCase()));
   scan(from);
   if(!query)await new Promise(resolve=>setTimeout(resolve,300));
  }
 }catch(error){
  if(query)postMessage({serial,error:String(error)});
 }finally{running=false}
}
onmessage=({data})=>{
 if(data.total){total=data.total;batchSize=data.batchSize}
 if('paused' in data)paused=data.paused;
 if('serial' in data){
  serial=data.serial;
  query=data.query;
  scan(0);
 }
 load();
};
