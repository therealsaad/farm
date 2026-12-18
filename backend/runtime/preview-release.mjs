// Deliberately narrow launch surface: never expose auth, write APIs, or synthetic inventory.
export function previewPathAllowed(method,path){
 return ['GET','HEAD'].includes(method)&&(/^\/api\/health(?:\/(?:live|ready))?$/.test(path)||path==='/api/properties');
}
export function installPreviewGate(app){
 app.use((req,res,next)=>previewPathAllowed(req.method,req.path)?next():res.status(404).json({success:false,message:'Not available in public preview'}));
}
export async function assertPreviewDatabase(db){
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected preview database');
 // A preview must use a separately provisioned Atlas database, not a showcase clone.
 const c=db.collection('properties');
 if(await c.findOne({$or:[{showcaseFixture:true},{publicationMode:'test'}]},{projection:{_id:1},timeoutMS:5000}))throw Error('Synthetic listings present in preview database');
 const indexes=await c.indexes({timeoutMS:5000});
 if(!indexes.some(i=>i.unique===true&&Object.keys(i.key).length===1&&i.key.slug===1))throw Error('Preview catalog schema not initialized');
}
