// Windows CI: protocol-only smoke. No consent, cursor sampling or capture.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const path=require('node:path'),exe=path.resolve(process.argv[2]||'native/live-host/bin/mangoshot-live-host.exe');
if(process.platform!=='win32')throw Error('Windows runner required');
const child=spawn(exe,[],{stdio:['pipe','pipe','pipe'],windowsHide:true});
let data=Buffer.alloc(0),received=false,done=false;
const timer=setTimeout(()=>{child.kill();console.error('Native hello timed out');process.exitCode=1;},15000);
function send(m){const b=Buffer.from(JSON.stringify(m)),h=Buffer.alloc(4);h.writeUInt32LE(b.length);child.stdin.write(Buffer.concat([h,b]));}
child.on('error',e=>{clearTimeout(timer);console.error(e);process.exitCode=1;});
child.stderr.on('data',b=>process.stderr.write(b));
child.stdout.on('data',b=>{try{data=Buffer.concat([data,b]);while(data.length>=4){const n=data.readUInt32LE(0);assert(n>0&&n<=65536);if(data.length<4+n)return;const m=JSON.parse(data.subarray(4,n+4));data=data.subarray(n+4);if(!received){assert.equal(m.type,'hello');assert.equal(m.protocol,1);assert.equal(m.live_surface,true);assert.equal(m.pause_resume,true);assert.equal(m.overlays,false);assert.ok(m.monitors.length>0);received=true;send({type:'start',protocol:1,session:'smoke-invalid-session-01',monitor_id:m.monitors[0].id,master:'composite',live_surface:true});}else{assert.equal(m.type,'error');done=true;child.stdin.end();}}}catch(e){console.error(e);child.kill();process.exitCode=1;}});
child.on('exit',code=>{clearTimeout(timer);if(!received||!done||code!==0){console.error('Native smoke failed',code,{received,done});process.exitCode=1;}else console.log('Native hello and invalid master rejection verified. No recording consent granted.');});
send({type:'hello',protocol:1});
