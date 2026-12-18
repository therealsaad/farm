/** @type {import('next').NextConfig} */
const preview=process.env.FUNFARM_RELEASE_MODE==='preview';
if(process.env.VERCEL_ENV==='production'&&!preview)throw Error('Public deployment requires explicit preview release mode');
const backend=process.env.FUNFARM_API_ORIGIN||(process.env.NODE_ENV==='development'?'http://localhost:5000':'');
if(preview){
 const u=new URL(backend);
 if(u.protocol!=='https:'||u.origin!==backend||u.username||u.password)throw Error('Preview requires a valid HTTPS API origin');
}
const nextConfig={
 images:{unoptimized:true},
 async rewrites(){return backend?[{source:'/api/funfarm/:path*',destination:backend.replace(/\/$/,'')+'/api/:path*'}]:[]},
 async redirects(){return preview?['/auth/:path*','/booking/:path*','/checkout/:path*','/dashboard/:path*','/owner/:path*','/ai-assistant','/explore-live','/contact','/farmhouse/:path*','/search'].map(source=>({source,destination:'/',permanent:false})):[]},
 async headers(){return preview?[{source:'/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Content-Type-Options',value:'nosniff'},{key:'X-Frame-Options',value:'DENY'}]}]:[]}
};
export default nextConfig;
