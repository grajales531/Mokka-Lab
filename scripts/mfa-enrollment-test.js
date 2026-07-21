import "dotenv/config";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { totpCode } from "../src/security/totp.js";

process.env.PORT="0";
process.env.MFA_REQUIRED="true";
const {startServer,stopServer}=await import("../server.js");
const {prisma}=await import("../db/prisma.js");

class Session {
  constructor(base){this.base=base;this.cookie="";}
  async request(path,{method="GET",body,expected=200}={}){const headers={Accept:"application/json"};if(body!==undefined)headers["Content-Type"]="application/json";if(this.cookie)headers.Cookie=this.cookie;const response=await fetch(`${this.base}${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const cookie=response.headers.get("set-cookie");if(cookie)this.cookie=cookie.split(";",1)[0];const data=await response.json();assert.equal(response.status,expected,`${method} ${path}: ${JSON.stringify(data)}`);return data;}
}

let server,userId;
try{
  const marker=`mfa-enroll-${Date.now()}`;
  const user=await prisma.user.create({data:{name:"MFA Enrollment Test",username:marker,passwordHash:await bcrypt.hash("Enrollment123",12),provider:"LOCAL",role:"MANAGER",active:true}});userId=user.id;
  server=await startServer();const address=server.address(),session=new Session(`http://127.0.0.1:${address.port}`);
  const partial=await session.request("/api/admin/login",{method:"POST",expected:202,body:{usuario:marker,contrasena:"Enrollment123"}});assert.equal(partial.configuracionMfaRequerida,true);
  await session.request("/api/admin/sesion",{expected:403});
  const setup=await session.request("/api/admin/mfa/iniciar",{method:"POST"});assert.match(setup.uri,/^otpauth:\/\/totp\//);
  const confirmed=await session.request("/api/admin/mfa/confirmar",{method:"POST",body:{codigo:totpCode(setup.secreto)}});assert.equal(confirmed.codigosRecuperacion.length,8);
  const active=await session.request("/api/admin/sesion");assert.equal(active.rol,"MANAGER");
  let saved=await prisma.user.findUnique({where:{id:userId}});assert.ok(saved.mfaEnabledAt);assert.ok(saved.mfaSecretCipher);assert.equal(saved.mfaRecoveryCodeHashes.length,8);
  const recoverySession=new Session(`http://127.0.0.1:${address.port}`);await recoverySession.request("/api/admin/login",{method:"POST",body:{usuario:marker,contrasena:"Enrollment123",codigoMfa:confirmed.codigosRecuperacion[0]}});saved=await prisma.user.findUnique({where:{id:userId}});assert.equal(saved.mfaRecoveryCodeHashes.length,7);
  const replaySession=new Session(`http://127.0.0.1:${address.port}`);await replaySession.request("/api/admin/login",{method:"POST",expected:401,body:{usuario:marker,contrasena:"Enrollment123",codigoMfa:confirmed.codigosRecuperacion[0]}});console.log("Enrolamiento MFA y recuperación de un solo uso verificados correctamente.");
}finally{
  if(userId){await prisma.auditEvent.deleteMany({where:{actorUserId:userId}});await prisma.user.deleteMany({where:{id:userId}});}
  if(server)await stopServer();
}
