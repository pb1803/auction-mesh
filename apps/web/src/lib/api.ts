export class ApiError extends Error{
 constructor(public status:number,public code:string,message:string){
  super(message);
  this.name="ApiError";
 }
}
export async function api<T>(path:string,sessionToken?:string,body?:unknown,requestKey?:string):Promise<T>{
 const response=await fetch("/api"+path,{
  method:body===undefined?"GET":"POST",
  cache:"no-store",
  headers:{
   "Content-Type":"application/json",
   ...(sessionToken?{"Authorization":"Bearer "+sessionToken}:{}),
   ...(requestKey?{"Idempotency-Key":requestKey}:{})
  },
  ...(body===undefined?{}:{body:JSON.stringify(body)})
 });
 let payload:unknown;
 try{payload=await response.json();}catch{
  throw new ApiError(response.status,"invalid_response","The server sent an invalid response.");
 }
 if(!response.ok){
  const err=(payload??{}) as {code?:unknown;message?:unknown};
  throw new ApiError(response.status,typeof err.code==="string"?err.code:"request_failed",
    typeof err.message==="string"?err.message:"Request failed.");
 }
 return payload as T;
}
