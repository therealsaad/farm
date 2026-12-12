import sharp from 'sharp';
import {createHash} from 'node:crypto';
export const MAX_UPLOAD_BYTES=5*1024*1024;
const fail=(status,message)=>Object.assign(new Error(message),{status});
export async function optimizePropertyImage(raw,mime){
 if(!Buffer.isBuffer(raw)||!raw.length)throw fail(400,'Image bytes required');
 if(raw.length>MAX_UPLOAD_BYTES)throw fail(413,'Image exceeds 5 MiB');
 const formats={'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'};
 if(!formats[mime])throw fail(415,'Only JPEG, PNG and WebP are accepted');
 try{
  const image=sharp(raw,{limitInputPixels:24000000,failOn:'warning',animated:false});
  const meta=await image.metadata();
  if(meta.format!==formats[mime]||(meta.pages??1)!==1||!meta.width||!meta.height||meta.width<64||meta.height<64)throw Error('Unsupported image');
  const main=await image.clone().rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer({resolveWithObject:true});
  const thumb=await image.clone().rotate().resize({width:400,height:400,fit:'inside',withoutEnlargement:true}).webp({quality:70}).toBuffer();
  if(main.data.length>1500000||thumb.length>200000)throw Error('Optimized image too large');
  return {image:main.data,thumbnail:thumb,width:main.info.width,height:main.info.height,bytes:main.data.length,sha256:createHash('sha256').update(main.data).digest('hex')};
 }catch{throw fail(400,'Invalid, oversized or unsupported image');}
}
