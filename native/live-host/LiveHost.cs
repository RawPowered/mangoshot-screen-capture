// MangoShot Live Capture v0.9 -- Windows native surface, browser-owned encoder.
// C# 5 / .NET Framework 4.x. No global hooks, input injection, network or recording outside consent.
using System;
using System.Collections.Generic;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace MangoShot.Live {
 static class Win {
  internal const uint Exclude=0x11;
  [StructLayout(LayoutKind.Sequential)] internal struct Pt {public int X,Y;public Pt(int x,int y){X=x;Y=y;}}
  [StructLayout(LayoutKind.Sequential)] internal struct Sz {public int W,H;public Sz(int w,int h){W=w;H=h;}}
  [StructLayout(LayoutKind.Sequential,Pack=1)] internal struct Blend {public byte Op,Flags,Alpha,Format;}
  [StructLayout(LayoutKind.Sequential)] internal struct Header {public uint Size;public int Width,Height;public ushort Planes,Bits;public uint Compression,ImageSize;public int XPels,YPels;public uint Used,Important;}
  [StructLayout(LayoutKind.Sequential)] internal struct Info {public Header Header;public uint Color;}
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] internal static extern IntPtr GetThreadDpiAwarenessContext();
  [DllImport("user32.dll")] internal static extern bool AreDpiAwarenessContextsEqual(IntPtr a,IntPtr b);
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool SetWindowDisplayAffinity(IntPtr hwnd,uint value);
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool GetWindowDisplayAffinity(IntPtr hwnd,out uint value);
  [DllImport("user32.dll")] internal static extern bool GetCursorPos(out Pt p);
  [DllImport("user32.dll")] internal static extern short GetAsyncKeyState(int key);
  [DllImport("user32.dll")] internal static extern int GetSystemMetrics(int index);
  [DllImport("user32.dll",EntryPoint="GetWindowLongW")] internal static extern int GetWindowLong(IntPtr h,int n);
  [DllImport("user32.dll",EntryPoint="SetWindowLongW")] internal static extern int SetWindowLong(IntPtr h,int n,int value);
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool UpdateLayeredWindow(IntPtr hwnd,IntPtr dest,ref Pt pos,ref Sz size,IntPtr dc,ref Pt src,uint color,ref Blend blend,uint flags);
  [DllImport("gdi32.dll")] internal static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")] internal static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] internal static extern IntPtr CreateDIBSection(IntPtr dc,ref Info info,uint usage,out IntPtr bits,IntPtr section,uint offset);
  [DllImport("gdi32.dll")] internal static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
  [DllImport("gdi32.dll")] internal static extern bool DeleteObject(IntPtr obj);
  [DllImport("user32.dll",SetLastError=true)] internal static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mods,uint vk);
  [DllImport("user32.dll")] internal static extern bool UnregisterHotKey(IntPtr hwnd,int id);
  internal static void Dpi() {
   var ctx=new IntPtr(-4);SetProcessDpiAwarenessContext(ctx);
   if(!AreDpiAwarenessContextsEqual(GetThreadDpiAwarenessContext(),ctx))throw new InvalidOperationException("Per-monitor DPI v2 required.");
  }
  internal static void ExcludeWindow(Form f) {
   var h=f.Handle;uint v;if(!SetWindowDisplayAffinity(h,Exclude)||!GetWindowDisplayAffinity(h,out v)||v!=Exclude)throw new InvalidOperationException("Capture-exclusion API unavailable for "+f.Text+".");
  }
  internal static bool IsExcluded(Form f) {uint v;return f!=null&&!f.IsDisposed&&GetWindowDisplayAffinity(f.Handle,out v)&&v==Exclude;}
 }
 static class Json {
  internal static Dictionary<string,object> Obj(params object[] pairs){var d=new Dictionary<string,object>();for(int i=0;i<pairs.Length;i+=2)d.Add((string)pairs[i],pairs[i+1]);return d;}
  internal static string Text(Dictionary<string,object> d,string k){object o;return d.TryGetValue(k,out o)?o as string:null;}
  internal static bool Flag(Dictionary<string,object> d,string k){object o;return d.TryGetValue(k,out o)&&o is bool&&(bool)o;}
  internal static double Num(Dictionary<string,object> d,string k,double min,double max){object o;if(!d.TryGetValue(k,out o)||o==null||o is string||o is bool)throw new InvalidDataException("Invalid "+k);double n=Convert.ToDouble(o,CultureInfo.InvariantCulture);if(Double.IsNaN(n)||Double.IsInfinity(n)||n<min||n>max)throw new InvalidDataException("Invalid "+k);return n;}
  internal static Color ColorOf(string s){if(s==null||!Regex.IsMatch(s,"^#[0-9a-fA-F]{6}$"))throw new InvalidDataException("Invalid color");return ColorTranslator.FromHtml(s);}
 }
 sealed class Pipe:IDisposable {
  readonly BlockingCollection<Dictionary<string,object>> input=new BlockingCollection<Dictionary<string,object>>(256),output=new BlockingCollection<Dictionary<string,object>>(512);
  readonly Stream stdin=Console.OpenStandardInput(),stdout=Console.OpenStandardOutput();readonly Thread reader,writer;volatile bool failed=false;
  internal bool Failed {get{return failed;}}
  internal Pipe(){reader=new Thread(Read){IsBackground=true};writer=new Thread(Write){IsBackground=true};reader.Start();writer.Start();}
  static bool Exact(Stream s,byte[] b){int p=0;while(p<b.Length){int n=s.Read(b,p,b.Length-p);if(n<=0)return false;p+=n;}return true;}
  static JavaScriptSerializer Serializer(){return new JavaScriptSerializer{MaxJsonLength=65536,RecursionLimit=12};}
  void Read(){try{var ser=Serializer();while(true){var head=new byte[4];if(!Exact(stdin,head))break;uint n=BitConverter.ToUInt32(head,0);if(n==0||n>65536)throw new InvalidDataException("Native message size");var data=new byte[(int)n];if(!Exact(stdin,data))break;var d=ser.DeserializeObject(new UTF8Encoding(false,true).GetString(data)) as Dictionary<string,object>;if(d==null||!input.TryAdd(d))throw new InvalidDataException("Native message queue");}}catch{}finally{failed=true;}}
  void Write(){try{var ser=Serializer();foreach(var d in output.GetConsumingEnumerable()){byte[] b=Encoding.UTF8.GetBytes(ser.Serialize(d));if(b.Length>65536)throw new InvalidDataException("Native message size");byte[] head=BitConverter.GetBytes(b.Length);stdout.Write(head,0,4);stdout.Write(b,0,b.Length);stdout.Flush();}}catch{failed=true;}}
  internal bool Next(out Dictionary<string,object> d){return input.TryTake(out d);}
  internal void Send(Dictionary<string,object> d){if(failed||!output.TryAdd(d))throw new IOException("Native channel unavailable");}
  public void Dispose(){output.CompleteAdding();writer.Join(500);}
 }
 sealed class Stroke {
  internal string Id=Guid.NewGuid().ToString("N"),Kind,Hex;internal Color Color;internal float Width;
  internal List<PointF> Points=new List<PointF>();
 }
 sealed class VisualSurface:Form {
  readonly Rectangle area;readonly Bitmap bitmap;readonly int[] pixels;IntPtr dc,dib,bits,old;bool drawing=false;
  internal Action<PointF> Begin,MoveStroke,End;internal Action Lost;
  internal VisualSurface(Rectangle r){area=r;Text="MangoShot annotation surface";Bounds=r;StartPosition=FormStartPosition.Manual;FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;AutoScaleMode=AutoScaleMode.None;
   if(r.Width<200||r.Height<160||(long)r.Width*r.Height>8294400)throw new InvalidOperationException("Live overlay supports displays up to 8.3 megapixels.");
   bitmap=new Bitmap(r.Width,r.Height,PixelFormat.Format32bppPArgb);pixels=new int[r.Width*r.Height];
   try{dc=Win.CreateCompatibleDC(IntPtr.Zero);if(dc==IntPtr.Zero)throw new InvalidOperationException("Overlay DC unavailable");var i=new Win.Info{Header=new Win.Header{Size=40,Width=r.Width,Height=-r.Height,Planes=1,Bits=32}};dib=Win.CreateDIBSection(dc,ref i,0,out bits,IntPtr.Zero,0);if(dib==IntPtr.Zero||bits==IntPtr.Zero)throw new InvalidOperationException("Overlay DIB unavailable");old=Win.SelectObject(dc,dib);if(old==IntPtr.Zero||old==new IntPtr(-1))throw new InvalidOperationException("Overlay bitmap selection failed");Win.ExcludeWindow(this);}
   catch{Dispose();throw;}
   MouseDown+=(s,e)=>{if(drawing&&e.Button==MouseButtons.Left){Capture=true;if(Begin!=null)Begin(Normal(e.Location));}};
   MouseMove+=(s,e)=>{if(drawing&&Capture&&MoveStroke!=null)MoveStroke(Normal(e.Location));};
   MouseUp+=(s,e)=>{if(drawing&&e.Button==MouseButtons.Left&&Capture){if(End!=null)End(Normal(e.Location));Capture=false;}};
   MouseCaptureChanged+=(s,e)=>{if(!Capture&&Lost!=null)Lost();};
  }
  PointF Normal(Point p){return new PointF(Math.Max(0,Math.Min(1,p.X/(float)Math.Max(1,area.Width-1))),Math.Max(0,Math.Min(1,p.Y/(float)Math.Max(1,area.Height-1))));}
  protected override bool ShowWithoutActivation {get{return true;}}
  protected override CreateParams CreateParams{get{var c=base.CreateParams;c.ExStyle|=0x80000|0x80|0x08000000|0x20|0x8;return c;}}
  protected override void WndProc(ref Message m){if(m.Msg==0x21){m.Result=new IntPtr(3);return;}if(m.Msg==0x84&&!drawing){m.Result=new IntPtr(-1);return;}base.WndProc(ref m);}
  internal void SetDrawing(bool value){drawing=value;if(!value)Capture=false;int style=Win.GetWindowLong(Handle,-20);Win.SetWindowLong(Handle,-20,value?style&~0x20:style|0x20);if(!Win.SetWindowPos(Handle,IntPtr.Zero,0,0,0,0,0x37)||((Win.GetWindowLong(Handle,-20)&0x20)==0)!=value)throw new InvalidOperationException("Input surface mode could not be changed.");}
  internal void PaintFrame(PointF? pointer,bool spotlight,bool ring,float radius,float dim,float feather,Color effect,List<Stroke> strokes,bool marker=false){
   int w=area.Width,h=area.Height;using(var g=Graphics.FromImage(bitmap)){g.CompositingMode=CompositingMode.SourceCopy;g.Clear(Color.FromArgb(drawing?1:0,0,0,0));g.CompositingMode=CompositingMode.SourceOver;g.SmoothingMode=SmoothingMode.AntiAlias;
    if(pointer.HasValue){var p=pointer.Value;float x=p.X*w,y=p.Y*h,r=Math.Min(w,h)*radius/100f;int alpha=(int)(Math.Max(0,Math.Min(.85f,dim))*255);
     if(spotlight&&alpha>0){using(var outside=new GraphicsPath(FillMode.Alternate)){outside.AddRectangle(new RectangleF(0,0,w,h));outside.AddEllipse(x-r,y-r,r*2,r*2);using(var b=new SolidBrush(Color.FromArgb(alpha,0,0,0)))g.FillPath(b,outside);}
      if(feather>0.001f)using(var hole=new GraphicsPath()){hole.AddEllipse(x-r,y-r,r*2,r*2);using(var brush=new PathGradientBrush(hole)){brush.CenterPoint=new PointF(x,y);brush.CenterColor=Color.Transparent;brush.SurroundColors=new[]{Color.FromArgb(alpha,0,0,0)};brush.FocusScales=new PointF(1-feather,1-feather);g.FillPath(brush,hole);}}
     }
     if(ring){using(var pen=new Pen(effect,Math.Max(2,Math.Min(w,h)*.0025f)))g.DrawEllipse(pen,x-r*.55f,y-r*.55f,r*1.1f,r*1.1f);}
    }
    if(marker){using(var b=new SolidBrush(Color.Magenta))g.FillRectangle(b,24,24,120,72);using(var b=new SolidBrush(Color.Lime))g.FillRectangle(b,144,24,120,72);using(var b=new SolidBrush(Color.White))g.FillRectangle(b,24,96,240,27);using(var font=new Font("Segoe UI",11,FontStyle.Bold))g.DrawString("MANGOSHOT EXCLUSION TEST",font,Brushes.Black,26,100);}
    foreach(var s in strokes){if(s.Points.Count==0)continue;var pts=s.Points.Select(p=>new PointF(p.X*w,p.Y*h)).ToArray();float width=Math.Max(1,s.Width*Math.Min(w,h));Color color=s.Kind=="highlight"?Color.FromArgb(97,s.Color):s.Color;if(s.Kind=="highlight")width*=3;
     using(var pen=new Pen(color,width)){pen.StartCap=LineCap.Round;pen.EndCap=LineCap.Round;pen.LineJoin=LineJoin.Round;if(pts.Length==1){using(var b=new SolidBrush(color))g.FillEllipse(b,pts[0].X-width/2,pts[0].Y-width/2,width,width);}else if(s.Kind=="arrow"){PointF a=pts[0],b=pts[pts.Length-1];g.DrawLine(pen,a,b);float dx=b.X-a.X,dy=b.Y-a.Y;double angle=Math.Atan2(dy,dx),len=Math.Min(Math.Sqrt(dx*dx+dy*dy)*.65,Math.Max(width*4,12));PointF[] triangle={b,new PointF(b.X-(float)(len*Math.Cos(angle-.48)),b.Y-(float)(len*Math.Sin(angle-.48))),new PointF(b.X-(float)(len*Math.Cos(angle+.48)),b.Y-(float)(len*Math.Sin(angle+.48)))};using(var brush=new SolidBrush(color))g.FillPolygon(brush,triangle);}else g.DrawLines(pen,pts);}
    }
   }
   var data=bitmap.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,PixelFormat.Format32bppPArgb);try{if(data.Stride==w*4)Marshal.Copy(data.Scan0,pixels,0,pixels.Length);else for(int y=0;y<h;y++)Marshal.Copy(IntPtr.Add(data.Scan0,y*data.Stride),pixels,y*w,w);}finally{bitmap.UnlockBits(data);}
   Marshal.Copy(pixels,0,bits,pixels.Length);var pos=new Win.Pt(area.Left,area.Top);var src=new Win.Pt(0,0);var sz=new Win.Sz(w,h);var blend=new Win.Blend{Alpha=255,Format=1};if(!Win.UpdateLayeredWindow(Handle,IntPtr.Zero,ref pos,ref sz,dc,ref src,0,ref blend,2))throw new InvalidOperationException("Layered overlay update failed.");
  }
  protected override void Dispose(bool dispose){if(dc!=IntPtr.Zero&&old!=IntPtr.Zero&&old!=new IntPtr(-1))Win.SelectObject(dc,old);if(dib!=IntPtr.Zero){Win.DeleteObject(dib);dib=IntPtr.Zero;}if(dc!=IntPtr.Zero){Win.DeleteDC(dc);dc=IntPtr.Zero;}if(dispose&&bitmap!=null)bitmap.Dispose();base.Dispose(dispose);}
 }
 sealed class Toolbar:Form {
  internal Action<string> Action;readonly Label state;readonly Dictionary<string,Button> buttons=new Dictionary<string,Button>();readonly ComboBox colors;readonly NumericUpDown width;readonly Rectangle area;bool closing,clamp,hotkeys;readonly Dictionary<int,string> keys=new Dictionary<int,string>{{1,"spotlight"},{2,"ring"},{3,"interact"},{4,"pen"},{5,"clear"},{6,"pause"}};
  internal string Hex {get{return (string)colors.SelectedItem;}}
  internal float StrokeWidth {get{return (float)width.Value/100f;}}
  internal Toolbar(Rectangle r){area=r;Text="MangoShot Live Capture";FormBorderStyle=FormBorderStyle.FixedToolWindow;ShowInTaskbar=false;TopMost=true;StartPosition=FormStartPosition.Manual;AutoScaleMode=AutoScaleMode.None;BackColor=Color.FromArgb(31,36,42);ForeColor=Color.Gainsboro;Font=new Font("Segoe UI",9);Width=Math.Min(630,r.Width-16);Height=178;Location=new Point(r.Left+8,Math.Max(r.Top,r.Bottom-Height-12));
   var flow=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=true,AutoScroll=true,Padding=new Padding(5),BackColor=BackColor};Controls.Add(flow);
   foreach(var item in new[]{Tuple.Create("interact","Interact"),Tuple.Create("pen","Pen"),Tuple.Create("highlight","Highlight"),Tuple.Create("arrow","Arrow"),Tuple.Create("undo","Undo"),Tuple.Create("clear","Clear"),Tuple.Create("spotlight","Spotlight"),Tuple.Create("ring","Ring"),Tuple.Create("follow","Follow zoom"),Tuple.Create("pause","Pause"),Tuple.Create("stop","Stop")}){
    var k=item.Item1;var b=new Button{Text=item.Item2,Width=k=="follow"?97:72,Height=30,FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(48,55,64),ForeColor=Color.Gainsboro,Margin=new Padding(2)};b.FlatAppearance.BorderColor=Color.FromArgb(78,89,101);b.Click+=(s,e)=>Fire(k);buttons[k]=b;flow.Controls.Add(b);}
   colors=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Width=91,Margin=new Padding(3,5,3,2)};colors.Items.AddRange(new object[]{"#c0ef8e","#ffcb66","#f36f77","#68bfff","#ffffff","#111111"});colors.SelectedIndex=0;
   width=new NumericUpDown{Minimum=.1M,Maximum=5,DecimalPlaces=1,Increment=.1M,Value=.5M,Width=56,Margin=new Padding(3,5,3,2)};
   flow.Controls.Add(colors);flow.Controls.Add(new Label{Text="Width %",AutoSize=true,Margin=new Padding(2,9,0,0)});flow.Controls.Add(width);state=new Label{AutoSize=false,Width=Math.Max(120,Width-42),Height=22,ForeColor=Color.FromArgb(194,219,163),Text="Awaiting recording acknowledgement"};flow.Controls.Add(state);
   Move+=(s,e)=>{if(clamp)return;clamp=true;Location=new Point(Math.Max(area.Left,Math.Min(area.Right-Width,Left)),Math.Max(area.Top,Math.Min(area.Bottom-Height,Top)));clamp=false;};
   FormClosing+=(s,e)=>{if(!closing){e.Cancel=true;Fire("stop");}};
   Win.ExcludeWindow(this);
  }
  void Fire(string k){if(Action!=null)Action(k);}
  internal void SetState(string tool,bool paused,bool spotlight,bool ring,bool follow,string message,bool checking=false){foreach(var k in buttons.Keys){var b=buttons[k];b.Enabled=checking?k=="stop":!paused||k=="pause"||k=="stop";bool active=k==tool||k=="spotlight"&&spotlight||k=="ring"&&ring||k=="follow"&&follow;b.BackColor=active?Color.FromArgb(69,86,54):Color.FromArgb(48,55,64);b.ForeColor=active?Color.FromArgb(211,240,179):Color.Gainsboro;}buttons["pause"].Text=paused?"Resume":"Pause";state.Text=message;}
  internal bool Hotkeys(){uint[] codes={0x31,0x32,0x49,0x44,0x45,0x50};for(int i=0;i<codes.Length;i++){if(!Win.RegisterHotKey(Handle,i+1,0x4003,codes[i])){for(int j=1;j<=i;j++)Win.UnregisterHotKey(Handle,j);return false;}}hotkeys=true;return true;}
  protected override void WndProc(ref Message m){if(m.Msg==0x312&&hotkeys){string k;if(keys.TryGetValue(m.WParam.ToInt32(),out k))Fire(k);return;}base.WndProc(ref m);}
  internal void Shutdown(){closing=true;if(hotkeys){foreach(int k in keys.Keys)Win.UnregisterHotKey(Handle,k);hotkeys=false;}Close();Dispose();}
 }
 sealed class Host:ApplicationContext {
  readonly Pipe pipe;readonly System.Windows.Forms.Timer timer;readonly Stopwatch clock=Stopwatch.StartNew();
  string phase="new",session=null,device,tool="interact";Rectangle area;Form consent;Toolbar bar;VisualSurface visual;long deadline=0,lease=0,origin=0,lastSample=0,lastGeometry=0,lastPoint=0;int seq=0,totalStrokes=0,totalPoints=0;bool lastButton,spotlight,ring,follow,closing,dirty=true,hotkeys;PointF? previous=null;float radius=9,dim=.55f,feather=.35f;Color effect=Color.FromArgb(192,239,142);
  readonly List<Stroke> visible=new List<Stroke>();Stroke current;
  internal Host(Pipe p){pipe=p;timer=new System.Windows.Forms.Timer{Interval=16};timer.Tick+=(s,e)=>SafeTick();timer.Start();}
  void Send(params object[] a){pipe.Send(Json.Obj(a));}
  Dictionary<string,object> Monitor(string id,Rectangle r){return Json.Obj("id",id,"left",r.Left,"top",r.Top,"width",r.Width,"height",r.Height);}
  Screen Find(){return Screen.AllScreens.FirstOrDefault(s=>s.DeviceName==device);}
  void CheckGeometry(){var s=Find();if(s==null||s.Bounds!=area)throw new InvalidOperationException("Monitor changed; reconnect.");if(!Win.IsExcluded(visual)||!Win.IsExcluded(bar))throw new InvalidOperationException("Capture-exclusion affinity changed.");}
  void SafeTick(){if(closing)return;try{if(pipe.Failed){CloseAll();return;}Dictionary<string,object> msg;int n=0;while(n++<128&&pipe.Next(out msg)){Message(msg);if(closing)return;}long t=clock.ElapsedMilliseconds;
   if(phase=="consent"&&t>deadline){Finish("consent-timeout");return;}
   if((phase=="active"||phase=="paused"||phase=="checking")&&t-lease>15000){Finish("lease-expired");return;}
   if(phase=="checking"){if(t>deadline){Finish("exclusion-check-timeout");return;}if(t-lastGeometry>=1000){CheckGeometry();lastGeometry=t;}if(t-lastSample>=200){lastSample=t;Send("type","sample","session",session,"seq",++seq,"elapsed_ms",t-origin,"x",null,"y",null,"click",false);}return;}
   if(phase!="active"&&phase!="paused")return;
   if(t-lastGeometry>=1000){CheckGeometry();lastGeometry=t;}
   if(phase=="paused"||t-lastSample<32)return;lastSample=t;
   Win.Pt raw;PointF? pointer=null;bool down=false,click=false;if(Win.GetCursorPos(out raw)&&area.Contains(raw.X,raw.Y)&&!bar.Bounds.Contains(raw.X,raw.Y)){pointer=new PointF(Math.Min(1,Math.Max(0,(raw.X-area.Left)/(float)Math.Max(1,area.Width-1))),Math.Min(1,Math.Max(0,(raw.Y-area.Top)/(float)Math.Max(1,area.Height-1))));down=(Win.GetAsyncKeyState(Win.GetSystemMetrics(23)!=0?2:1)&0x8000)!=0;click=down&&!lastButton&&previous.HasValue&&tool=="interact";}
   lastButton=down;Send("type","sample","session",session,"seq",++seq,"elapsed_ms",t-origin,"x",pointer.HasValue?(object)pointer.Value.X:null,"y",pointer.HasValue?(object)pointer.Value.Y:null,"click",click);
   if(dirty||previous.HasValue!=pointer.HasValue||pointer.HasValue&&(!previous.HasValue||pointer.Value!=previous.Value)&&(spotlight||ring)){visual.PaintFrame(pointer,spotlight,ring,radius,dim,feather,effect,visible);dirty=false;}
   previous=pointer;Status();
  }catch(Exception ex){Fail(ex.Message);}}
  void Message(Dictionary<string,object> m){string type=Json.Text(m,"type");if(type=="hello"&&phase=="new"){if(Json.Num(m,"protocol",1,1)!=1)throw new InvalidDataException("Protocol");phase="ready";Send("type","hello","protocol",1,"platform","windows","overlays",false,"global_shortcuts",false,"pause_resume",true,"live_surface",true,"monitors",Screen.AllScreens.Select(s=>Monitor(s.DeviceName,s.Bounds)).ToArray());return;}
   if(type=="start"&&phase=="ready"){session=Json.Text(m,"session");if(session==null||!Regex.IsMatch(session,"^[a-zA-Z0-9_-]{16,80}$")||Json.Text(m,"master")!="clean"||!Json.Flag(m,"live_surface")||Json.Num(m,"protocol",1,1)!=1)throw new InvalidDataException("Unsupported session");device=Json.Text(m,"monitor_id");var screen=Find();if(screen==null)throw new InvalidDataException("Monitor unavailable");area=screen.Bounds;ShowConsent();return;}
   if(session==null||Json.Text(m,"session")!=session)throw new InvalidDataException("Unexpected session");
   if(type=="stop"){Finish("stopped");return;}
   if(phase!="active"&&phase!="paused"&&phase!="checking")throw new InvalidDataException("Session not approved");
   if(type=="heartbeat"){lease=clock.ElapsedMilliseconds;return;}
   if(type=="verify"&&phase=="checking"){CheckGeometry();phase="active";dirty=true;visual.PaintFrame(null,false,false,radius,dim,feather,effect,visible);if(hotkeys)hotkeys=bar.Hotkeys();Status();Send("type","verified","session",session);return;}
   if(type=="pause"&&phase=="active"){FinishStroke();phase="paused";visual.Hide();previous=null;lastButton=false;Status();Send("type","paused","session",session,"monitor",Monitor(device,area));return;}
   if(type=="resume"&&phase=="paused"){CheckGeometry();phase="active";dirty=true;previous=null;lastButton=false;visual.SetDrawing(tool!="interact");visual.PaintFrame(null,false,false,radius,dim,feather,effect,visible);visual.Show();bar.BringToFront();Status();Send("type","resumed","session",session,"monitor",Monitor(device,area));return;}
   if(type=="effects"&&phase=="active"){var d=m["style"] as Dictionary<string,object>;if(d==null)throw new InvalidDataException("Effect settings");spotlight=Json.Flag(d,"spotlight");ring=Json.Flag(d,"ring");follow=Json.Text(d,"zoomMode")!="off";radius=(float)Json.Num(d,"radius",3,25);dim=(float)Json.Num(d,"dim",0,.85);feather=(float)Json.Num(d,"feather",0,.9);effect=Json.ColorOf(Json.Text(d,"color"));dirty=true;Status();return;}
   throw new InvalidDataException("Unsupported native message");
  }
  void ShowConsent(){phase="consent";deadline=clock.ElapsedMilliseconds+40000;consent=new Form{Text="MangoShot Live Capture consent",FormBorderStyle=FormBorderStyle.FixedToolWindow,StartPosition=FormStartPosition.Manual,ShowInTaskbar=false,TopMost=true,AutoScaleMode=AutoScaleMode.None,Size=new Size(450,244),Location=new Point(area.Left+24,area.Top+24)};
   var label=new Label{Text="Authorize Live Capture on "+device+" ("+area.Width+" x "+area.Height+")?\r\n\r\nMangoShot tracks the pointer only inside this monitor while recording. Drawings and toolbar use capture-excluded windows. Verify the actual recording does not include these windows. No keyboard logging.",Left=14,Top=12,Width=410,Height=112};consent.Controls.Add(label);
   var keys=new CheckBox{Text="Enable Ctrl+Alt shortcuts for this session",Left=14,Top=126,Width=410,Checked=false};consent.Controls.Add(keys);
   var yes=new Button{Text="Authorize",Left=222,Top=164,Width=100};var no=new Button{Text="Cancel",Left=326,Top=164,Width=92};consent.Controls.Add(yes);consent.Controls.Add(no);
   yes.Click+=(s,e)=>{try{hotkeys=keys.Checked;StartSurface();}catch(Exception ex){Fail(ex.Message);}};no.Click+=(s,e)=>Finish("declined");
   consent.FormClosing+=(s,e)=>{if(phase=="consent"&&!closing){e.Cancel=true;Finish("declined");}};
   Win.ExcludeWindow(consent);consent.Show();
  }
  void StartSurface(){if(phase!="consent"||Find()==null||Find().Bounds!=area)throw new InvalidOperationException("Monitor changed");
   visual=new VisualSurface(area);bar=new Toolbar(area);visual.Begin=p=>SafeAction(()=>BeginStroke(p));visual.MoveStroke=p=>SafeAction(()=>AddPoint(p,false));visual.End=p=>SafeAction(()=>{AddPoint(p,true);FinishStroke();});visual.Lost=()=>SafeAction(FinishStroke);bar.Action=k=>SafeAction(()=>Command(k));
   CheckGeometry();phase="checking";consent.Close();consent.Dispose();consent=null;origin=lease=clock.ElapsedMilliseconds;deadline=origin+60000;lastGeometry=origin;lastSample=0;visual.SetDrawing(false);visual.PaintFrame(null,false,false,radius,dim,feather,effect,visible,true);visual.Show();bar.Show();Status();
   Send("type","started","session",session,"monitor",Monitor(device,area),"live_surface",true,"capture_excluded",true,"desktop_overlay",false,"shortcuts",false);
  }
  internal void Abort(){CloseAll();}
  void SafeAction(Action a){if(closing)return;try{a();}catch(Exception e){Fail(e.Message);}}
  void Status(){if(bar!=null)bar.SetState(tool,phase=="paused",spotlight,ring,follow,phase=="checking"?"VERIFY RAW SOURCE IN RECORD STUDIO":(phase=="paused"?"PAUSED":"LIVE")+" | "+tool.ToUpperInvariant()+" | "+visible.Count+" visible | "+(hotkeys?"Ctrl+Alt+I / D / 1 / 2 / E / P":"Toolbar controls"),phase=="checking");}
  void Command(string k){if(k=="stop"||k=="pause"){Send("type","action","session",session,"action",k);return;}if(phase!="active")return;
   if(new[]{"interact","pen","arrow","highlight"}.Contains(k)){FinishStroke();tool=k;visual.SetDrawing(tool!="interact");dirty=true;Status();return;}
   if(k=="undo"||k=="clear"){FinishStroke();if(k=="clear")visible.Clear();else if(visible.Count>0)visible.RemoveAt(visible.Count-1);Send("type","annotation","session",session,"op",k);dirty=true;Status();return;}
   if(new[]{"spotlight","ring","follow"}.Contains(k))Send("type","action","session",session,"action",k);
  }
  void BeginStroke(PointF p){if(phase!="active"||tool=="interact"||current!=null)return;if(totalStrokes>=512||totalPoints>=30000){tool="interact";visual.SetDrawing(false);dirty=true;Status();return;}
   current=new Stroke{Kind=tool,Hex=bar.Hex,Color=Json.ColorOf(bar.Hex),Width=bar.StrokeWidth};current.Points.Add(p);visible.Add(current);totalStrokes++;totalPoints++;lastPoint=clock.ElapsedMilliseconds;
   Send("type","annotation","session",session,"op","begin","id",current.Id,"kind",current.Kind,"color",current.Hex,"width",current.Width,"x",p.X,"y",p.Y);dirty=true;
  }
  void AddPoint(PointF p,bool force){if(phase!="active"||current==null)return;if(totalPoints>=30000){FinishStroke();tool="interact";visual.SetDrawing(false);dirty=true;return;}long t=clock.ElapsedMilliseconds;if(!force&&t-lastPoint<25)return;lastPoint=t;if(current.Points[current.Points.Count-1]==p)return;current.Points.Add(p);totalPoints++;Send("type","annotation","session",session,"op","point","id",current.Id,"x",p.X,"y",p.Y);dirty=true;}
  void FinishStroke(){if(current==null)return;var id=current.Id;current=null;Send("type","annotation","session",session,"op","end","id",id);}
  void Fail(string reason){try{Send("type","error","code",reason.Substring(0,Math.Min(120,reason.Length)));}catch{}CloseAll();}
  void Finish(string reason){try{FinishStroke();Send("type","ended","session",session,"reason",reason);}catch{}CloseAll();}
  void CloseAll(){if(closing)return;closing=true;phase="ended";timer.Stop();if(consent!=null){consent.Close();consent.Dispose();consent=null;}if(bar!=null){bar.Shutdown();bar=null;}if(visual!=null){visual.Hide();visual.Dispose();visual=null;}timer.Dispose();ExitThread();}
 }
 static class Program {
  [STAThread] static void Main(){try{Win.Dpi();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);using(var p=new Pipe()){var host=new Host(p);Application.ThreadException+=(s,e)=>{try{p.Send(Json.Obj("type","error","code","Windows overlay UI failed"));}catch{}host.Abort();};Application.Run(host);}}catch(Exception e){try{Console.Error.WriteLine("MangoShot Live Capture: "+e.Message);}catch{}}}
 }
}
