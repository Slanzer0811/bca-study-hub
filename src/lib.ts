import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const supabase = url && key ? createClient(url, key) : null;
export type Semester = {id:string;semester_number:number;title:string;syllabus_status:string};
export type Subject = {id:string;semester_id:string;code:string;name:string;subject_type:string;description:string|null;display_order:number};
export type Unit = {id:string;subject_id:string;unit_number:number;title:string;description:string|null;display_order:number};
export type Lesson = {id:string;subject_id:string;unit_id:string|null;title:string;slug:string;summary:string|null;content_md:string;difficulty:string;estimated_minutes:number|null;display_order:number;source_note:string|null};
export type Practical = {id:string;subject_id:string;practical_number:number;title:string;objective:string|null;platform:string|null;instructions_md:string;code:string|null;expected_output:string|null;viva_questions:any[]};
