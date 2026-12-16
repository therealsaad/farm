
import {wrap} from '../utils/http.mjs';
export function createExternalDiscoveryController({externalPlaces,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:!!externalPlaces});
 const handleSearch=wrap(async(req,res)=>{
   await rate('external-search:'+String(req.user._id),6);await rate('external-search-global',30);
   res.json({success:true,places:await externalPlaces.search(req.body)});
  });
 const handlePhoto=wrap(async(req,res)=>{
   await rate('external-photo:'+String(req.user._id),30);await rate('external-photo-global',120);
   res.json({success:true,uri:await externalPlaces.photo(req.body)});
  });
 return {capabilities:handleCapabilities,search:handleSearch,photo:handlePhoto};
}
