import React,{useEffect,useMemo,useRef,useState} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import mermaid from "mermaid";
import {BookOpen,GraduationCap,Search,ChevronRight,ArrowLeft,FlaskConical,Code2,Layers,Menu,X,Home,PanelLeftClose,PanelLeftOpen,Pencil,Save,ImagePlus,Lock,LockOpen} from "lucide-react";
import {supabase} from "./lib";
import RestoredFeatures from "./RestoredFeatures";
type Row={id:string;[key:string]:any};
type Page="home"|"semester"|"subject"|"unit"|"questions"|"practicals"|"practical"|"assignments"|"login"|"admin"|"contact"|"lesson";

type TopicItem={title:string;group:string;content:string;sourceLesson:Row;index:number};
type SyllabusSubtopic={number:string;title:string;children:SyllabusSubtopic[]};
type ProfileGate="checking"|"complete"|"incomplete"|"error";
function promiseTimeout<T>(request:PromiseLike<T>,ms=12000,label="The request timed out. Please retry."):Promise<T>{
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error(label)),ms);
  Promise.resolve(request).then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)});
 });
}
let mermaidSequence=0;
function MermaidDiagram({chart}:{chart:string}){const [svg,SET_SVG]=useState("");const [failure,SET_FAILURE]=useState("");useEffect(()=>{let cancelled=false;mermaid.initialize({startOnLoad:false,theme:"dark",securityLevel:"strict"});void mermaid.render("studyhub-mermaid-"+(++mermaidSequence),chart).then(({svg})=>{if(!cancelled)SET_SVG(svg)}).catch(()=>{if(!cancelled)SET_FAILURE("This diagram could not be rendered.")});return()=>{cancelled=true}},[chart]);return failure?<pre className="diagram-fallback">{chart}</pre>:svg?<div className="lesson-diagram" role="img" aria-label="Flowchart" dangerouslySetInnerHTML={{__html:svg}}/>:<p className="diagram-loading">Rendering diagram…</p>}
const lessonMarkdownComponents={img:({src,alt,title}:any)=>{const settings=Object.fromEntries((title||"").split(";").map((part:string)=>part.split("=")));const width=/^(40|60|80|100)%$/.test(settings.width)?settings.width:"100%";const align=["left","center","right"].includes(settings.align)?settings.align:"center";return <figure className="lesson-image-figure" style={{textAlign:align as any}}><img src={src} alt={alt||""} style={{width,maxWidth:"100%",height:"auto",display:"block",margin:align==="left"?"0 auto 0 0":align==="right"?"0 0 0 auto":"0 auto"}}/>{alt&&<figcaption>{alt}</figcaption>}</figure>},pre:({children}:any)=>{const child=React.Children.toArray(children).find(React.isValidElement) as React.ReactElement<any>|undefined;if(child?.props?.className?.includes("language-mermaid"))return <MermaidDiagram chart={String(child.props.children).replace(/\n$/,"")}/>;return <pre>{children}</pre>},code:({className,children,...props}:any)=><code className={className} {...props}>{children}</code>};
function extractSyllabusSubtopics(content:string):SyllabusSubtopic[]{
 const roots:SyllabusSubtopic[]=[];
 const byNumber=new Map<string,SyllabusSubtopic>();
 const seen=new Set<string>();
 for(const line of content.split(/\r?\n/)){
  const numbered=line.match(/^\s*(?:#{1,6}\s+|[-*]\s+)?((?:\d+\.)+\d+)\.?\s+(.+?)\s*$/);
  const markdownHeading=line.match(/^\s*(#{2,6})\s+(.+?)\s*$/);
  let number="",title="";
  if(numbered){number=numbered[1];title=numbered[2].replace(/\s+#*$/,"").trim();}
  else if(markdownHeading){title=markdownHeading[2].replace(/^((?:\d+\.)+\d+)\s*/,"").trim();}
  if(!title)continue;
  const key=number||"heading:"+title.toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);
  const node:SyllabusSubtopic={number,title,children:[]};
  if(number){
   const parts=number.split(".");
   let parent:SyllabusSubtopic|undefined;
   for(let n=parts.length-1;n>1;n--){
    parent=byNumber.get(parts.slice(0,n).join("."));
    if(parent)break;
   }
   if(parent)parent.children.push(node);else roots.push(node);
   byNumber.set(number,node);
  }else roots.push(node);
 }
 return roots;
}

function SyllabusSubtopicButtons({items,onSelect,level=0}:{items:SyllabusSubtopic[];onSelect:(title:string)=>void;level?:number}){
 return <>{items.map((item,index)=><React.Fragment key={item.number||item.title+"-"+index}>
  <button className={"topic-subtopic-item"+(level>0?" nested":"")} style={{paddingLeft:`${18+level*18}px`}} title={(item.number?item.number+" ":"")+item.title} onClick={()=>onSelect(item.title)}>
   <span className="topic-subtopic-number">{item.number}</span><span>{item.title}</span>
  </button>
  {item.children.length>0&&<SyllabusSubtopicButtons items={item.children} onSelect={onSelect} level={level+1}/>}
 </React.Fragment>)}</>;
}

function scrollToSyllabusSubtopic(title:string){
 const normalize=(value:string)=>value.replace(/^\s*(?:\d+\.)+\d+\s*/,"").replace(/\s+/g," ").trim().toLowerCase();
 const target=Array.from(document.querySelectorAll(".topic-content .markdown h1,.topic-content .markdown h2,.topic-content .markdown h3,.topic-content .markdown h4,.topic-content .markdown li"))
  .find(node=>normalize(node.textContent||"")===normalize(title));
 target?.scrollIntoView({behavior:"smooth",block:"start"});
}
function buildTopics(unit:Row, unitLessons:Row[]):TopicItem[]{
 // A lesson is one parent topic. Keep its complete Markdown on a single page;
 // headings inside that Markdown remain subtopics, never separate lesson pages.
 return unitLessons
  .filter(lesson=>lesson.is_published!==false)
  .sort((a,b)=>(a.display_order??0)-(b.display_order??0))
  .map((lesson,index)=>({
   title:String(lesson.title||"Untitled topic"),
   group:unit.title,
   content:String(lesson.content_md||""),
   sourceLesson:lesson,
   index
  }));
}
export default function App(){
 const restoredSnapshot=(typeof window!=="undefined"?(window.history.state?.bcaStudyHub?window.history.state.snapshot:(()=>{try{return JSON.parse(window.sessionStorage.getItem("bcaStudyHubSnapshot")||"null")}catch{return null}})()):null) as any;
 const [semesters,S]=useState<Row[]>([]),[subjects,J]=useState<Row[]>([]),[units,U]=useState<Row[]>([]),[lessons,L]=useState<Row[]>([]),[practicals,P]=useState<Row[]>([]),[questions,I]=useState<Row[]>([]);
 const [activePracticalId,SET_ACTIVE_PRACTICAL_ID]=useState<string|null>(null);
 const [activeSemester,AS]=useState<Row|null>(restoredSnapshot?.activeSemester||null),[subject,A]=useState<Row|null>(restoredSnapshot?.subject||null),[activeUnit,AU]=useState<Row|null>(restoredSnapshot?.activeUnit||null),[lesson,B]=useState<Row|null>(null),[activeTopicIndex,ATI]=useState<number>(restoredSnapshot?.activeTopicIndex||0);
 const [page,PG]=useState<Page>(restoredSnapshot?.page||"home"),[tab,T]=useState(restoredSnapshot?.tab||"units"),[query,Q]=useState(""),[loading,G]=useState(true),[error,E]=useState(""),[sidebarOpen,SO]=useState(true),[mobileNav,MN]=useState(false);
 const [homeOpenSection,SET_HOME_OPEN_SECTION]=useState<"theory"|"practicals"|"semester3"|null>(null);
 const [isSignedIn,SET_SIGNED_IN]=useState(false);
 const [authReady,SET_AUTH_READY]=useState(false);
 const [profileGate,SET_PROFILE_GATE]=useState<ProfileGate>("checking");
 const [profileGateError,SET_PROFILE_GATE_ERROR]=useState("");
 const [profileCheckAttempt,SET_PROFILE_CHECK_ATTEMPT]=useState(0);
 const [topicTab,SET_TOPIC_TAB]=useState<"official"|"personal">("official");
 const [personalNote,SET_PERSONAL_NOTE]=useState("");
 const [noteStatus,SET_NOTE_STATUS]=useState("");
 const [noteLoading,SET_NOTE_LOADING]=useState(false);
 const [noteReadyKey,SET_NOTE_READY_KEY]=useState("");
 const [noteDirty,SET_NOTE_DIRTY]=useState(false);
 const [isAdmin,SET_IS_ADMIN]=useState(false);
 const [teacherSubjectIds,SET_TEACHER_SUBJECTS]=useState<string[]>([]);
 const [editingOfficial,SET_EDITING_OFFICIAL]=useState(false);
 const [officialDraft,SET_OFFICIAL_DRAFT]=useState({title:"",summary:"",content_md:""});
 const [officialSaving,SET_OFFICIAL_SAVING]=useState(false);
 const [officialEditStatus,SET_OFFICIAL_EDIT_STATUS]=useState("");
 const [editingPractical,SET_EDITING_PRACTICAL]=useState(false);
 const [practicalDraft,SET_PRACTICAL_DRAFT]=useState({title:"",objective:"",platform:"Python",instructions_md:"",code:"",expected_output:""});
 const [practicalSaving,SET_PRACTICAL_SAVING]=useState(false);
 const [practicalEditStatus,SET_PRACTICAL_EDIT_STATUS]=useState("");
 const [officialImageCaption,SET_OFFICIAL_IMAGE_CAPTION]=useState("");
 const [officialImageBusy,SET_OFFICIAL_IMAGE_BUSY]=useState(false);
 const officialNotesRef=useRef<HTMLTextAreaElement|null>(null);
 const officialImageSelection=useRef({start:0,end:0});
 const [lockNotice,SET_LOCK_NOTICE]=useState("");
 useEffect(()=>{
  if(!supabase){SET_SIGNED_IN(false);SET_AUTH_READY(true);SET_PROFILE_GATE("error");SET_PROFILE_GATE_ERROR("Supabase is not configured for this website.");return}
  let live=true;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   SET_SIGNED_IN(!!session);SET_AUTH_READY(true);
   if(event==="SIGNED_IN"&&session){SET_PROFILE_GATE("checking");SET_PROFILE_GATE_ERROR("");SET_PROFILE_CHECK_ATTEMPT(v=>v+1)}
   if(event==="SIGNED_OUT"){SET_PROFILE_GATE("incomplete");SET_PROFILE_GATE_ERROR("")}
  });
  const syncSession=async()=>{
   try{
    const {data,error}=await promiseTimeout(supabase!.auth.getSession(),12000,"Sign-in check took too long. Retry to continue.");
    if(error)throw error;
    if(!live)return;
    SET_AUTH_READY(true);SET_SIGNED_IN(!!data.session);
    if(data.session){SET_PROFILE_GATE("checking");SET_PROFILE_GATE_ERROR("");SET_PROFILE_CHECK_ATTEMPT(v=>v+1)}
    else{SET_PROFILE_GATE("incomplete");SET_PROFILE_GATE_ERROR("")}
   }catch(error){if(live){SET_AUTH_READY(true);SET_PROFILE_GATE("error");SET_PROFILE_GATE_ERROR(error instanceof Error?error.message:"Could not verify your sign-in. Please retry.")}}
  };
  const onVisibilityChange=()=>{if(document.visibilityState==="visible")void syncSession()};
  void syncSession();
  document.addEventListener("visibilitychange",onVisibilityChange);
  return()=>{live=false;subscription.unsubscribe();document.removeEventListener("visibilitychange",onVisibilityChange)};
 },[]);
 useEffect(()=>{
  if(!authReady)return;
  if(!supabase||!isSignedIn){SET_PROFILE_GATE("incomplete");SET_PROFILE_GATE_ERROR("");SET_IS_ADMIN(false);SET_TEACHER_SUBJECTS([]);return}
  let live=true;SET_PROFILE_GATE("checking");SET_PROFILE_GATE_ERROR("");
  async function verifyProfile(){
   try{
    const {data:{user},error:userError}=await promiseTimeout(supabase!.auth.getUser(),12000,"Account verification timed out. Check your connection and retry.");
    if(userError)throw userError;
    if(!user){if(live){SET_SIGNED_IN(false);SET_PROFILE_GATE("incomplete")}return}
    const [profileResult,adminResult]=await promiseTimeout(Promise.all([
     supabase!.from("study_hub_profiles").select("full_name,phone,student_id,semester,section,account_type").eq("user_id",user.id).maybeSingle(),
     supabase!.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle()
    ]),12000,"Your account details are taking too long to load. Retry to continue.");
    if(profileResult.error)throw profileResult.error;
    if(adminResult.error)throw adminResult.error;
    if(!live)return;
    const profile=profileResult.data,admin=adminResult.data;
    const validPhone=/^\d{10}$/.test((profile?.phone||"").trim());
    const teacherComplete=profile?.account_type==="teacher"&&!!profile?.full_name?.trim()&&validPhone;
    const studentComplete=!!profile?.full_name?.trim()&&validPhone&&!!profile?.student_id?.trim()&&!!profile?.semester?.trim()&&["A","B","C"].includes((profile?.section||"").toUpperCase());
    SET_IS_ADMIN(!!admin);SET_PROFILE_GATE(!!admin||teacherComplete||studentComplete?"complete":"incomplete");
   }catch(error){if(live){SET_PROFILE_GATE("error");SET_PROFILE_GATE_ERROR(error instanceof Error?error.message:"Could not load your account details. Please retry.")}}
  }
  void verifyProfile();return()=>{live=false};
 },[authReady,isSignedIn,profileCheckAttempt]);
 useEffect(()=>{let live=true;async function loadRoles(){if(!supabase||!isSignedIn){SET_IS_ADMIN(false);SET_TEACHER_SUBJECTS([]);return}const {data:{user},error}=await supabase.auth.getUser();if(error||!user){if(live){SET_IS_ADMIN(false);SET_TEACHER_SUBJECTS([])}return}const [{data:admin},{data:teacherSubjects}]=await Promise.all([supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle(),supabase.from("teacher_subjects").select("subject_id").eq("user_id",user.id)]);if(live){SET_IS_ADMIN(!!admin);SET_TEACHER_SUBJECTS((teacherSubjects||[]).map((x:any)=>x.subject_id))}}void loadRoles();return()=>{live=false}},[isSignedIn]);
 const historyKey=(s:any)=>[s?.page||"home",s?.activeSemester?.id||"",s?.subject?.id||"",s?.activeUnit?.id||"",s?.tab||"units",s?.activeTopicIndex??0].join("|");
 const skipHistoryPush=useRef(false);
 const lastHistoryKey=useRef("");
 const currentSubjectId=useRef<string|null>(null);
 const snapshot=()=>({page,activeSemester,subject,activeUnit,tab,activeTopicIndex});
 useEffect(()=>{
  const initial=snapshot();const key=historyKey(initial);try{window.sessionStorage.setItem("bcaStudyHubSnapshot",JSON.stringify(initial))}catch{}
  if(!window.history.state?.bcaStudyHub){window.history.replaceState({bcaStudyHub:true,snapshot:initial},"",window.location.href);}
  lastHistoryKey.current=key;
 },[]);
 useEffect(()=>{
  const current=snapshot();const key=historyKey(current);try{window.sessionStorage.setItem("bcaStudyHubSnapshot",JSON.stringify(current))}catch{}
  if(skipHistoryPush.current){skipHistoryPush.current=false;lastHistoryKey.current=key;return;}
  if(lastHistoryKey.current!==key){
   window.history.pushState({bcaStudyHub:true,snapshot:current},"",window.location.href);
   lastHistoryKey.current=key;
  }
 },[page,activeSemester?.id,subject?.id,activeUnit?.id,tab,activeTopicIndex]);
 useEffect(()=>{
  const onPopState=(event:PopStateEvent)=>{
   const saved=event.state?.bcaStudyHub?event.state.snapshot:null;
   if(!saved){skipHistoryPush.current=true;PG("home");AS(null);A(null);AU(null);B(null);T("units");ATI(0);return;}
   skipHistoryPush.current=true;lastHistoryKey.current=historyKey(saved);
   const subjectChanged=(saved.subject?.id||null)!==(currentSubjectId.current||null);
   PG(saved.page||"home");AS(saved.activeSemester||null);A(saved.subject||null);AU(saved.activeUnit||null);T(saved.tab||"units");ATI(saved.activeTopicIndex||0);B(null);
   if(subjectChanged&&saved.subject&&supabase){
    G(true);E("");
    Promise.all([
     supabase.from("units").select("*").eq("subject_id",saved.subject.id).order("display_order"),
     supabase.from("lessons").select("*").eq("subject_id",saved.subject.id).eq("is_published",true).order("display_order"),
     supabase.from("practicals").select("*").eq("subject_id",saved.subject.id).eq("is_published",true).order("display_order")
    ]).then(([u,l,p])=>{U(u.data||[]);L(l.data||[]);P(p.data||[]);SET_ACTIVE_PRACTICAL_ID(p.data?.[0]?.id||null);E(u.error?.message||l.error?.message||p.error?.message||"");G(false)});
   }
  };
  window.addEventListener("popstate",onPopState);return()=>window.removeEventListener("popstate",onPopState);
 },[]);
 useEffect(()=>{currentSubjectId.current=subject?.id||null},[subject?.id]);
 useEffect(()=>{const media=window.matchMedia("(max-width: 850px)");const sync=()=>SO(!media.matches);sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync)},[]);
 async function restoreSubject(subjectId:string){
  if(!supabase)return;
  G(true);E("");
  const [u,l,p]=await Promise.all([
   supabase.from("units").select("*").eq("subject_id",subjectId).order("display_order"),
   supabase.from("lessons").select("*").eq("subject_id",subjectId).eq("is_published",true).order("display_order"),
   supabase.from("practicals").select("*").eq("subject_id",subjectId).eq("is_published",true).order("display_order")
  ]);
  U(u.data||[]);L(l.data||[]);P(p.data||[]);E(u.error?.message||l.error?.message||p.error?.message||"");G(false);
 }
 useEffect(()=>{if(restoredSnapshot?.subject?.id)void restoreSubject(restoredSnapshot.subject.id)},[]);
 useEffect(()=>{void home()},[isSignedIn]);
 async function home(){if(!supabase){E("Supabase environment variables are missing.");G(false);return}G(true);const [a,b,q]=await Promise.all([supabase.from("semesters").select("*").order("semester_number"),supabase.from("subjects").select("*").order("display_order"),supabase.from("important_questions").select("*").order("display_order")]);if(a.error||b.error||q.error)E(a.error?.message||b.error?.message||q.error?.message||"Unable to load");else{S(a.data||[]);J(b.data||[]);I(q.data||[])}G(false)}
 async function openSubject(s:Row){if(!supabase)return;AS(semesters.find(sem=>sem.id===s.semester_id)||null);A(s);B(null);AU(null);ATI(0);T(s.subject_type==="lab"?"practicals":"units");PG("subject");G(true);E("");const [u,l,p]=await Promise.all([supabase.from("units").select("*").eq("subject_id",s.id).order("display_order"),supabase.from("lessons").select("*").eq("subject_id",s.id).eq("is_published",true).order("display_order"),supabase.from("practicals").select("*").eq("subject_id",s.id).eq("is_published",true).order("display_order")]);U(u.data||[]);L(l.data||[]);P(p.data||[]);SET_ACTIVE_PRACTICAL_ID(p.data?.[0]?.id||null);E(u.error?.message||l.error?.message||p.error?.message||"");G(false)}
 function openSemester(s:Row){AS(s);PG("semester");Q("")}
 function openPracticals(){PG("practicals");A(null);B(null);Q("")}
 const filtered=useMemo(()=>subjects.filter(s=>(s.name+" "+s.code).toLowerCase().includes(query.toLowerCase())),[subjects,query]);
 const semesterSubjects=activeSemester?filtered.filter(s=>s.semester_id===activeSemester.id):[];
 const practicalSubjects=filtered.filter(s=>s.subject_type==="lab"||practicals.length>0);
 const semester4=semesters.find(s=>Number(s.semester_number)===4)||null;
 const semester3=semesters.find(s=>Number(s.semester_number)===3)||null;
 const semester4Subjects=semester4?filtered.filter(s=>s.semester_id===semester4.id):[];
 const semester4Theory=semester4Subjects.filter(s=>s.subject_type!=="lab");
 const semester4Practicals=semester4Subjects.filter(s=>s.subject_type==="lab");
 const semester3Subjects=semester3?filtered.filter(s=>s.semester_id===semester3.id):[];
 const back=()=>{if(page==="practical"){SET_EDITING_PRACTICAL(false);PG("subject");return}if(page==="questions"){PG("unit");return}if(page==="unit"||page==="lesson"){B(null);AU(null);PG("subject");return}if(page==="subject"){A(null);B(null);AU(null);PG(activeSemester?"semester":"home");return}if(page==="semester"||page==="practicals"){PG("home");AS(null);return}PG("home")};
 const chooseUnit=(u:Row)=>{AU(u);const first=lessons.filter(l=>l.unit_id===u.id)[0];B(first||null);ATI(0);PG("unit");SO(!window.matchMedia("(max-width: 850px)").matches);window.scrollTo({top:0,behavior:"smooth"})};
 const unitLessons=activeUnit?lessons.filter(l=>l.unit_id===activeUnit.id):[];const topicItems=activeUnit?buildTopics(activeUnit,unitLessons):[];const activeTopic=topicItems[activeTopicIndex]||null;const subjectQuestions=questions.filter(q=>q.subject_id===subject?.id);const unitQuestions=questions.filter(q=>q.subject_id===subject?.id&&q.unit_id===activeUnit?.id).sort((a,b)=>(Number(a.marks)||0)-(Number(b.marks)||0)||(Number(a.display_order)||0)-(Number(b.display_order)||0));const sampleQuestionGroups=[2,5,10].map(marks=>({marks,items:unitQuestions.filter(q=>Number(q.marks)===marks)}));const canEditActiveLesson=!!activeTopic&&(isAdmin||!!subject&&teacherSubjectIds.includes(subject.id));useEffect(()=>{SET_EDITING_OFFICIAL(false);SET_OFFICIAL_EDIT_STATUS("");},[activeTopic?.sourceLesson.id]);
 useEffect(()=>{window.scrollTo({top:0,left:0,behavior:"instant"});},[page,activeSemester?.id,subject?.id,activeUnit?.id]);
 const topicKeyPart=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const activeTopicKey=activeTopic?[topicKeyPart(activeTopic.group)+"--"+topicKeyPart(activeTopic.title)]:[""];
 const noteScopeKey=activeTopic&&subject&&activeUnit?subject.id+"|"+activeUnit.id+"|"+activeTopic.sourceLesson.id+"|"+activeTopicKey[0]:"";
 useEffect(()=>{
  let cancelled=false;
  if(!supabase||!isSignedIn||!activeTopic||!subject||!activeUnit||!noteScopeKey){
   SET_PERSONAL_NOTE("");SET_NOTE_READY_KEY("");SET_NOTE_DIRTY(false);SET_NOTE_STATUS("");SET_NOTE_LOADING(false);
   return;
  }
  const client=supabase;
  SET_NOTE_LOADING(true);SET_NOTE_STATUS("");SET_NOTE_READY_KEY("");SET_NOTE_DIRTY(false);
  client.from("student_topic_notes").select("content")
   .eq("lesson_id",activeTopic.sourceLesson.id).eq("topic_key",activeTopicKey[0]).maybeSingle()
   .then(({data,error})=>{
    if(cancelled)return;
    if(error){SET_NOTE_STATUS("Could not load your notes: "+error.message);SET_PERSONAL_NOTE("");}
    else{SET_PERSONAL_NOTE(data?.content||"");SET_NOTE_STATUS("All changes saved");}
    SET_NOTE_READY_KEY(noteScopeKey);SET_NOTE_LOADING(false);
   });
  return()=>{cancelled=true};
 },[isSignedIn,noteScopeKey]);
 useEffect(()=>{
  if(!supabase||!isSignedIn||!activeTopic||!subject||!activeUnit||!noteDirty||noteReadyKey!==noteScopeKey||!noteScopeKey)return;
  const client=supabase;
  const contentToSave=personalNote;
  const timer=window.setTimeout(async()=>{
   SET_NOTE_STATUS("Saving…");
   const {data:{user},error:userError}=await client.auth.getUser();
   if(userError||!user){SET_NOTE_STATUS("Please sign in again to save.");return;}
   const {error}=await client.from("student_topic_notes").upsert({
    user_id:user.id,subject_id:subject.id,unit_id:activeUnit.id,
    lesson_id:activeTopic.sourceLesson.id,topic_key:activeTopicKey[0],
    topic_title:activeTopic.title,content:contentToSave,updated_at:new Date().toISOString()
   },{onConflict:"user_id,lesson_id,topic_key"});
   if(error)SET_NOTE_STATUS("Save failed: "+error.message);
   else if(personalNote===contentToSave){SET_NOTE_DIRTY(false);SET_NOTE_STATUS("All changes saved");}
   else SET_NOTE_STATUS("Changes pending…");
  },700);
  return()=>window.clearTimeout(timer);
 },[personalNote,noteDirty,noteReadyKey,noteScopeKey,isSignedIn,activeTopic?.title,activeTopic?.sourceLesson.id,subject?.id,activeUnit?.id]);

 async function saveOfficialLesson(e:any){e.preventDefault();if(!supabase||!activeTopic||!subject||!canEditActiveLesson)return;SET_OFFICIAL_SAVING(true);SET_OFFICIAL_EDIT_STATUS("Saving…");const updatedAt=new Date().toISOString();const summary=officialDraft.summary.trim()||null;const {error}=await supabase.from("lessons").update({title:officialDraft.title.trim(),summary,content_md:officialDraft.content_md,updated_at:updatedAt}).eq("id",activeTopic.sourceLesson.id).eq("subject_id",subject.id);if(error){SET_OFFICIAL_EDIT_STATUS("Save failed: "+error.message);SET_OFFICIAL_SAVING(false);return;}L(rows=>rows.map(row=>row.id===activeTopic.sourceLesson.id?{...row,title:officialDraft.title.trim(),summary,content_md:officialDraft.content_md,updated_at:updatedAt}:row));SET_OFFICIAL_EDIT_STATUS("Notes saved.");SET_EDITING_OFFICIAL(false);SET_OFFICIAL_SAVING(false);}

 async function savePractical(e:any,practical:Row){
  e.preventDefault();
  if(!supabase||!subject||( !(isAdmin||teacherSubjectIds.includes(subject.id)) ))return;
  SET_PRACTICAL_SAVING(true);SET_PRACTICAL_EDIT_STATUS("Saving practical…");
  const payload={title:practicalDraft.title.trim(),objective:practicalDraft.objective.trim(),platform:practicalDraft.platform.trim()||"Python",instructions_md:practicalDraft.instructions_md,code:practicalDraft.code,expected_output:practicalDraft.expected_output};
  const {error}=await supabase.from("practicals").update(payload).eq("id",practical.id).eq("subject_id",subject.id);
  if(error){SET_PRACTICAL_EDIT_STATUS("Save failed: "+error.message);SET_PRACTICAL_SAVING(false);return;}
  P(rows=>rows.map(row=>row.id===practical.id?{...row,...payload}:row));
  SET_PRACTICAL_EDIT_STATUS("Practical updated successfully.");
  SET_EDITING_PRACTICAL(false);SET_PRACTICAL_SAVING(false);
 }
 async function setContentLock(table:"semesters"|"subjects"|"units",id:string,isLocked:boolean){if(!supabase||!isAdmin)return;SET_LOCK_NOTICE("Saving…");const {error}=await supabase.from(table).update({is_locked:!isLocked}).eq("id",id);if(error){SET_LOCK_NOTICE("Could not update lock: "+error.message);return;}const update=(row:Row)=>row.id===id?{...row,is_locked:!isLocked}:row;if(table==="semesters"){S(rows=>rows.map(update));AS(current=>current?.id===id?update(current):current)}if(table==="subjects"){J(rows=>rows.map(update));A(current=>current?.id===id?update(current):current)}if(table==="units")U(rows=>rows.map(update));SET_LOCK_NOTICE(isLocked?"Content unlocked for students.":"Content locked for students.");}
 async function uploadOfficialImage(file:File){if(!supabase||!activeTopic||!subject||!canEditActiveLesson)return;if(!file.type.startsWith("image/")){SET_OFFICIAL_EDIT_STATUS("Choose an image file.");return;}if(file.size>8*1024*1024){SET_OFFICIAL_EDIT_STATUS("Image must be 8 MB or smaller.");return;}const textarea=officialNotesRef.current;if(textarea)officialImageSelection.current={start:textarea.selectionStart,end:textarea.selectionEnd};const {start,end}=officialImageSelection.current;SET_OFFICIAL_IMAGE_BUSY(true);SET_OFFICIAL_EDIT_STATUS("");try{const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");const path=subject.id+"/"+activeTopic.sourceLesson.id+"/"+Date.now()+"-"+safeName;const {error}=await supabase.storage.from("lesson-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});if(error)throw error;const {data}=supabase.storage.from("lesson-media").getPublicUrl(path);const alt=(officialImageCaption.trim()||file.name.replace(/\.[^.]+$/,"")).replace(/[\[\]\n]/g," ").trim()||"Study material image";const markdown="![ "+alt+" ]("+data.publicUrl+" \"width=80%;align=center\")";const current=officialDraft.content_md;const left=current.slice(0,start),right=current.slice(end);const leading=left&&!left.endsWith("\n")?"\n\n":"";const trailing=right&&!right.startsWith("\n")?"\n\n":"";const next=left+leading+markdown+trailing+right;const cursor=(left+leading+markdown).length;officialImageSelection.current={start:cursor,end:cursor};SET_OFFICIAL_DRAFT(old=>({...old,content_md:next}));SET_OFFICIAL_IMAGE_CAPTION("");SET_OFFICIAL_EDIT_STATUS("Image inserted at the cursor. Save notes to publish it.");requestAnimationFrame(()=>{officialNotesRef.current?.focus();officialNotesRef.current?.setSelectionRange(cursor,cursor)});}catch(error){SET_OFFICIAL_EDIT_STATUS(error instanceof Error?error.message:"Image upload failed.");}finally{SET_OFFICIAL_IMAGE_BUSY(false);}}
  if(profileGate!=="complete"){
   const retryAccountCheck=()=>{SET_PROFILE_GATE("checking");SET_PROFILE_GATE_ERROR("");SET_PROFILE_CHECK_ATTEMPT(v=>v+1)};
   const signOutAndRetry=async()=>{await supabase?.auth.signOut();SET_SIGNED_IN(false);SET_PROFILE_GATE("incomplete");SET_PROFILE_GATE_ERROR("")};
   return <div className="shell"><header><button className="brand" onClick={()=>PG("login")}><span className="logo"><GraduationCap/></span><span><b>BCA Study Hub</b><small>Learn · Practise · Excel</small></span></button></header>{profileGate==="checking"?<main className="inner narrow"><section className="auth-card" role="status"><p>Checking your account details…</p><p className="muted">This usually takes a few seconds.</p></section></main>:profileGate==="error"?<main className="inner narrow"><section className="auth-card"><h1>We couldn’t verify your account</h1><p className="form-error" role="alert">{profileGateError}</p><div className="admin-actions"><button className="primary" type="button" onClick={retryAccountCheck}>Retry</button><button className="secondary" type="button" onClick={()=>void signOutAndRetry()}>Sign out</button></div></section></main>:<RestoredFeatures page="login" onHome={()=>PG("login")} onProfileComplete={()=>{SET_PROFILE_GATE("complete");PG("home")}}/>}<footer id="about"><b><GraduationCap/> BCA Study Hub</b><p>A student-made learning resource. Always refer to your official university syllabus and faculty instructions.</p><small>Not affiliated with the university.</small></footer></div>;
  }

  return <div className="shell"><header><button className="brand" onClick={()=>{PG("home");AS(null);A(null);B(null)}}><span className="logo"><GraduationCap/></span><span><b>BCA Study Hub</b><small>Learn · Practise · Excel</small></span></button><nav><button onClick={()=>{PG("home");AS(null);A(null)}}><Home size={16}/> Home</button><button onClick={openPracticals}><FlaskConical size={16}/> Practicals</button><button onClick={()=>PG("assignments")}>Assignments</button><button onClick={()=>PG("contact")}>Contact</button>{isSignedIn?<button onClick={()=>PG("login")}>Account</button>:<button onClick={()=>PG("login")}>Sign in</button>}<button onClick={()=>PG("admin")}>Admin</button><a href="#about">About</a></nav><button className="mobile-menu-btn" onClick={()=>MN(!mobileNav)}>{mobileNav?<X/>:<Menu/>}</button></header>
 {mobileNav&&<div className="mobile-nav"><button onClick={()=>{PG("home");AS(null);A(null);MN(false)}}>Home</button><button onClick={()=>{openPracticals();MN(false)}}>Practical library</button><button onClick={()=>{PG("assignments");MN(false)}}>Assignments</button><button onClick={()=>{PG("contact");MN(false)}}>Contact</button>{isSignedIn?<button onClick={()=>{PG("login");MN(false)}}>Account</button>:<button onClick={()=>{PG("login");MN(false)}}>Sign in</button>}<button onClick={()=>{PG("admin");MN(false)}}>Admin / Teacher</button></div>}
 {page==="home"&&!subject?<main><section className="hero"><span className="eyebrow">YOUR BCA LEARNING SPACE</span><h1>Study smarter.<br/><em>Build your future.</em></h1><p>Organised notes, syllabus topics and practical preparation for your BCA journey — all in one place.</p><div className="stats"><span><BookOpen/> {subjects.length} subjects</span><span><Layers/> {semesters.length} semesters</span></div></section><section className="content home-semester-content"><div className="section-head"><div><span className="eyebrow">SEMESTER 4 · BCA25</span><h2>Choose what you want to study</h2><p>Open a category to view its subjects.</p></div></div>{loading?<p className="loading">Loading your study hub…</p>:error?<p className="error">{error} <button onClick={()=>void home()}>Retry</button></p>:<><div className="home-resource-grid"><button type="button" className={homeOpenSection==="theory"?"home-resource-card active":"home-resource-card"} aria-expanded={homeOpenSection==="theory"} onClick={()=>SET_HOME_OPEN_SECTION(homeOpenSection==="theory"?null:"theory")}><span className="eyebrow">SEMESTER 4</span><span className="home-resource-icon"><BookOpen/></span><h2>Theory</h2><p>{semester4Theory.length} subjects</p><b>{homeOpenSection==="theory"?"Hide subjects":"View subjects"} <ChevronRight/></b></button><button type="button" className={homeOpenSection==="practicals"?"home-resource-card active":"home-resource-card"} aria-expanded={homeOpenSection==="practicals"} onClick={()=>SET_HOME_OPEN_SECTION(homeOpenSection==="practicals"?null:"practicals")}><span className="eyebrow">SEMESTER 4</span><span className="home-resource-icon"><FlaskConical/></span><h2>Practicals</h2><p>{semester4Practicals.length} subjects</p><b>{homeOpenSection==="practicals"?"Hide subjects":"View subjects"} <ChevronRight/></b></button></div>{(homeOpenSection==="theory"||homeOpenSection==="practicals")&&<div className="home-subject-panel"><div className="section-head compact"><div><h3>{homeOpenSection==="theory"?"Semester 4 · Theory subjects":"Semester 4 · Practical subjects"}</h3></div></div><div className="grid">{(homeOpenSection==="theory"?semester4Theory:semester4Practicals).map(s=><div className="subject-lock-row" key={s.id}><button className="subject" onClick={()=>void openSubject(s)}><div className="subject-icon">{s.subject_type==="lab"?<FlaskConical/>:<Code2/>}</div><small>{s.code} · {s.subject_type==="lab"?"PRACTICAL":"THEORY"} · SEM 4</small><h3>{s.name}</h3><p>{s.description||"Open this subject to access its learning resources."}</p><span className="explore">Open subject <ChevronRight/></span></button>{isAdmin&&<button className="content-lock-toggle" type="button" onClick={()=>void setContentLock("subjects",s.id,!!s.is_locked)}>{s.is_locked?<LockOpen size={15}/>:<Lock size={15}/>} {s.is_locked?"Unlock":"Lock"}</button>}</div>)}</div>{(homeOpenSection==="theory"?semester4Theory:semester4Practicals).length===0&&<p className="muted">No subjects are currently listed in this category.</p>}</div>}<div className="home-semester3"><button type="button" className="semester3-toggle" aria-expanded={homeOpenSection==="semester3"} onClick={()=>SET_HOME_OPEN_SECTION(homeOpenSection==="semester3"?null:"semester3")}><span><small>PREVIOUS SEMESTER</small><strong>Semester 3</strong><em>{semester3Subjects.length} subjects</em></span><b>{homeOpenSection==="semester3"?"Hide":"Show"} subjects <ChevronRight/></b></button>{homeOpenSection==="semester3"&&<div className="grid semester3-subject-grid">{semester3Subjects.map(s=><button className="subject" key={s.id} onClick={()=>void openSubject(s)}><div className="subject-icon">{s.subject_type==="lab"?<FlaskConical/>:<Code2/>}</div><small>{s.code} · {s.subject_type==="lab"?"PRACTICAL":"THEORY"} · SEM 3</small><h3>{s.name}</h3><span className="explore">Open subject <ChevronRight/></span></button>)}</div>}</div></>}</section></main>:null}
 {page==="semester"&&!subject&&activeSemester?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> All semesters</button><section className="subject-banner"><span className="eyebrow">COURSE OVERVIEW · SEMESTER {String(activeSemester.semester_number).padStart(2,"0")}</span><h1>{activeSemester.title}</h1><p>Choose a subject to access its units, notes and learning resources.</p></section><div className="section-head compact"><div><h2>Subjects in this semester</h2><p>{semesterSubjects.length} subjects</p></div><label className="search"><Search/><input value={query} onChange={e=>Q(e.target.value)} placeholder="Search subjects..."/></label></div><div className="grid">{isAdmin&&lockNotice&&<p className="admin-notice lock-notice" role="status">{lockNotice}</p>}{semesterSubjects.map(s=><div className="subject-lock-row" key={s.id}><button className="subject" onClick={()=>void openSubject(s)}><div className="subject-icon">{s.subject_type==="lab"?<FlaskConical/>:<Code2/>}</div><small>{s.code} · {s.subject_type==="lab"?"PRACTICAL":"THEORY"} · SEM {activeSemester.semester_number}{s.is_locked?" · LOCKED":""}</small><h4>{s.name}</h4><p>{s.description||"Explore syllabus topics and learning material."}</p><span className="explore">Explore subject <ChevronRight/></span></button>{isAdmin&&<button className="content-lock-toggle" type="button" onClick={()=>void setContentLock("subjects",s.id,!!s.is_locked)}>{s.is_locked?<LockOpen size={15}/>:<Lock size={15}/>} {s.is_locked?"Unlock subject":"Lock subject"}</button>}</div>)}</div></main>:null}
 {page==="practicals"&&!subject?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> Home</button><section className="subject-banner"><span className="eyebrow">HANDS-ON LEARNING</span><h1>Practical library</h1><p>Choose a lab subject to access practical objectives, instructions, code and expected outputs.</p></section><div className="section-head compact"><div><h2>Lab subjects</h2><p>Browse practicals by subject and semester.</p></div><label className="search"><Search/><input value={query} onChange={e=>Q(e.target.value)} placeholder="Search practicals..."/></label></div><div className="semester-lab-groups">{semesters.map(sem=>{const labs=filtered.filter(s=>s.semester_id===sem.id&&s.subject_type==="lab");return labs.length?<section className="semester-lab-group" key={sem.id}><div className="semester-group-heading"><span className="eyebrow">SEMESTER {String(sem.semester_number).padStart(2,"0")}</span><h2>{sem.title}</h2><p>{labs.length} lab subjects</p></div><div className="grid">{labs.map(s=><button className="subject" key={s.id} onClick={()=>void openSubject(s)}><div className="subject-icon"><FlaskConical/></div><small>{s.code} · LAB · SEM {sem.semester_number}</small><h4>{s.name}</h4><p>{s.description||"Open this lab to view its practical exercises."}</p><span className="explore">View practicals <ChevronRight/></span></button>)}</div></section>:null})}</div>{!filtered.some(s=>s.subject_type==="lab")&&<p className="muted">No lab subjects match this search.</p>}</main>:null}
 {page==="subject"&&subject?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> {activeSemester?"Back to semester":"All semesters"}</button><section className="subject-banner"><span className="eyebrow">SEMESTER {activeSemester?.semester_number||"—"} · {subject.code} · {subject.subject_type==="lab"?"PRACTICAL":"THEORY"}</span><h1>{subject.name}</h1><p>{subject.description}</p></section><div className="subject-resource-heading"><h2>{subject.subject_type==="lab"?"Practical workspace":"Units & notes"}</h2></div>{loading?<p className="loading">Loading subject…</p>:error?<p className="error">{error}</p>:subject.subject_type==="lab"?<section className="practical-workspace"><aside className="topic-sidebar practical-sidebar"><div className="sidebar-head"><div><b>PRACTICAL INDEX</b><span>{practicals.length} EXERCISES</span></div></div><div className="practical-nav-list">{practicals.map(p=><button type="button" key={p.id} className={activePracticalId===p.id?"practical-nav-item active":"practical-nav-item"} onClick={()=>{SET_ACTIVE_PRACTICAL_ID(p.id);PG("practical");window.scrollTo({top:0,behavior:"smooth"})}}><span className="practical-nav-number">{String(p.practical_number).padStart(2,"0")}</span><span><b>{p.title}</b><small>Practical {p.practical_number}</small></span><ChevronRight size={15}/></button>)}</div></aside><section className="practical-content"><div className="practical-welcome"><span className="eyebrow">PRACTICAL LEARNING ENVIRONMENT</span><h2>Your practical workspace</h2><p>Select an exercise from the left navigation. Each practical opens on its own page with the objective, explanation, source code and expected output.</p><div className="practical-progress"><span>{practicals.length} practicals available</span><span>{practicals.filter(x=>x.code&&x.expected_output).length} complete code/output sets</span></div></div></section></section>:<section className="unit-dashboard"><div className="unit-dashboard-heading"><div><span className="eyebrow">COURSE CONTENTS</span><h2>Explore course units</h2><p>Select a unit to open its dedicated learning page, topics and syllabus subtopics.</p></div><span className="unit-total">{units.length} UNITS</span></div><div className="unit-card-grid">{isAdmin&&lockNotice&&<p className="admin-notice lock-notice" role="status">{lockNotice}</p>}{units.map(u=>{const count=buildTopics(u,lessons.filter(l=>l.unit_id===u.id)).length;return <div className="unit-lock-row" key={u.id}><button className="unit-dashboard-card" onClick={()=>chooseUnit(u)}><span className="unit-card-kicker">UNIT {String(u.unit_number).padStart(2,"0")}{u.is_locked?" · LOCKED":""}</span><span className="unit-card-icon"><BookOpen/></span><h3>{u.title}</h3><p>{u.description||"Explore the topics and learning material covered in this unit."}</p><span className="unit-card-footer">{count} syllabus {count===1?"topic":"topics"} · {questions.filter(q=>q.subject_id===subject?.id&&q.unit_id===u.id).length} questions <ChevronRight/></span></button>{isAdmin&&<button className="content-lock-toggle" type="button" onClick={()=>void setContentLock("units",u.id,!!u.is_locked)}>{u.is_locked?<LockOpen size={15}/>:<Lock size={15}/>} {u.is_locked?"Unlock unit":"Lock unit"}</button>}</div>})}</div>{units.length===0&&<p className="muted">No units have been added for this subject yet.</p>}</section>}</main>:null}
 {page==="practical"&&subject?.subject_type==="lab"?<main className="inner practical-page"><button className="back" onClick={()=>PG("subject")}><ArrowLeft/> Back to practical index</button><div className="practical-workspace"><aside className={"topic-sidebar practical-sidebar "+(sidebarOpen?"":"collapsed")}><div className="sidebar-head"><div><b>PRACTICAL INDEX</b><span>{practicals.length} EXERCISES</span></div><button type="button" aria-label={sidebarOpen?"Collapse practical navigation":"Expand practical navigation"} onClick={()=>SO(v=>!v)}>{sidebarOpen?<PanelLeftClose/>:<PanelLeftOpen/>}</button></div>{sidebarOpen&&<div className="practical-nav-list">{practicals.map(p=><button type="button" key={p.id} className={activePracticalId===p.id?"practical-nav-item active":"practical-nav-item"} onClick={()=>{SET_ACTIVE_PRACTICAL_ID(p.id);window.scrollTo({top:0,behavior:"smooth"})}}><span className="practical-nav-number">{String(p.practical_number).padStart(2,"0")}</span><span><b>{p.title}</b><small>Practical {p.practical_number}</small></span></button>)}</div>}</aside><section className="practical-content">{(()=>{const p=practicals.find(item=>item.id===activePracticalId);return p?<article className="practical-lesson"><div className="practical-lesson-top"><div><span className="eyebrow">{subject.code} · PRACTICAL {String(p.practical_number).padStart(2,"0")}</span><h1>{p.title}</h1><p>{p.objective}</p></div><div className="practical-header-actions"><span className="practical-language">{p.platform||"Python"}</span>{(isAdmin||teacherSubjectIds.includes(subject.id))&&<button type="button" className="practical-edit-button" onClick={()=>{SET_PRACTICAL_DRAFT({title:p.title||"",objective:p.objective||"",platform:p.platform||"Python",instructions_md:p.instructions_md||"",code:p.code||"",expected_output:p.expected_output||""});SET_PRACTICAL_EDIT_STATUS("");SET_EDITING_PRACTICAL(true);}}> <Pencil size={15}/> Edit practical</button>}</div></div>{editingPractical&&<section className="practical-editor-panel"><div className="practical-editor-heading"><div><span className="eyebrow">CONTENT MANAGEMENT</span><h2>Edit practical {p.practical_number}</h2><p>Changes are saved to the published practical immediately after you select Save.</p></div></div><form className="practical-editor-form" onSubmit={e=>void savePractical(e,p)}><label>Practical title<input value={practicalDraft.title} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,title:e.target.value})} required/></label><label>Objective<textarea rows={3} value={practicalDraft.objective} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,objective:e.target.value})}/></label><label>Platform / language<input value={practicalDraft.platform} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,platform:e.target.value})}/></label><label>Instructions & explanation <small>Markdown supported</small><textarea className="practical-editor-mono" rows={12} value={practicalDraft.instructions_md} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,instructions_md:e.target.value})}/></label><label>Program code<textarea className="practical-editor-mono" rows={16} value={practicalDraft.code} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,code:e.target.value})}/></label><label>Expected output<textarea className="practical-editor-mono" rows={9} value={practicalDraft.expected_output} onChange={e=>SET_PRACTICAL_DRAFT({...practicalDraft,expected_output:e.target.value})}/></label><div className="practical-editor-actions"><button type="submit" className="primary" disabled={practicalSaving}><Save size={15}/>{practicalSaving?"Saving…":"Save changes"}</button><button type="button" className="secondary" disabled={practicalSaving} onClick={()=>{SET_EDITING_PRACTICAL(false);SET_PRACTICAL_EDIT_STATUS("");}}>Cancel</button></div>{practicalEditStatus&&<p className="admin-notice" role="status">{practicalEditStatus}</p>}</form></section>}{subject.code==="BCA25-405P"&&Number(p.practical_number)===8&&<aside className="practical-sample-warning" role="alert"><span className="warning-symbol">!</span><div><strong>Sample project — do not submit as your own</strong><p>This is only a reference example to demonstrate forms, MySQL database integration and PHP sessions. You must create your own original project with a different idea, requirements, database design and implementation. Use this sample to understand the workflow, not as a ready-made submission.</p></div></aside>}<div className="practical-section"><div className="practical-section-heading"><span className="practical-section-icon"><BookOpen size={17}/></span><div><h2>Instructions & explanation</h2><p>Concepts, procedure and execution notes</p></div></div><div className="markdown practical-instructions"><ReactMarkdown remarkPlugins={[remarkGfm]}>{p.instructions_md||"No instructions have been added yet."}</ReactMarkdown></div></div><div className="practical-code-output"><section className="practical-section code-section"><div className="practical-section-heading"><span className="practical-section-icon"><Code2 size={17}/></span><div><h2>Program code</h2><p>{String(p.platform||"Source").split("·")[0].trim()} source code</p></div><button type="button" className="copy-code-button" onClick={()=>{void navigator.clipboard?.writeText(p.code||"")}}>Copy code</button></div><pre className="practical-code-block"><code>{p.code||"Code not available."}</code></pre></section><section className="practical-section output-section"><div className="practical-section-heading"><span className="practical-section-icon"><Layers size={17}/></span><div><h2>Expected output</h2><p>Sample execution result</p></div></div><pre className="practical-output-block"><code>{p.expected_output||"Output not available."}</code></pre></section></div><div className="practical-lesson-footer"><span>{subject.name.toUpperCase()} · PRACTICAL {p.practical_number} OF {practicals.length}</span><div><button type="button" className="secondary" disabled={practicals.findIndex(x=>x.id===p.id)===0} onClick={()=>SET_ACTIVE_PRACTICAL_ID(practicals[practicals.findIndex(x=>x.id===p.id)-1].id)}>Previous</button><button type="button" className="primary" disabled={practicals.findIndex(x=>x.id===p.id)===practicals.length-1} onClick={()=>SET_ACTIVE_PRACTICAL_ID(practicals[practicals.findIndex(x=>x.id===p.id)+1].id)}>Next practical <ChevronRight size={15}/></button></div></div></article>:<div className="choose-topic"><h2>Select a practical</h2><p>Choose an exercise from the left navigation.</p></div>})()}</section></div></main>:null}{page==="unit"&&subject&&activeUnit?<main className="inner unit-page"><button className="back" onClick={back}><ArrowLeft/> Back to {subject.name}</button><section className="subject-banner unit-page-banner"><span className="eyebrow">{subject.code} · UNIT {String(activeUnit.unit_number).padStart(2,"0")}</span><h1>{activeUnit.title}</h1><p>{activeUnit.description||"Work through the syllabus topics and study material for this unit."}</p></section><div className="unit-page-layout"><aside className={"topic-sidebar syllabus-sidebar unit-topic-sidebar "+(sidebarOpen?"":"collapsed")}><div className="sidebar-head"><div><b>UNIT CONTENTS</b><span>{topicItems.length} TOPICS</span></div><button aria-label={sidebarOpen?"Collapse topic sidebar":"Expand topic sidebar"} onClick={()=>SO(v=>!v)}>{sidebarOpen?<PanelLeftClose/>:<PanelLeftOpen/>}</button></div>{sidebarOpen&&<div className="unit-topic-list">{topicItems.map((t,i)=><React.Fragment key={i}>{(i===0||topicItems[i-1].group!==t.group)&&<div className="topic-group-label">{t.group}</div>}<button className={activeTopicIndex===i?"topic-active":""} onClick={()=>{ATI(i);B(t.sourceLesson);window.scrollTo({top:0,behavior:"smooth"})}}><span className="topic-number">{(t.title.match(/^((?:\d+\.)+\d+)/)?.[1]||String(i+1).padStart(2,"0"))}</span><span>{t.title.replace(/^((?:\d+\.)+\d+)\s*/,"")}</span></button>{activeTopicIndex===i&&<div className="topic-subtopic-tree"><SyllabusSubtopicButtons items={extractSyllabusSubtopics(t.content)} onSelect={scrollToSyllabusSubtopic}/></div>}</React.Fragment>)}{topicItems.length===0&&<p className="muted">No published lesson content is available for this unit yet.</p>}<button type="button" className="sidebar-sample-link" onClick={()=>{PG("questions");window.scrollTo({top:0,behavior:"smooth"})}}><span>EXAM PREPARATION</span><b>Sample Questions</b><small>{unitQuestions.length} questions · 2, 5 & 10 marks</small></button></div>}</aside><section className="topic-content">{!activeTopic?<div className="choose-topic"><BookOpen/><h2>{activeUnit.title}</h2><p>Topics for this unit will appear here when lesson content is published.</p></div>:<article className="article"><div className="article-topline"><span className="eyebrow">UNIT {activeUnit.unit_number} · TOPIC {activeTopicIndex+1} OF {topicItems.length}</span><span className="meta">{activeTopic.sourceLesson.estimated_minutes||"—"} min</span></div><h1>{activeTopic.title}</h1><div className="topic-tabs" role="tablist" aria-label="Topic material"><button type="button" role="tab" aria-selected={topicTab==="official"} className={topicTab==="official"?"active":""} onClick={()=>SET_TOPIC_TAB("official")}>Official Notes</button><button type="button" role="tab" aria-selected={topicTab==="personal"} className={topicTab==="personal"?"active":""} onClick={()=>SET_TOPIC_TAB("personal")}>My Notes</button></div>{topicTab==="official"?<>{canEditActiveLesson&&<div className="official-notes-toolbar"><span>{officialEditStatus||"Edit the published notes directly on this page."}</span><button className="secondary" type="button" onClick={()=>{SET_OFFICIAL_DRAFT({title:activeTopic.sourceLesson.title||"",summary:activeTopic.sourceLesson.summary||"",content_md:activeTopic.sourceLesson.content_md||""});SET_OFFICIAL_EDIT_STATUS("");SET_EDITING_OFFICIAL(true);}}><Pencil size={16}/> Edit notes</button></div>}{editingOfficial?<section className="official-notes-editor"><h2>Edit official notes</h2><form className="admin-form" onSubmit={saveOfficialLesson}><label>Lesson title<input value={officialDraft.title} onChange={e=>SET_OFFICIAL_DRAFT({...officialDraft,title:e.target.value})} required/></label><label>Short summary<textarea rows={2} value={officialDraft.summary} onChange={e=>SET_OFFICIAL_DRAFT({...officialDraft,summary:e.target.value})} placeholder="A short introduction shown before the notes."/></label><section className="lesson-image-editor"><h4><ImagePlus size={17}/> Add a photo or diagram</h4><p className="muted">Choose an image file up to 8 MB. It will be added to the notes draft; save the notes to publish it.</p><label>Image caption (optional)<input value={officialImageCaption} onChange={e=>SET_OFFICIAL_IMAGE_CAPTION(e.target.value)} placeholder="Describe the image for students"/></label><label className="image-upload-control">Choose image<input type="file" accept="image/*" disabled={officialImageBusy||officialSaving} onClick={()=>{const el=officialNotesRef.current;if(el)officialImageSelection.current={start:el.selectionStart,end:el.selectionEnd}}} onChange={e=>{const file=e.currentTarget.files?.[0];if(file)void uploadOfficialImage(file);e.currentTarget.value="";}}/></label>{officialImageBusy&&<p role="status">Uploading image…</p>}</section><label>Study notes<textarea ref={officialNotesRef} className="markdown-editor" rows={18} value={officialDraft.content_md} onSelect={e=>{officialImageSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd}}} onBlur={e=>{officialImageSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd}}} onChange={e=>{officialImageSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};SET_OFFICIAL_DRAFT({...officialDraft,content_md:e.target.value})}} required/></label><div className="admin-actions"><button className="primary" type="submit" disabled={officialSaving}><Save size={16}/>{officialSaving?"Saving…":"Save notes"}</button><button className="secondary" type="button" disabled={officialSaving} onClick={()=>{SET_EDITING_OFFICIAL(false);SET_OFFICIAL_EDIT_STATUS("");}}>Cancel</button></div>{officialEditStatus&&<p className="admin-notice" role="status">{officialEditStatus}</p>}</form></section>:<>{activeTopic.content===activeTopic.sourceLesson.content_md&&activeTopic.sourceLesson.summary&&<p className="summary">{activeTopic.sourceLesson.summary}</p>}<div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={lessonMarkdownComponents}>{activeTopic.content}</ReactMarkdown></div></> }<div className="topic-pager"><button disabled={activeTopicIndex<=0} onClick={()=>{ATI(v=>Math.max(0,v-1));B(topicItems[Math.max(0,activeTopicIndex-1)]?.sourceLesson||null)}}><ArrowLeft/> Previous topic</button><button disabled={activeTopicIndex>=topicItems.length-1} onClick={()=>{ATI(v=>Math.min(topicItems.length-1,v+1));B(topicItems[Math.min(topicItems.length-1,activeTopicIndex+1)]?.sourceLesson||null)}}>Next topic <ChevronRight/></button></div></>:<section className="personal-notes-panel"><div className="personal-notes-heading"><div><h2>My Notes</h2><p>Private notes for {activeTopic.title}. Only you can see and edit them.</p></div><span className="note-save-status">{noteStatus||"Ready"}</span></div>{!isSignedIn?<div className="notes-signin"><p>Sign in to create and sync your personal notes across devices.</p><button className="primary" type="button" onClick={()=>PG("login")}>Sign in to write notes</button></div>:noteLoading?<p className="muted">Loading your notes…</p>:<><textarea className="personal-notes-editor" value={personalNote} onChange={e=>{SET_PERSONAL_NOTE(e.target.value);SET_NOTE_DIRTY(true);SET_NOTE_STATUS("Unsaved changes");}} placeholder={"Write your own explanation, examples, reminders or exam points for "+activeTopic.title+"…"} aria-label={"Personal notes for "+activeTopic.title}/><p className="personal-notes-hint">Your notes are private to your account and autosave shortly after you stop typing.</p></>}</section>}</article>}</section></div></main>:null}
 {page==="questions"&&subject&&activeUnit?<main className="inner unit-page sample-questions-page"><button className="back" onClick={()=>PG("unit")}><ArrowLeft/> Back to Unit {activeUnit.unit_number}</button><section className="subject-banner unit-page-banner"><span className="eyebrow">{subject.code} · UNIT {String(activeUnit.unit_number).padStart(2,"0")}</span><h1>Sample Questions</h1><p>Practice questions for {activeUnit.title}, grouped by marks for exam preparation.</p></section><div className="unit-page-layout"><aside className={"topic-sidebar syllabus-sidebar unit-topic-sidebar "+(sidebarOpen?"":"collapsed")}><div className="sidebar-head"><div><b>UNIT CONTENTS</b><span>{topicItems.length} TOPICS</span></div><button aria-label={sidebarOpen?"Collapse topic sidebar":"Expand topic sidebar"} onClick={()=>SO(v=>!v)}>{sidebarOpen?<PanelLeftClose/>:<PanelLeftOpen/>}</button></div>{sidebarOpen&&<><div className="unit-topic-list">{topicItems.map((t,i)=><React.Fragment key={t.sourceLesson.id}>{(i===0||topicItems[i-1].group!==t.group)&&<div className="topic-group-label">{t.group}</div>}<button className="" onClick={()=>{ATI(i);B(t.sourceLesson);PG("unit");window.scrollTo({top:0,behavior:"smooth"})}}><span className="topic-number">{(t.title.match(/^((?:\d+\.)+\d+)/)?.[1]||String(i+1).padStart(2,"0"))}</span><span>{t.title.replace(/^((?:\d+\.)+\d+)\s*/,"")}</span></button></React.Fragment>)}</div><div className="sidebar-sample-link active" aria-current="page"><span>EXAM PREPARATION</span><b>Sample Questions</b><small>{unitQuestions.length} questions</small></div></>}</aside><section className="sample-question-content"><div className="sample-question-heading"><span className="eyebrow">PRACTICE & EXAM PREPARATION</span><h2>Unit {activeUnit.unit_number} · {activeUnit.title}</h2><p>Questions are arranged from short-answer to long-answer format.</p><span className="unit-question-count">{unitQuestions.length} {unitQuestions.length===1?"QUESTION":"QUESTIONS"}</span></div>{sampleQuestionGroups.map(group=><section className="question-mark-group sample-question-group" key={group.marks}><h3>{group.marks}-MARK QUESTIONS <span>{group.items.length}</span></h3>{group.items.length?<div className="question-list">{group.items.map((q,i)=><article className="question-card" key={q.id}><div className="question-meta"><span>QUESTION {i+1}</span><b>{group.marks} marks</b>{q.question_type&&<small>{q.question_type}</small>}</div><h3>{q.question}</h3>{q.model_answer_md&&<details><summary>View model answer</summary><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer_md}</ReactMarkdown></div></details>}</article>)}</div>:<p className="unit-question-empty">No {group.marks}-mark sample questions have been added for this unit yet.</p>}</section>)}</section></div></main>:null}
 {["assignments","login","admin","contact"].includes(page)&&<RestoredFeatures page={page} onHome={()=>PG("home")} onProfileComplete={()=>PG("home")}/>}
 <footer id="about"><b><GraduationCap/> BCA Study Hub</b><p>A student-made learning resource. Always refer to your official university syllabus and faculty instructions.</p><small>Not affiliated with the university.</small><button className="footer-link" onClick={()=>PG("contact")}>Contact / suggestions</button></footer></div>
}