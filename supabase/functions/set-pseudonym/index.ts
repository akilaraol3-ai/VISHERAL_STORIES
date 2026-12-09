import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://akilaraol3-ai.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const badRoots = [
  "хуй","хуе","хуя","хуи","хуйн","пизд","пезд","еба","ебл","ебн","ебу","ебо","ебт",
  "бля","бляд","сука","суч","мудил","мудоз","гандон","залуп","шлюх","пидор","пидар",
  "педик","долбо","чмош","мраз","гнид","уеб","заеб","наеб","нахуй","похуй",
  "fuck","fck","shit","bitch","dick","cunt","asshole","motherfucker","bastard","whore"
];
function normalize(value: string) {
  return value.toLowerCase().normalize("NFKC")
    .replace(/ё/g,"е").replace(/[0@]/g,"о").replace(/[1!|]/g,"и")
    .replace(/3/g,"з").replace(/[4]/g,"ч").replace(/[5$]/g,"с")
    .replace(/6/g,"б").replace(/7/g,"т").replace(/8/g,"в")
    .replace(/[a]/g,"а").replace(/[c]/g,"с").replace(/[e]/g,"е")
    .replace(/[o]/g,"о").replace(/[p]/g,"р").replace(/[x]/g,"х")
    .replace(/[y]/g,"у").replace(/[k]/g,"к").replace(/[m]/g,"м")
    .replace(/[t]/g,"т").replace(/[h]/g,"н")
    .replace(/[^a-zа-я0-9]/gi,"");
}
function containsProfanity(value: string) {
  const clean=normalize(value);
  return badRoots.some(root=>clean.includes(normalize(root)));
}
function json(data: unknown,status=200) {
  return new Response(JSON.stringify(data),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST") return json({error:"Метод не поддерживается"},405);
  try {
    const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if(!token) return json({error:"Необходима авторизация"},401);
    const url=Deno.env.get("SUPABASE_URL")!;
    const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
    const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await authClient.auth.getUser(token);
    if(authError||!user) return json({error:"Сессия недействительна"},401);
    const body=await req.json();
    const nickname=String(body?.nickname??"").trim().normalize("NFC");
    if(nickname.length<3||nickname.length>20) return json({error:"Псевдоним должен содержать от 3 до 20 символов"},400);
    if(!/^[\p{L}\p{N}_ -]+$/u.test(nickname)) return json({error:"Используй только буквы, цифры, пробелы и знак подчёркивания"},400);
    if(containsProfanity(nickname)) return json({error:"Этот псевдоним не подходит. Придумай, пожалуйста, другой."},400);
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {error}=await admin.from("profiles").update({pseudonym:nickname,username:nickname}).eq("id",user.id);
    if(error) throw error;
    return json({success:true,pseudonym:nickname,username:nickname});
  } catch(error) {
    console.error("set-pseudonym error",error);
    return json({error:error instanceof Error?error.message:"Не удалось сохранить псевдоним"},500);
  }
});
