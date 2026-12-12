export async function request(path,method='GET',body,signal){
 const response=await fetch('/api/funfarm'+path,{method,credentials:'same-origin',signal,cache:'no-store',headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;try{data=await response.json()}catch{throw new Error('FunFarm API unavailable')}
 if(!response.ok||data.success!==true)throw Object.assign(new Error(data.message||'Request failed'),{status:response.status});
 return data;
}
export const authAPI={
 login:(email,password)=>request('/auth/login','POST',{email,password}),
 register:(name,email,password,confirmPassword)=>request('/auth/register','POST',{name,email,password,confirmPassword}),
 verify:()=>request('/auth/verify'),
 logout:()=>request('/auth/logout','POST'),
};
