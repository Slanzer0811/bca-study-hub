import React,{useEffect,useMemo,useRef,useState} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {BookOpen,GraduationCap,Search,ChevronRight,ArrowLeft,FlaskConical,Code2,Layers,Menu,X,Home,PanelLeftClose,PanelLeftOpen} from "lucide-react";
import {supabase} from "./lib";
import RestoredFeatures from "./RestoredFeatures";
import InlineLessonEditor from "./InlineLessonEditor";
type Row={id:string;[key:string]:any};
type Page="home"|"semester"|"subject"|"unit"|"practicals"|"assignments"|"login"|"admin"|"contact"|"lesson";

type TopicItem={title:string;group:string;content:string;sourceLesson:Row;index:number};
function buildTopics(unit:Row, unitLessons:Row[]):TopicItem[]{
 const lesson=unitLessons[0]; if(!lesson)return [];
 const md=String(lesson.content_md||"");
 const syllabus=String(unit.description||"");
 const lines=md.split("\n");
 const headings:{level:number;title:string;start:number}[]=[];
 lines.forEach((line,i)=>{const m=line.match(/^(#{1,6})\s+(.+)$/);if(m)headings.push({level:m[1].length,title:m[2].trim(),start:i})});
 const normalize=(value:string)=>value.toLowerCase().replace(/^\d+(?:\.\d+)*[.)]?\s*/,"").replace(/[^a-z0-9]+/g," ").trim();
 const sectionFor=(title:string)=>{
  const target=normalize(title);
  const heading=headings.find(h=>normalize(h.title)===target);
  if(!heading)return "";
  const next=headings.find(h=>h.start>heading.start&&h.level<=heading.level);
  return lines.slice(heading.start+1,next?.start??lines.length).join("\n").trim();
 };
 if(syllabus.includes("||")) {
  const items:TopicItem[]=[];
  syllabus.split("||").map(x=>x.trim()).filter(Boolean).forEach(entry=>{
   const split=entry.indexOf(":");
   const group=(split>=0?entry.slice(0,split):entry).trim();
   const subs=(split>=0?entry.slice(split+1):"").split(";").map(x=>x.trim()).filter(Boolean);
   subs.forEach(title=>{
    const body=sectionFor(title);
    items.push({title,group,content:body||"## "+title+"\n\n**Unit:** "+unit.title+"\n\n**Topic:** "+group+"\n\nDetailed notes for this syllabus subtopic are being prepared.",sourceLesson:lesson,index:items.length});
   });
  });
  return items;
 }
 const excluded=/^(learning outcomes|exam checkpoints|how to prepare this unit|coverage note|official syllabus coverage|unit \d+[:—-])/i;
 const numbered=headings.filter(h=>/^\d+\.\s/.test(h.title));
 const semantic=headings.filter(h=>h.level<=2&&!excluded.test(h.title)&&!/^\d+\.\d+\s/.test(h.title));
 const selected=numbered.length>=2?numbered:semantic.filter(h=>h.title.toLowerCase()!=="essential distinctions");
 if(selected.length>=2)return selected.map((h,i)=>{const next=headings.find(x=>x.start>h.start&&x.level<=h.level);return {title:h.title.replace(/^\d+\.\s*/,""),group:unit.title,content:lines.slice(h.start+1,next?.start??lines.length).join("\n").trim(),sourceLesson:lesson,index:i}});
 return [{title:unit.title,group:unit.title,content:md,sourceLesson:lesson,index:0}];
}
export default function App(){
 const [semesters,S]=useState<Row[]>([]),[subjects,J]=useState<Row[]>([]),[units,U]=useState<Row[]>([]),[lessons,L]=useState<Row[]>([]),[practicals,P]=useState<Row[]>([]),[questions,I]=useState<Row[]>([]);
 const [activeSemester,AS]=useState<Row|null>(null),[subject,A]=useState<Row|null>(null),[activeUnit,AU]=useState<Row|null>(null),[lesson,B]=useState<Row|null>(null),[activeTopicIndex,ATI]=useState(0);
 const [page,PG]=useState<Page>("home"),[tab,T]=useState("units"),[query,Q]=useState(""),[loading,G]=useState(true),[error,E]=useState(""),[sidebarOpen,SO]=useState(true),[mobileNav,MN]=useState(false);
 const [isSignedIn,SET_SIGNED_IN]=useState(false);
 const [profileGate,SET_PROFILE_GATE]=useState<"checking"|"complete"|"incomplete">("checking");
 const [topicTab,SET_TOPIC_TAB]=useState<"official"|"personal">("official");
 const [personalNote,SET_PERSONAL_NOTE]=useState("");
 const [noteStatus,SET_NOTE_STATUS]=useState("");
 const [noteLoading,SET_NOTE_LOADING]=useState(false);
 const [noteReadyKey,SET_NOTE_READY_KEY]=useState("");
 const [noteDirty,SET_NOTE_DIRTY]=useState(false);
 useEffect(()=>{if(!supabase){SET_PROFILE_GATE("incomplete");return}let live=true;const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(!live)return;if(event==="SIGNED_IN"){SET_SIGNED_IN(true);SET_PROFILE_GATE("checking");PG("login");return}if(event==="SIGNED_OUT"){SET_SIGNED_IN(false);SET_PROFILE_GATE("incomplete");return}if(event==="TOKEN_REFRESHED"){SET_SIGNED_IN(!!session);return}if(event==="INITIAL_SESSION"){SET_SIGNED_IN(!!session);if(!session)SET_PROFILE_GATE("incomplete");return}if(session)SET_SIGNED_IN(true)});supabase.auth.getSession().then(({data})=>{if(!live)return;SET_SIGNED_IN(!!data.session);if(!data.session)SET_PROFILE_GATE("incomplete")}).catch(()=>{if(live)SET_PROFILE_GATE("incomplete")});return()=>{live=false;subscription.unsubscribe()}},[]);
 useEffect(()=>{let live=true;async function check(){if(!supabase||!isSignedIn){SET_PROFILE_GATE("incomplete");return}const {data:{user}}=await supabase.auth.getUser();if(!user){if(live)SET_PROFILE_GATE("incomplete");return}const [{data,error},{data:admin}] = await Promise.all([supabase.from("study_hub_profiles").select("full_name,phone,student_id,semester,section,account_type").eq("user_id",user.id).maybeSingle(),supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle()]);if(!live)return;const teacherComplete=data?.account_type==="teacher"&&!!data?.full_name?.trim()&&!!data?.phone?.trim();const studentComplete=!!data?.full_name?.trim()&&!!data?.phone?.trim()&&!!data?.student_id?.trim()&&!!data?.semester?.trim()&&["A","B","C"].includes((data?.section||"").toUpperCase());const complete=!!admin||(!error&&(teacherComplete||studentComplete));SET_PROFILE_GATE(complete?"complete":"incomplete")}void check().catch(()=>{if(live)SET_PROFILE_GATE("incomplete")});return()=>{live=false}},[isSignedIn]);
 const historyKey=(s:any)=>[s?.page||"home",s?.activeSemester?.id||"",s?.subject?.id||"",s?.activeUnit?.id||"",s?.tab||"units"].join("|");
 const skipHistoryPush=useRef(false);
 const lastHistoryKey=useRef("");
 const currentSubjectId=useRef<string|null>(null);
 const snapshot=()=>({page,activeSemester,subject,activeUnit,tab,activeTopicIndex});
 useEffect(()=>{
  const initial=snapshot();const key=historyKey(initial);
  if(!window.history.state?.bcaStudyHub){window.history.replaceState({bcaStudyHub:true,snapshot:initial},"",window.location.href);}
  lastHistoryKey.current=key;
 },[]);
 useEffect(()=>{
  const current=snapshot();const key=historyKey(current);
  if(skipHistoryPush.current){skipHistoryPush.current=false;lastHistoryKey.current=key;return;}
  if(lastHistoryKey.current!==key){
   window.history.pushState({bcaStudyHub:true,snapshot:current},"",window.location.href);
   lastHistoryKey.current=key;
  }
 },[page,activeSemester?.id,subject?.id,activeUnit?.id,tab]);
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
    ]).then(([u,l,p])=>{U(u.data||[]);L(l.data||[]);P(p.data||[]);E(u.error?.message||l.error?.message||p.error?.message||"");G(false)});
   }
  };
  window.addEventListener("popstate",onPopState);return()=>window.removeEventListener("popstate",onPopState);
 },[]);
 useEffect(()=>{currentSubjectId.current=subject?.id||null},[subject?.id]);
 useEffect(()=>{const media=window.matchMedia("(max-width: 850px)");const sync=()=>SO(!media.matches);sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync)},[]);
 useEffect(()=>{void home()},[]);
 async function home(){if(!supabase){E("Supabase environment variables are missing.");G(false);return}G(true);const [a,b,q]=await Promise.all([supabase.from("semesters").select("*").order("semester_number"),supabase.from("subjects").select("*").order("display_order"),supabase.from("important_questions").select("*").order("display_order")]);if(a.error||b.error||q.error)E(a.error?.message||b.error?.message||q.error?.message||"Unable to load");else{S(a.data||[]);J(b.data||[]);I(q.data||[])}G(false)}
 async function openSubject(s:Row){if(!supabase)return;AS(semesters.find(sem=>sem.id===s.semester_id)||null);A(s);B(null);AU(null);ATI(0);T("units");PG("subject");G(true);E("");const [u,l,p]=await Promise.all([supabase.from("units").select("*").eq("subject_id",s.id).order("display_order"),supabase.from("lessons").select("*").eq("subject_id",s.id).eq("is_published",true).order("display_order"),supabase.from("practicals").select("*").eq("subject_id",s.id).eq("is_published",true).order("display_order")]);U(u.data||[]);L(l.data||[]);P(p.data||[]);E(u.error?.message||l.error?.message||p.error?.message||"");G(false)}
 function openSemester(s:Row){AS(s);PG("semester");Q("")}
 function openPracticals(){PG("practicals");A(null);B(null);Q("")}
 const filtered=useMemo(()=>subjects.filter(s=>(s.name+" "+s.code).toLowerCase().includes(query.toLowerCase())),[subjects,query]);
 const semesterSubjects=activeSemester?filtered.filter(s=>s.semester_id===activeSemester.id):[];
 const practicalSubjects=filtered.filter(s=>s.subject_type==="lab"||practicals.length>0);
 const back=()=>{if(window.history.state?.bcaStudyHub&&window.history.length>1){window.history.back();return}if(lesson){B(null);return}if(subject){A(null);PG(activeSemester?"semester":"home");return}if(page==="semester"||page==="practicals"){PG("home");AS(null);return}PG("home")};
 const chooseUnit=(u:Row)=>{AU(u);const first=lessons.filter(l=>l.unit_id===u.id)[0];B(first||null);ATI(0);PG("unit");SO(!window.matchMedia("(max-width: 850px)").matches);window.scrollTo({top:0,behavior:"smooth"})};
 const unitLessons=activeUnit?lessons.filter(l=>l.unit_id===activeUnit.id):[];const topicItems=activeUnit?buildTopics(activeUnit,unitLessons):[];const activeTopic=topicItems[activeTopicIndex]||null;const subjectQuestions=questions.filter(q=>q.subject_id===subject?.id);
 const unitQuestions=questions.filter(q=>q.subject_id===subject?.id&&q.unit_id===activeUnit?.id).sort((a,b)=>(Number(a.marks)||0)-(Number(b.marks)||0)||(Number(a.display_order)||0)-(Number(b.display_order)||0));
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

 if(profileGate!=="complete")return <div className="shell"><header><button className="brand" onClick={()=>{PG("login")}}><span className="logo"><GraduationCap/></span><span><b>BCA Study Hub</b><small>Learn · Practise · Excel</small></span></button></header>{profileGate==="checking"?<main className="inner narrow"><section className="auth-card"><p>Checking your account details…</p></section></main>:<RestoredFeatures page="login" onHome={()=>PG("login")} onProfileComplete={()=>SET_PROFILE_GATE("complete")}/>}<footer id="about"><b><GraduationCap/> BCA Study Hub</b><p>A student-made learning resource. Always refer to your official university syllabus and faculty instructions.</p><small>Not affiliated with the university.</small></footer></div>;

 return <div className="shell"><header><button className="brand" onClick={()=>{PG("home");AS(null);A(null);B(null)}}><span className="logo"><GraduationCap/></span><span><b>BCA Study Hub</b><small>Learn · Practise · Excel</small></span></button><nav><button onClick={()=>{PG("home");AS(null);A(null)}}><Home size={16}/> Home</button><button onClick={openPracticals}><FlaskConical size={16}/> Practicals</button><button onClick={()=>PG("assignments")}>Assignments</button><button onClick={()=>PG("contact")}>Contact</button>{isSignedIn?<button onClick={()=>PG("login")}>Account</button>:<button onClick={()=>PG("login")}>Sign in</button>}<button onClick={()=>PG("admin")}>Admin</button><a href="#about">About</a></nav><button className="mobile-menu-btn" onClick={()=>MN(!mobileNav)}>{mobileNav?<X/>:<Menu/>}</button></header>
 {mobileNav&&<div className="mobile-nav"><button onClick={()=>{PG("home");AS(null);A(null);MN(false)}}>Home</button><button onClick={()=>{openPracticals();MN(false)}}>Practical library</button><button onClick={()=>{PG("assignments");MN(false)}}>Assignments</button><button onClick={()=>{PG("contact");MN(false)}}>Contact</button>{isSignedIn?<button onClick={()=>{PG("login");MN(false)}}>Account</button>:<button onClick={()=>{PG("login");MN(false)}}>Sign in</button>}<button onClick={()=>{PG("admin");MN(false)}}>Admin / Teacher</button></div>}
 {page==="home"&&!subject?<main><section className="hero"><span className="eyebrow">YOUR BCA LEARNING SPACE</span><h1>Study smarter.<br/><em>Build your future.</em></h1><p>Organised notes, syllabus topics and practical preparation for your BCA journey — all in one place.</p><div className="stats"><span><BookOpen/> {subjects.length} subjects</span><span><Layers/> {semesters.length} semesters</span></div></section><section className="home-actions"><button className="action-card semester-action" onClick={()=>document.getElementById("semester-choices")?.scrollIntoView({behavior:"smooth"})}><span className="action-icon"><GraduationCap/></span><span className="eyebrow">THEORY & COURSEWORK</span><h2>Explore semesters</h2><p>Open a semester to find its subjects, units and study notes.</p><b>Browse semesters <ChevronRight/></b></button><button className="action-card practical-action" onClick={openPracticals}><span className="action-icon"><FlaskConical/></span><span className="eyebrow">HANDS-ON LEARNING</span><h2>Practical library</h2><p>Go directly to lab subjects, practical instructions, code and outputs.</p><b>Explore practicals <ChevronRight/></b></button></section><section className="content" id="semester-choices"><div className="section-head"><div><span className="eyebrow">COURSE STRUCTURE</span><h2>Choose your semester</h2><p>Each semester has its own dedicated page.</p></div></div>{loading?<p className="loading">Loading your study hub…</p>:error?<p className="error">{error} <button onClick={()=>void home()}>Retry</button></p>:<div className="semester-grid">{semesters.map(sem=><button className="semester-card" key={sem.id} onClick={()=>openSemester(sem)}><span>SEMESTER {String(sem.semester_number).padStart(2,"0")}</span><h3>{sem.title}</h3><p>{subjects.filter(s=>s.semester_id===sem.id).length} subjects and learning resources</p><b>Open semester <ChevronRight/></b></button>)}</div>}</section></main>:null}
 {page==="semester"&&!subject&&activeSemester?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> All semesters</button><section className="subject-banner"><span className="eyebrow">COURSE OVERVIEW · SEMESTER {String(activeSemester.semester_number).padStart(2,"0")}</span><h1>{activeSemester.title}</h1><p>Choose a subject to access its units, notes and learning resources.</p></section><div className="section-head compact"><div><h2>Subjects in this semester</h2><p>{semesterSubjects.length} subjects</p></div><label className="search"><Search/><input value={query} onChange={e=>Q(e.target.value)} placeholder="Search subjects..."/></label></div><div className="grid">{semesterSubjects.map(s=><button className="subject" key={s.id} onClick={()=>void openSubject(s)}><div className="subject-icon">{s.subject_type==="lab"?<FlaskConical/>:<Code2/>}</div><small>{s.code} · {s.subject_type==="lab"?"PRACTICAL":"THEORY"} · SEM {activeSemester.semester_number}</small><h4>{s.name}</h4><p>{s.description||"Explore syllabus topics and learning material."}</p><span className="explore">Explore subject <ChevronRight/></span></button>)}</div></main>:null}
 {page==="practicals"&&!subject?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> Home</button><section className="subject-banner"><span className="eyebrow">HANDS-ON LEARNING</span><h1>Practical library</h1><p>Choose a lab subject to access practical objectives, instructions, code and expected outputs.</p></section><div className="section-head compact"><div><h2>Lab subjects</h2><p>Browse practicals by subject and semester.</p></div><label className="search"><Search/><input value={query} onChange={e=>Q(e.target.value)} placeholder="Search practicals..."/></label></div><div className="semester-lab-groups">{semesters.map(sem=>{const labs=filtered.filter(s=>s.semester_id===sem.id&&s.subject_type==="lab");return labs.length?<section className="semester-lab-group" key={sem.id}><div className="semester-group-heading"><span className="eyebrow">SEMESTER {String(sem.semester_number).padStart(2,"0")}</span><h2>{sem.title}</h2><p>{labs.length} lab subjects</p></div><div className="grid">{labs.map(s=><button className="subject" key={s.id} onClick={()=>void openSubject(s)}><div className="subject-icon"><FlaskConical/></div><small>{s.code} · LAB · SEM {sem.semester_number}</small><h4>{s.name}</h4><p>{s.description||"Open this lab to view its practical exercises."}</p><span className="explore">View practicals <ChevronRight/></span></button>)}</div></section>:null})}</div>{!filtered.some(s=>s.subject_type==="lab")&&<p className="muted">No lab subjects match this search.</p>}</main>:null}
 {page==="subject"&&subject?<main className="inner"><button className="back" onClick={back}><ArrowLeft/> {activeSemester?"Back to semester":"All semesters"}</button><section className="subject-banner"><span className="eyebrow">SEMESTER {activeSemester?.semester_number||"—"} · {subject.code} · {subject.subject_type==="lab"?"PRACTICAL":"THEORY"}</span><h1>{subject.name}</h1><p>{subject.description}</p></section><div className="tabs"><button className={tab==="units"?"active":""} onClick={()=>{T("units");AU(null);B(null)}}>Units & notes ({units.length})</button><button className={tab==="questions"?"active":""} onClick={()=>T("questions")}>Important questions ({subjectQuestions.length})</button><button className={tab==="practicals"?"active":""} onClick={()=>{T("practicals");AU(null);B(null)}}>Practicals ({practicals.length})</button></div>{loading?<p className="loading">Loading subject…</p>:error?<p className="error">{error}</p>:tab==="units"?<section className="unit-dashboard"><div className="unit-dashboard-heading"><div><span className="eyebrow">COURSE CONTENTS</span><h2>Explore course units</h2><p>Select a unit to open its dedicated learning page, topics and syllabus subtopics.</p></div><span className="unit-total">{units.length} UNITS</span></div><div className="unit-card-grid">{units.map(u=>{const count=buildTopics(u,lessons.filter(l=>l.unit_id===u.id)).length;return <button className="unit-dashboard-card" key={u.id} onClick={()=>chooseUnit(u)}><span className="unit-card-kicker">UNIT {String(u.unit_number).padStart(2,"0")}</span><span className="unit-card-icon"><BookOpen/></span><h3>{u.title}</h3><p>{u.description||"Explore the topics and learning material covered in this unit."}</p><span className="unit-card-footer">{count} syllabus {count===1?"topic":"topics"} · {questions.filter(q=>q.subject_id===subject?.id&&q.unit_id===u.id).length} questions <ChevronRight/></span></button>})}</div>{units.length===0&&<p className="muted">No units have been added for this subject yet.</p>}</section>:tab==="questions"?<div className="question-list">{subjectQuestions.map((q,i)=><article className="question-card" key={q.id}><div className="question-meta"><span>QUESTION {i+1}</span>{q.marks&&<b>{q.marks} marks</b>}<small>{q.question_type} · {q.priority}</small></div><h3>{q.question}</h3>{q.model_answer_md&&<details><summary>View model answer</summary><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer_md}</ReactMarkdown></div></details>}</article>)}{subjectQuestions.length===0&&<p className="muted">No important questions have been added for this subject yet.</p>}</div>:<div className="practical-list">{practicals.map(p=><section className="unit" key={p.id}><span className="eyebrow">PRACTICAL {p.practical_number}{p.platform?" · "+p.platform:""}</span><h3>{p.title}</h3><p>{p.objective}</p><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{p.instructions_md||""}</ReactMarkdown></div>{p.code?<><h4>Code</h4><pre>{p.code}</pre></>:<p className="muted">Code and expected output have not been added yet.</p>}{p.expected_output&&<><h4>Expected output</h4><pre>{p.expected_output}</pre></>}</section>)}</div>}</main>:null}
 {page==="unit"&&subject&&activeUnit?<main className="inner unit-page"><button className="back" onClick={back}><ArrowLeft/> Back to {subject.name}</button><section className="subject-banner unit-page-banner"><span className="eyebrow">{subject.code} · UNIT {String(activeUnit.unit_number).padStart(2,"0")}</span><h1>{activeUnit.title}</h1><p>{activeUnit.description||"Work through the syllabus topics and study material for this unit."}</p></section><div className="unit-page-layout"><aside className={"topic-sidebar syllabus-sidebar unit-topic-sidebar "+(sidebarOpen?"":"collapsed")}><div className="sidebar-head"><div><b>UNIT CONTENTS</b><span>{topicItems.length} TOPICS</span></div><button aria-label={sidebarOpen?"Collapse topic sidebar":"Expand topic sidebar"} onClick={()=>SO(v=>!v)}>{sidebarOpen?<PanelLeftClose/>:<PanelLeftOpen/>}</button></div>{sidebarOpen&&<div className="unit-topic-list">{topicItems.map((t,i)=><React.Fragment key={i}>{(i===0||topicItems[i-1].group!==t.group)&&<div className="topic-group-label">{t.group}</div>}<button className={activeTopicIndex===i?"topic-active":""} onClick={()=>{ATI(i);B(t.sourceLesson);window.scrollTo({top:0,behavior:"smooth"})}}><span className="topic-number">{String(i+1).padStart(2,"0")}</span><span>{t.title}</span></button></React.Fragment>)}{topicItems.length===0&&<p className="muted">No published lesson content is available for this unit yet.</p>}</div>}</aside><section className="topic-content">{!activeTopic?<div className="choose-topic"><BookOpen/><h2>{activeUnit.title}</h2><p>Topics for this unit will appear here when lesson content is published.</p></div>:<article className="article"><div className="article-topline"><span className="eyebrow">UNIT {activeUnit.unit_number} · TOPIC {activeTopicIndex+1} OF {topicItems.length}</span><span className="meta">{activeTopic.sourceLesson.estimated_minutes||"—"} min</span></div><h1>{activeTopic.title}</h1><InlineLessonEditor lesson={activeTopic.sourceLesson} onSaved={(saved)=>L(v=>v.map(x=>x.id===saved.id?saved:x))}/><div className="topic-tabs" role="tablist" aria-label="Topic material"><button type="button" role="tab" aria-selected={topicTab==="official"} className={topicTab==="official"?"active":""} onClick={()=>SET_TOPIC_TAB("official")}>Official Notes</button><button type="button" role="tab" aria-selected={topicTab==="personal"} className={topicTab==="personal"?"active":""} onClick={()=>SET_TOPIC_TAB("personal")}>My Notes</button></div>{topicTab==="official"?<><>{activeTopic.content===activeTopic.sourceLesson.content_md&&activeTopic.sourceLesson.summary&&<p className="summary">{activeTopic.sourceLesson.summary}</p>}<div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{activeTopic.content}</ReactMarkdown></div></><div className="topic-pager"><button disabled={activeTopicIndex<=0} onClick={()=>{ATI(v=>Math.max(0,v-1));B(topicItems[Math.max(0,activeTopicIndex-1)]?.sourceLesson||null)}}><ArrowLeft/> Previous topic</button><button disabled={activeTopicIndex>=topicItems.length-1} onClick={()=>{ATI(v=>Math.min(topicItems.length-1,v+1));B(topicItems[Math.min(topicItems.length-1,activeTopicIndex+1)]?.sourceLesson||null)}}>Next topic <ChevronRight/></button></div></>:<section className="personal-notes-panel"><div className="personal-notes-heading"><div><h2>My Notes</h2><p>Private notes for {activeTopic.title}. Only you can see and edit them.</p></div><span className="note-save-status">{noteStatus||"Ready"}</span></div>{!isSignedIn?<div className="notes-signin"><p>Sign in to create and sync your personal notes across devices.</p><button className="primary" type="button" onClick={()=>PG("login")}>Sign in to write notes</button></div>:noteLoading?<p className="muted">Loading your notes…</p>:<><textarea className="personal-notes-editor" value={personalNote} onChange={e=>{SET_PERSONAL_NOTE(e.target.value);SET_NOTE_DIRTY(true);SET_NOTE_STATUS("Unsaved changes");}} placeholder={"Write your own explanation, examples, reminders or exam points for "+activeTopic.title+"…"} aria-label={"Personal notes for "+activeTopic.title}/><p className="personal-notes-hint">Your notes are private to your account and autosave shortly after you stop typing.</p></>}</section>}</article>}</section><section className="unit-question-bank"><div className="unit-question-bank-heading"><div><span className="eyebrow">PRACTICE & EXAM PREPARATION</span><h2>Unit {activeUnit.unit_number} question bank</h2><p>Questions and model answers for {activeUnit.title}, organized by marks.</p></div><span className="unit-question-count">{unitQuestions.length} {unitQuestions.length===1?"QUESTION":"QUESTIONS"}</span></div>{unitQuestions.length?Array.from(new Set(unitQuestions.map(q=>Number(q.marks)||0))).sort((a,b)=>a-b).map(marks=><section className="question-mark-group" key={marks}><h3>{marks?marks+"-mark questions":"Practice questions"}</h3><div className="question-list">{unitQuestions.filter(q=>(Number(q.marks)||0)===marks).map((q,i)=><article className="question-card" key={q.id}><div className="question-meta"><span>QUESTION {i+1}</span>{q.marks&&<b>{q.marks} marks</b>}{q.question_type&&<small>{q.question_type}</small>}</div><h3>{q.question}</h3>{q.model_answer_md&&<details><summary>View model answer</summary><div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer_md}</ReactMarkdown></div></details>}</article>)}</div></section>):<p className="unit-question-empty">No questions have been added for this unit yet.</p>}</section></div></main>:null}
 {["assignments","login","admin","contact"].includes(page)&&<RestoredFeatures page={page} onHome={()=>PG("home")}/>}
 <footer id="about"><b><GraduationCap/> BCA Study Hub</b><p>A student-made learning resource. Always refer to your official university syllabus and faculty instructions.</p><small>Not affiliated with the university.</small><button className="footer-link" onClick={()=>PG("contact")}>Contact / suggestions</button></footer></div>
}