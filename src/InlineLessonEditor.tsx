import {useEffect,useState} from "react";
import {Pencil,Save,X} from "lucide-react";
import {supabase} from "./lib";

type Lesson={id:string;subject_id:string;title:string;summary?:string|null;content_md?:string|null;is_published?:boolean;[key:string]:any};
type Props={lesson:Lesson;onSaved:(lesson:Lesson)=>void};

export default function InlineLessonEditor({lesson,onSaved}:Props){
 const [canEdit,SET_CAN_EDIT]=useState(false),[open,SET_OPEN]=useState(false);
 const [title,TITLE]=useState(lesson.title),[summary,SUMMARY]=useState(lesson.summary||""),[content,CONTENT]=useState(lesson.content_md||""),[published,PUBLISHED]=useState(!!lesson.is_published);
 const [saving,SAVING]=useState(false),[status,STATUS]=useState("");
 useEffect(()=>{TITLE(lesson.title);SUMMARY(lesson.summary||"");CONTENT(lesson.content_md||"");PUBLISHED(!!lesson.is_published)},[lesson.id,lesson.title,lesson.summary,lesson.content_md,lesson.is_published]);
 useEffect(()=>{
  const client=supabase;
  if(!client){SET_CAN_EDIT(false);return}
  let live=true;
  const checkAccess=async()=>{
   const {data:{user}}=await client.auth.getUser();
   if(!user){if(live)SET_CAN_EDIT(false);return}
   const [admin,teacher]=await Promise.all([
    client.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle(),
    client.from("teacher_subjects").select("subject_id").eq("user_id",user.id).eq("subject_id",lesson.subject_id).maybeSingle()
   ]);
   if(live)SET_CAN_EDIT(!!admin.data||!!teacher.data);
  };
  void checkAccess().catch(()=>{if(live)SET_CAN_EDIT(false)});
  const {data:{subscription}}=client.auth.onAuthStateChange(event=>{
   if(event==="SIGNED_OUT"){SET_CAN_EDIT(false);SET_OPEN(false)}
   else if(event==="SIGNED_IN"||event==="TOKEN_REFRESHED")window.setTimeout(()=>{void checkAccess().catch(()=>{if(live)SET_CAN_EDIT(false)})},0);
  });
  return()=>{live=false;subscription.unsubscribe()};
 },[lesson.subject_id]);
 const save=async(event:React.FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const client=supabase;
  if(!client||!canEdit||saving)return;
  SAVING(true);STATUS("");
  const {data,error}=await client.from("lessons").update({title,summary:summary||null,content_md:content,is_published:published,updated_at:new Date().toISOString()}).eq("id",lesson.id).select("*").maybeSingle();
  if(error)STATUS("Could not save: "+error.message);
  else if(!data)STATUS("Nothing was saved. Check your editing access and try again.");
  else{onSaved(data);STATUS("Changes saved.");SET_OPEN(false);}
  SAVING(false);
 };
 if(!canEdit)return null;
 return <section className="lesson-inline-edit"><div className="lesson-inline-edit-head"><p>Teacher/admin controls for this lesson</p><button type="button" className="secondary" onClick={()=>{if(open){SET_OPEN(false);TITLE(lesson.title);SUMMARY(lesson.summary||"");CONTENT(lesson.content_md||"");PUBLISHED(!!lesson.is_published);STATUS("");}else{TITLE(lesson.title);SUMMARY(lesson.summary||"");CONTENT(lesson.content_md||"");PUBLISHED(!!lesson.is_published);SET_OPEN(true);STATUS("");}}}>{open?<><X size={15}/> Close editor</>:<><Pencil size={15}/> Edit notes</>}</button></div>{open&&<form onSubmit={save}><label>Lesson title<input value={title} onChange={e=>TITLE(e.target.value)} required/></label><label>Short description<textarea rows={2} value={summary} onChange={e=>SUMMARY(e.target.value)}/></label><label>Study material<textarea rows={16} value={content} onChange={e=>CONTENT(e.target.value)} placeholder="Headings, lists, tables and diagrams in Markdown are supported."/></label><label className="inline-publish"><input type="checkbox" checked={published} onChange={e=>PUBLISHED(e.target.checked)}/> Visible to students</label><div className="inline-actions"><button className="primary" type="submit" disabled={saving}><Save size={15}/>{saving?"Saving…":"Save notes"}</button>{status&&<p className={"inline-status "+(status.startsWith("Could not")||status.startsWith("Nothing")?"error":"")}>{status}</p>}</div></form>}</section>;
}
