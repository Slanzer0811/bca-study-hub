import {useEffect,useState} from "react";
import {supabase} from "./lib";
import {ArrowLeft,CalendarDays,ClipboardList,ShieldCheck,Save,LogOut,MessageSquare,CheckCircle2,Sparkles,Send,ImagePlus} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import UserManagement,{ProfileSetup,ProfileEditor} from "./UserManagement";
type Props={page:string;onHome:()=>void;onProfileComplete?:()=>void};
type Row={id:string;[key:string]:any};
const lessonMarkdownComponents={img:({src,alt,title}:any)=>{const settings=Object.fromEntries((title||"").split(";").map((part:string)=>part.split("=")));const width=/^(40|60|80|100)%$/.test(settings.width)?settings.width:"100%";const align=["left","center","right"].includes(settings.align)?settings.align:"center";return <figure className="lesson-image-figure" style={{textAlign:align as any}}><img src={src} alt={alt||""} style={{width,maxWidth:"100%",height:"auto",display:"block",margin:align==="left"?"0 auto 0 0":align==="right"?"0 0 0 auto":"0 auto"}}/>{alt&&<figcaption>{alt}</figcaption>}</figure>}};
export default function RestoredFeatures({page,onHome,onProfileComplete}:Props){
 const [user,USER]=useState<any>(null),[admin,ADMIN]=useState(false),[completed,DONE]=useState<string[]>([]),[teacherSubjectIds,TEACHER_SUBJECTS]=useState<string[]>([]);
 const [profileComplete,PROFILE_COMPLETE]=useState<boolean|null>(null),[studentSection,STUDENT_SECTION]=useState("");
 const [assignments,ASG]=useState<Row[]>([]),[lessons,LESSONS]=useState<Row[]>([]),[subjects,SUBJECTS]=useState<Row[]>([]),[suggestions,SUGGESTIONS]=useState<Row[]>([]),[subjectRequests,SUBJECT_REQUESTS]=useState<Row[]>([]),[requestedSubjects,REQUESTED_SUBJECTS]=useState<string[]>([]);
 const [error,ERROR]=useState(""),[notice,NOTICE]=useState(""),[saving,SAVING]=useState(false);
 const [title,TITLE]=useState(""),[description,DESC]=useState(""),[subject,SUBJECT]=useState(""),[due,DUE]=useState(""),[selectedSections,SELECTED_SECTIONS]=useState<string[]>(["A","B","C"]);
 const [edit,EDIT]=useState<Row|null>(null),[tab,TAB]=useState("content");
 const [imageWidth,IMAGE_WIDTH]=useState("80%"),[imageAlign,IMAGE_ALIGN]=useState("center"),[imageCaption,IMAGE_CAPTION]=useState("");
 const [aiDraft,AI_DRAFT]=useState(""),[aiPrompt,AI_PROMPT]=useState(""),[aiChat,AI_CHAT]=useState<{role:"user"|"assistant";content:string}[]>([]),[aiBusy,AI_BUSY]=useState(false),[requestBusy,REQUEST_BUSY]=useState(false),[imageBusy,IMAGE_BUSY]=useState(false);
 const canManageContent=admin||teacherSubjectIds.length>0;
 const editableLessons=admin?lessons:lessons.filter(l=>teacherSubjectIds.includes(l.subject_id));
 const [name,NAME]=useState(""),[contactEmail,CONTACT_EMAIL]=useState(""),[message,MESSAGE]=useState(""),[sent,SENT]=useState(false);
 useEffect(()=>{if(!supabase)return;supabase.auth.getUser().then(({data})=>USER(data.user));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>USER(s?.user??null));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{async function load(){if(!supabase)return;const [a,b,c]=await Promise.all([supabase.from("assignments").select("*").eq("is_published",true).order("due_at"),supabase.from("lessons").select("*").order("display_order"),supabase.from("subjects").select("*").order("display_order")]);if(a.error||b.error||c.error)ERROR(a.error?.message||b.error?.message||c.error?.message||"Could not load");ASG(a.data||[]);LESSONS(b.data||[]);SUBJECTS(c.data||[])}void load()},[]);
 useEffect(()=>{let cancelled=false;async function check(){if(!supabase||!user){ADMIN(false);DONE([]);TEACHER_SUBJECTS([]);PROFILE_COMPLETE(null);STUDENT_SECTION("");SUBJECT_REQUESTS([]);return}const [a,p,t,profile,requests]=await Promise.all([supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle(),supabase.from("user_lesson_progress").select("lesson_id").eq("user_id",user.id).eq("status","completed"),supabase.from("teacher_subjects").select("subject_id").eq("user_id",user.id),supabase.from("study_hub_profiles").select("full_name,section,account_type,phone,student_id,semester").eq("user_id",user.id).maybeSingle(),supabase.from("teacher_subject_requests").select("id,subject_id,status,created_at").eq("user_id",user.id)]);if(cancelled)return;ADMIN(!!a.data);DONE((p.data||[]).map((x:any)=>x.lesson_id));TEACHER_SUBJECTS((t.data||[]).map((x:any)=>x.subject_id));PROFILE_COMPLETE(!!a.data||((profile.data?.account_type==="teacher"&&!!profile.data?.full_name?.trim()&&/^\\d{10}$/.test((profile.data?.phone||"").trim()))|| (!!profile.data?.full_name?.trim()&&/^\\d{10}$/.test((profile.data?.phone||"").trim())&&!!profile.data?.student_id?.trim()&&!!profile.data?.semester?.trim()&&["A","B","C"].includes((profile.data?.section||"").toUpperCase()))));STUDENT_SECTION((profile.data?.section||"").toUpperCase());SUBJECT_REQUESTS(requests.data||[])}void check();return()=>{cancelled=true}},[user]);
 async function googleSignIn(){if(!supabase)return;ERROR("");const r=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin}});if(r.error)ERROR(r.error.message)}
 async function signOut(){await supabase?.auth.signOut();USER(null);ADMIN(false);onHome()}
 async function publish(e:any){e.preventDefault();if(!supabase||!user||!admin)return;SAVING(true);NOTICE("");const r=await supabase.from("assignments").insert({title,description:description||null,subject_id:subject||null,due_at:new Date(due).toISOString(),target_section:null,target_sections:selectedSections,created_by:user.id,is_published:true});if(r.error)NOTICE(r.error.message);else{NOTICE("Assignment published.");TITLE("");DESC("");SUBJECT("");DUE("");SELECTED_SECTIONS(["A","B","C"]);const {data}=await supabase.from("assignments").select("*").eq("is_published",true).order("due_at");ASG(data||[])}SAVING(false)}
 async function remove(id:string){if(!supabase||!admin)return;const r=await supabase.from("assignments").delete().eq("id",id);if(r.error)NOTICE(r.error.message);else ASG(v=>v.filter(x=>x.id!==id))}
 async function save(e:any){e.preventDefault();if(!supabase||!canManageContent||!edit||(!admin&&!teacherSubjectIds.includes(edit.subject_id)))return;SAVING(true);const r=await supabase.from("lessons").update({title:edit.title,summary:edit.summary,content_md:edit.content_md,is_published:edit.is_published,updated_at:new Date().toISOString()}).eq("id",edit.id);NOTICE(r.error?.message||"Study notes saved.");if(!r.error)LESSONS(v=>v.map(x=>x.id===edit.id?edit:x));SAVING(false)}
 async function uploadLessonImage(file:File){
  if(!supabase||!edit||(!admin&&!teacherSubjectIds.includes(edit.subject_id)))return;
  if(!file.type.startsWith("image/")){NOTICE("Choose an image file.");return;}
  if(file.size>8*1024*1024){NOTICE("Image must be 8 MB or smaller.");return;}
  IMAGE_BUSY(true);NOTICE("");
  try{
   const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
   const path=edit.subject_id+"/"+edit.id+"/"+Date.now()+"-"+safeName;
   const {error:uploadError}=await supabase.storage.from("lesson-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
   if(uploadError)throw uploadError;
   const {data}=supabase.storage.from("lesson-media").getPublicUrl(path);
   const alt=(imageCaption.trim()||file.name.replace(/\.[^.]+$/,"")).replace(/[\[\]\n]/g," ").trim()||"Lesson diagram";
   const markdownImage="![ "+alt+" ]("+data.publicUrl+" \"width="+imageWidth+";align="+imageAlign+"\")";
   EDIT({...edit,content_md:(edit.content_md||"").trimEnd()+"\n\n"+markdownImage+"\n"});
   IMAGE_CAPTION("");
   NOTICE("Image uploaded. Save the lesson to publish the updated notes.");
  }catch(e){NOTICE(e instanceof Error?e.message:"Image upload failed.");}
  finally{IMAGE_BUSY(false);}
 }
 async function runAi(action:"improve"|"simplify"|"summarize"|"questions"|"chat",prompt=""){
  if(!supabase||!edit)return;
  AI_BUSY(true);NOTICE("");
  try{
   const {data,error}=await supabase.functions.invoke("teacher-ai",{body:{lessonId:edit.id,action,prompt,history:aiChat}});
   if(error)throw new Error(error.message||"Could not contact the AI assistant.");
   if(data?.error)throw new Error(data.error);
   if(typeof data?.text!=="string"||!data.text.trim())throw new Error("The AI did not return any text. Please try again.");
   if(action==="chat"){AI_CHAT(v=>[...v,{role:"user",content:prompt},{role:"assistant",content:data.text}]);AI_PROMPT("");}
   else AI_DRAFT(data.text);
  }catch(e){NOTICE(e instanceof Error?e.message:"AI request failed.");}
  finally{AI_BUSY(false);}
 }
 async function loadSuggestions(){if(!supabase||!admin)return;const r=await supabase.from("suggestions").select("*").order("created_at",{ascending:false});if(r.error)NOTICE(r.error.message);else SUGGESTIONS(r.data||[])}
 async function submitSubjectRequests(e:any){e.preventDefault();if(!supabase||!user||!requestedSubjects.length)return;REQUEST_BUSY(true);NOTICE("");ERROR("");for(const subjectId of requestedSubjects){const existing=subjectRequests.find(x=>x.subject_id===subjectId);const result=existing?.status==="rejected"?await supabase.from("teacher_subject_requests").update({status:"pending",reviewed_at:null,reviewed_by:null,created_at:new Date().toISOString()}).eq("id",existing.id):existing?{error:null}:await supabase.from("teacher_subject_requests").insert({user_id:user.id,subject_id:subjectId,status:"pending"});if(result.error){ERROR(result.error.message);break}}const {data,error}=await supabase.from("teacher_subject_requests").select("id,subject_id,status,created_at").eq("user_id",user.id);if(error)ERROR(error.message);else{SUBJECT_REQUESTS(data||[]);REQUESTED_SUBJECTS([]);NOTICE("Your subject access request has been submitted.")}REQUEST_BUSY(false)}
 async function send(e:any){e.preventDefault();if(!supabase)return;const r=await supabase.from("suggestions").insert({name:name||null,email:contactEmail||null,message});if(r.error)ERROR(r.error.message);else SENT(true)}
 const subjectName=(id:string|null)=>subjects.find(s=>s.id===id)?.name||"All subjects";const visibleAssignments=assignments.filter(a=>admin||((a.target_sections?.length?a.target_sections.map((x:string)=>x.toUpperCase()):a.target_section?[a.target_section.toUpperCase()]:["A","B","C"]).includes(studentSection)));const subjectRequestPanel=<section className="admin-panel"><h2>Request approval for subjects</h2><p className="muted">Select one or more subjects. Approval is granted separately for each subject, and you can see the status of every request below.</p><form className="admin-form" onSubmit={submitSubjectRequests}><fieldset className="subject-assignment"><legend>Available subjects</legend>{subjects.map(s=>{const request=subjectRequests.find(x=>x.subject_id===s.id);const alreadyAssigned=teacherSubjectIds.includes(s.id);return <label key={s.id}><input type="checkbox" disabled={alreadyAssigned||request?.status==="pending"||request?.status==="approved"} checked={requestedSubjects.includes(s.id)} onChange={e=>REQUESTED_SUBJECTS(old=>e.target.checked?[...old,s.id]:old.filter(x=>x!==s.id))}/><span>{s.code} · {s.name}{alreadyAssigned?" — Approved":request?.status==="pending"?" — Pending":request?.status==="approved"?" — Approved":request?.status==="rejected"?" — Rejected (can resubmit)":""}</span></label>})}</fieldset><button className="primary" type="submit" disabled={requestBusy||!requestedSubjects.length}>{requestBusy?"Submitting…":"Request approval for selected subjects"}</button></form>{subjectRequests.length>0&&<div className="subject-request-history"><h3>Your requests</h3>{subjectRequests.map(r=><div className="managed-user" key={r.id}><div className="managed-user-info"><b>{subjects.find(s=>s.id===r.subject_id)?.name||"Subject"}</b><small>Requested {new Date(r.created_at).toLocaleDateString("en-IN")}</small></div><span className={"user-status "+(r.status==="approved"?"active":r.status==="rejected"?"inactive":"")}>{r.status}</span></div>)}</div>}{notice&&<p className="admin-notice">{notice}</p>}{error&&<p className="form-error">{error}</p>}</section>;
 if(page==="assignments")return <main className="inner"><button className="back" onClick={onHome}><ArrowLeft/> Home</button><section className="subject-banner"><span className="eyebrow">STUDENT NOTICEBOARD</span><h1>Assignments & deadlines</h1><p>Published assignment notices and due dates. Confirm submission requirements with your faculty.</p></section><div className="assignment-list">{visibleAssignments.map(a=><article className="assignment-card" key={a.id}><div className="assignment-date"><CalendarDays/><span>{new Date(a.due_at).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}</span></div><div className="assignment-main"><div className="assignment-subject">{subjectName(a.subject_id)}{a.target_section&&<span className="assignment-section"> · Section {a.target_section}</span>}</div><h3>{a.title}</h3>{a.description&&<p>{a.description}</p>}<small>Due {new Date(a.due_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</small>{a.attachment_url&&<a href={a.attachment_url} target="_blank" rel="noreferrer">Download attachment</a>}</div><span className={"due-chip "+(new Date(a.due_at).getTime()<Date.now()?"overdue":"")}>{new Date(a.due_at).getTime()<Date.now()?"Past due":"Due date"}</span>{admin&&<button className="icon-danger" onClick={()=>void remove(a.id)}>Delete</button>}</article>)}{visibleAssignments.length===0&&<p className="muted">{assignments.length?"No assignments are currently assigned to your section.":"No assignments posted yet."}</p>}</div></main>;
 if(page==="login")return <main className="inner narrow"><section className="subject-banner"><span className="eyebrow">YOUR STUDY ACCOUNT</span><h1>{user?"Your account":"Welcome to BCA Study Hub"}</h1><p>{user?"Your verified account and learning access.":"Sign in securely using your Google account."}</p></section>{user?(profileComplete===null?<div className="auth-card"><p>Checking your profile…</p></div>:!profileComplete?<ProfileSetup user={user} onComplete={()=>{PROFILE_COMPLETE(true);onProfileComplete?.()}}/>:<><div className="auth-card"><p><b>{user.email||user.phone}</b></p><p>{admin?"Administrator":teacherSubjectIds.length?"Teacher · "+teacherSubjectIds.length+" assigned subject(s)":"Student"} account</p><p>{completed.length} lessons completed</p>{canManageContent&&<button className="primary" onClick={()=>window.dispatchEvent(new CustomEvent("open-study-admin"))}>Open content editor</button>}<button className="secondary" onClick={()=>void signOut()}><LogOut/> Sign out</button></div><ProfileEditor user={user}/></>):<div className="auth-card"><button className="primary google-auth" type="button" onClick={()=>void googleSignIn()}>Continue with Google</button>{error&&<p className="form-error">{error}</p>}{notice&&<p className="admin-notice">{notice}</p>}<p className="auth-footnote">New accounts are created after successful verification. Teacher editing access is granted by the Study Hub administrator.</p></div>}</main>;
 if(page==="contact")return <main className="inner narrow"><button className="back" onClick={onHome}><ArrowLeft/> Home</button><section className="subject-banner"><span className="eyebrow">FEEDBACK & SUGGESTIONS</span><h1>Help improve the Study Hub</h1><p>Report an issue, suggest a topic or share feedback.</p></section>{sent?<div className="empty"><CheckCircle2/><h3>Thank you for your feedback.</h3></div>:<form className="auth-card" onSubmit={send}><label>Name (optional)<input value={name} onChange={e=>NAME(e.target.value)}/></label><label>Email (optional)<input type="email" value={contactEmail} onChange={e=>CONTACT_EMAIL(e.target.value)}/></label><label>Message<textarea rows={6} value={message} onChange={e=>MESSAGE(e.target.value)} required/></label><button className="primary" type="submit">Send suggestion</button>{error&&<p className="form-error">{error}</p>}</form>}</main>;
 if(page==="admin")return <main className="inner">
  <button className="back" onClick={onHome}><ArrowLeft/> Home</button>
  <section className="subject-banner">
   <span className="eyebrow">{admin?"ADMIN WORKSPACE":canManageContent?"TEACHER WORKSPACE":"SUBJECT ACCESS"}</span>
   <h1>{canManageContent||admin?"Manage study material":"Request subject access"}</h1>
   <p>{canManageContent||admin?"A simple place to update lessons and keep students' learning resources up to date.":"Choose the subjects you want to teach. The administrator will review each request separately."}</p>
  </section>
  {!canManageContent?<>{user?subjectRequestPanel:<div className="empty"><ShieldCheck/><h3>Sign in to request subject access</h3><p>Sign in to your Study Hub account first, then return here to request access.</p></div>}</>:<>
   <div className="tabs">
    <button className={tab==="content"?"active":""} onClick={()=>{TAB("content");EDIT(null)}}>Study material</button>
    {!admin&&<button className={tab==="requests"?"active":""} onClick={()=>{TAB("requests");EDIT(null)}}>Request subjects</button>}{admin&&<><button className={tab==="users"?"active":""} onClick={()=>{TAB("users");EDIT(null)}}>Users</button><button className={tab==="assignments"?"active":""} onClick={()=>{TAB("assignments");EDIT(null)}}>Assignments</button><button className={tab==="suggestions"?"active":""} onClick={()=>{TAB("suggestions");EDIT(null);void loadSuggestions()}}>Feedback</button></>}
   </div>
   {notice&&<p className="admin-notice">{notice}</p>}
   {tab==="users"&&admin&&<UserManagement/>}\n   {!admin&&tab==="requests"&&subjectRequestPanel}
   {tab==="content"&&<section className="admin-panel">
    <h2>Update a lesson</h2>
    <p className="muted">First choose the lesson you want to change. You can then edit its title, short summary and notes.</p>
    <label>1. Choose a lesson
     <select value={edit?.id||""} onChange={e=>{EDIT(editableLessons.find(x=>x.id===e.target.value)||null);AI_DRAFT("");AI_CHAT([]);AI_PROMPT("");NOTICE("")}}>
      <option value="">Select subject and lesson…</option>
      {editableLessons.map(l=><option key={l.id} value={l.id}>{subjectName(l.subject_id)} — {l.title}</option>)}
     </select>
    </label>
    {edit&&<form className="admin-form" onSubmit={save}>
     <div className="divider"></div>
     <h3>2. Make your changes</h3>
     <label>Lesson title<input value={edit.title} onChange={e=>EDIT({...edit,title:e.target.value})} required/></label>
     <label>Short description<textarea rows={2} value={edit.summary||""} onChange={e=>EDIT({...edit,summary:e.target.value})} placeholder="A short introduction students will see before the notes."/></label>
     <label>Study notes<textarea className="markdown-editor" rows={18} value={edit.content_md||""} onChange={e=>EDIT({...edit,content_md:e.target.value})} placeholder="Write the lesson notes here. Headings, lists, tables and code blocks are supported."/></label>\n     <section className="lesson-image-editor"><h4><ImagePlus size={16}/> Diagram and image settings</h4><p className="muted">Choose how the image should appear in the student lesson before uploading it.</p><label>Caption<input value={imageCaption} onChange={e=>IMAGE_CAPTION(e.target.value)} placeholder="e.g. OSI seven-layer model"/></label><div className="profile-fields"><label>Image width<select value={imageWidth} onChange={e=>IMAGE_WIDTH(e.target.value)}><option value="40%">40% — small</option><option value="60%">60% — medium</option><option value="80%">80% — large</option><option value="100%">100% — full width</option></select></label><label>Alignment<select value={imageAlign} onChange={e=>IMAGE_ALIGN(e.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label></div><label className="image-upload-control"><span>Upload a diagram or image (PNG, JPG, WebP · max 8 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={imageBusy} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadLessonImage(file);e.currentTarget.value="";}}/><small>{imageBusy?"Uploading image…":"Image is inserted at the end of the notes. You can move its Markdown line to another position."}</small></label></section>
     <details><summary>Preview how students will see these notes</summary><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={lessonMarkdownComponents}>{edit.content_md||""}</ReactMarkdown></div></details>
     <label><input type="checkbox" checked={!!edit.is_published} onChange={e=>EDIT({...edit,is_published:e.target.checked})}/> Visible to students</label>
     <div className="admin-actions"><button className="primary" type="submit" disabled={saving}><Save/> {saving?"Saving…":"Save changes"}</button><button className="secondary" type="button" onClick={()=>{EDIT(null);NOTICE("")}}>Choose another lesson</button></div>
    </form>}
    {edit&&<section className="teacher-ai-panel">
     <div className="teacher-ai-heading"><span className="teacher-ai-icon"><Sparkles/></span><div><h3>AI teaching assistant</h3><p>Get help improving this lesson. Nothing is changed until you apply and save it.</p></div></div>
     <div className="teacher-ai-tools">
      <button type="button" disabled={aiBusy} onClick={()=>void runAi("improve")}><Sparkles/> Improve notes</button>
      <button type="button" disabled={aiBusy} onClick={()=>void runAi("simplify")}>Simplify language</button>
      <button type="button" disabled={aiBusy} onClick={()=>void runAi("summarize")}>Make revision summary</button>
      <button type="button" disabled={aiBusy} onClick={()=>void runAi("questions")}>Generate exam questions</button>
     </div>
     {aiBusy&&<p className="ai-working"><span className="ai-spinner"/> AI is preparing your response…</p>}
     {aiDraft&&<div className="ai-draft"><div className="ai-draft-head"><b>AI draft — review before using</b><button type="button" className="secondary" onClick={()=>AI_DRAFT("")}>Discard</button></div><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{aiDraft}</ReactMarkdown></div><button type="button" className="primary" onClick={()=>{EDIT({...edit,content_md:aiDraft});AI_DRAFT("");}}>Use this draft in lesson</button></div>}
     <div className="teacher-ai-chat">
      <div className="ai-chat-title"><MessageSquare/> <b>Ask ChatGPT anything about this lesson</b></div>
      {aiChat.length>0&&<div className="ai-chat-messages">{aiChat.map((m,i)=><div className={"ai-chat-message "+(m.role==="user"?"from-teacher":"from-ai")} key={i}><small>{m.role==="user"?"You":"Study Hub AI"}</small><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div></div>)}</div>}
      <form className="ai-chat-form" onSubmit={e=>{e.preventDefault();if(aiPrompt.trim()&&!aiBusy)void runAi("chat",aiPrompt.trim());}}>
       <textarea rows={2} value={aiPrompt} onChange={e=>AI_PROMPT(e.target.value)} placeholder="E.g. Add a real-world example and explain the difficult terms…" />
       <button type="submit" className="primary" disabled={aiBusy||!aiPrompt.trim()}><Send/> Ask AI</button>
      </form>
     </div>
     <p className="ai-disclaimer">AI can make mistakes. Check technical details and syllabus coverage before publishing.</p>
    </section>}
    {!edit&&<p className="muted">Your assigned subjects appear in the list above. Select a lesson to start editing.</p>}
   </section>}
   {admin&&tab==="assignments"&&<section className="admin-panel">
    <h2>Post an assignment</h2><p className="muted">Choose a section to target the assignment, or leave it for all sections. Students only see assignments for their section.</p>
    <form className="admin-form" onSubmit={publish}>
     <label>Assignment title<input value={title} onChange={e=>TITLE(e.target.value)} required/></label>
     <label>Subject<select value={subject} onChange={e=>SUBJECT(e.target.value)}><option value="">All subjects</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
     <fieldset className="subject-assignment"><legend>Publish to section(s)</legend><p className="muted">Select every section that should receive this assignment.</p>{(["A","B","C"] as const).map(section=><label key={section}><input type="checkbox" checked={selectedSections.includes(section)} onChange={e=>SELECTED_SECTIONS(old=>e.target.checked?[...old,section]:old.filter(x=>x!==section))}/>Section {section}</label>)}{selectedSections.length===0&&<small className="form-error">Select at least one section to publish.</small>}</fieldset><label>Submission deadline<input type="datetime-local" value={due} onChange={e=>DUE(e.target.value)} required/></label>
     <label>Instructions for students<textarea rows={4} value={description} onChange={e=>DESC(e.target.value)} placeholder="Describe what students need to complete."/></label>
     <button className="primary" type="submit" disabled={saving||selectedSections.length===0}>{saving?"Publishing…":"Publish assignment"}</button>
    </form>
   </section>}
   {admin&&tab==="suggestions"&&<section className="admin-panel">
    <h2>Student feedback</h2>{suggestions.map(s=><article className="suggestion-card" key={s.id}><b>{s.name||"Anonymous"}</b><small>{s.email||"No email provided"}</small><p>{s.message}</p></article>)}{suggestions.length===0&&<p className="muted">No feedback received yet.</p>}
   </section>}
  </>}
 </main>;
 return null;
}
