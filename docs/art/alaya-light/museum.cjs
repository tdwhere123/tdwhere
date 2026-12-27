// Expand the public museum GLB with the decoder bundled in the installed three package.
// The Debian build of Blender does not ship the optional gltf draco extension.
const path=require('node:path'),fs=require('node:fs')
const dir=process.argv[2]
const root=path.resolve(path.dirname(require.resolve('three')),'../examples/jsm/libs/draco')
const factory=path.resolve(dir,'draco.cjs')
fs.copyFileSync(path.join(root,'draco_decoder.js'),factory)
async function run(){
 const mod=await require(factory)({})
 const glb=fs.readFileSync(path.join(dir,'cooper.glb'))
 const size=glb.readUInt32LE(12)
 const scene=JSON.parse(glb.subarray(20,20+size))
 const bytes=glb.subarray(28+size)
 const p=scene.meshes[0].primitives[0]
 const compressed=p.extensions.KHR_draco_mesh_compression
 const data=scene.bufferViews[compressed.bufferView]
 const mesh=new mod.Mesh(),decoder=new mod.Decoder(),buf=new mod.DecoderBuffer()
 buf.Init(new Int8Array(bytes.buffer,bytes.byteOffset+(data.byteOffset||0),data.byteLength),data.byteLength)
 const result=decoder.DecodeBufferToMesh(buf,mesh)
 if(!result.ok())throw Error(result.error_msg())
 const chunks=[bytes],align=()=>chunks.reduce((n,a)=>n+a.byteLength,0)
 function expand(id,arr,type,count){
   const pad=(4-align()%4)%4;chunks.push(Buffer.alloc(pad))
   scene.accessors[id].bufferView=scene.bufferViews.push({buffer:0,byteOffset:align(),byteLength:arr.byteLength})-1
   scene.accessors[id].componentType=type;scene.accessors[id].count=count
   chunks.push(Buffer.from(arr.buffer))
 }
 for(const key of Object.keys(p.attributes)){
  const a=decoder.GetAttributeByUniqueId(mesh,compressed.attributes[key])
  const values=new Float32Array(mesh.num_points()*a.num_components())
  const ptr=mod._malloc(values.byteLength)
  decoder.GetAttributeDataArrayForAllPoints(mesh,a,mod.DT_FLOAT32,values.byteLength,ptr)
  values.set(new Float32Array(mod.HEAPF32.buffer,ptr,values.length))
  mod._free(ptr)
  expand(p.attributes[key],values,5126,mesh.num_points())
 }
 const index=new Uint32Array(mesh.num_faces()*3),ptr=mod._malloc(index.byteLength)
 decoder.GetTrianglesUInt32Array(mesh,index.byteLength,ptr)
 index.set(new Uint32Array(mod.HEAPU32.buffer,ptr,index.length))
 mod._free(ptr)
 expand(p.indices,index,5125,index.length)
 delete p.extensions;delete scene.extensionsRequired;delete scene.extensionsUsed
 scene.buffers=[{uri:'seat.bin',byteLength:align()}]
 const folder=path.join(dir,'seat')
 fs.mkdirSync(folder,{recursive:true})
 fs.writeFileSync(path.join(folder,'seat.bin'),Buffer.concat(chunks))
 fs.writeFileSync(path.join(folder,'seat.gltf'),JSON.stringify(scene))
 console.log(mesh.num_points(),mesh.num_faces(),scene.materials[0].extras)
}
run()
