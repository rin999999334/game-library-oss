import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
test('private archive projection enforces membership and limits search results',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema storage;create table storage.objects(bucket_id text);
 create table public.events(id uuid primary key);
 create function public.is_game_db_admin() returns boolean language sql as $$select current_setting('app.admin',true)='yes'$$;`);
 await db.exec(readFileSync('supabase/archive-reading.sql','utf8'));
 const id='a08634e1-6230-5750-b70b-5dbcbdabf070';
 await db.query('insert into events values ($1)',[id]);
 const base={public_event_id:id,docs:[],master_articles:[],rule_blocks:[]};
 for(const part of ['index','rules'])await db.query('insert into archive_reading_parts values ($1,$2,$3)',[id,part,JSON.stringify(base)]);
 await db.query(`insert into archive_reading_documents values ($1,'post1','board',$2,$3,'文字と%_の確認')`,[id,JSON.stringify({id:'post1',text:'',html:''}),JSON.stringify({id:'post1',text:'本文',html:'<p>本文</p>'})]);
 await db.exec("set role authenticated;set app.admin='no'");
 assert.equal((await db.query('select * from archive_reading_documents')).rows.length,0);
 await assert.rejects(db.query('select read_game_archive($1)',[id]));
 await db.exec("set app.admin='yes'");
 const found=await db.query<{value:{docs:{text:string}[];total:number}}>("select read_game_archive($1,'board','','%_',1) as value",[id]);
 assert.equal(found.rows[0].value.total,1);assert.equal(found.rows[0].value.docs[0].text,'');
 const full=await db.query<{value:{docs:{text:string}[]}}>("select read_game_archive($1,'doc','post1') as value",[id]);assert.equal(full.rows[0].value.docs[0].text,'本文');
 await db.exec('set role anon');await assert.rejects(db.query('select * from archive_reading_parts'));
 }finally{await db.close()}
});
