import {listOwnerProperties,readOwnerProperty,createOwnerProperty,updateOwnerProperty,archiveOwnerProperty} from '../services/owner-properties.mjs';
import {wrap} from '../utils/http.mjs';
export function createOwnerPropertiesController({client,db,enableOwnerProperties,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:enableOwnerProperties});
 const handleList=wrap(async(req,res)=>{
   res.json({success:true,...await listOwnerProperties(db,req.user._id,req.query.cursor)});
  });
 const handleRead=wrap(async(req,res)=>{
   res.json({success:true,property:await readOwnerProperty(db,req.user._id,req.params.propertyId)});
  });
 const handleCreate=wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   const result=await createOwnerProperty(client,db,req.user._id,req.body);res.status(result.duplicate?200:201).json({success:true,...result});
  });
 const handleUpdate=wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   res.json({success:true,property:await updateOwnerProperty(client,db,req.user._id,req.params.propertyId,req.body)});
  });
 const handleArchive=wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   res.json({success:true,...await archiveOwnerProperty(client,db,req.user._id,req.params.propertyId,req.body)});
  });
 return {capabilities:handleCapabilities,list:handleList,read:handleRead,create:handleCreate,update:handleUpdate,archive:handleArchive};
}
