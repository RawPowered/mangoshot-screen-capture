'use strict';
const fs=require('node:fs'),path=require('node:path');
if(process.platform!=='win32')throw Error('Windows portable packaging requires Windows.');
const exe=require('electron'),out=path.join(__dirname,'dist','MangoShot-Desktop-alpha.4'),app=path.join(out,'resources','app');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(path.dirname(exe),out,{recursive:true});fs.renameSync(path.join(out,path.basename(exe)),path.join(out,'MangoShot.exe'));fs.rmSync(path.join(out,'resources','default_app.asar'),{force:true});fs.mkdirSync(app,{recursive:true});
for(const file of ['main.cjs','preload.cjs','policy.cjs','releases.cjs','package.json','runtime-files.json','runtime'])fs.cpSync(path.join(__dirname,file),path.join(app,file),{recursive:true});
console.log('Portable Windows package: '+out);
