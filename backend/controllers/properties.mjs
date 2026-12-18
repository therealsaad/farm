import {searchProperties,propertyDetail,publicPhoto,availability} from '../services/property-discovery.mjs';
import {wrap} from '../utils/http.mjs';
export function createPropertiesController({db,enablePropertyDiscovery,releaseMode}){
 const handleSearch=wrap(async(req,res)=>res.json({success:true,...await searchProperties(db,req.query,enablePropertyDiscovery,{preview:releaseMode==='preview'})}));
 const handleDetail=wrap(async(req,res)=>res.json({success:true,property:await propertyDetail(db,req.params.slug,enablePropertyDiscovery)}));
 const handleAvailability=wrap(async(req,res)=>res.json({success:true,...await availability(db,req.params.slug,req.query,enablePropertyDiscovery)}));
 const handlePhoto=wrap(async(req,res)=>{
  const bytes=await publicPhoto(db,req.params.mediaId,req.params.variant,enablePropertyDiscovery);res.set('Content-Type','image/webp');res.set('Content-Disposition','inline');res.send(bytes);
 });
 return {search:handleSearch,detail:handleDetail,availability:handleAvailability,photo:handlePhoto};
}
