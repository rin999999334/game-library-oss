import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archives,archiveFor,findArchiveDocs,loadArchive,type ArchiveData,type ArchiveDoc} from '../src/archive';
const doc=(props:Partial<ArchiveDoc>):ArchiveDoc=>({id:'s1',title:'お知らせ',medium:'board',date:'2026/03/01',url:'https://example.test',external:'board-a/635',text:'開始時刻を変更します。',html:'',held:false,author:'表示名',revision_id:'r1',extraction_id:'x1',sha:'hash',...props});
const data={docs:[doc({}),doc({id:'s2',medium:'blog',text:'掲示板にも掲載'})]} as ArchiveData;
test('board search matches author or exact post number and respects medium',()=>{
 assert.equal(findArchiveDocs(data,'#635',true).length,1);
 assert.equal(findArchiveDocs(data,'表示名',true).length,1);
 assert.equal(findArchiveDocs(data,'掲示板',true).length,0);
 assert.equal(findArchiveDocs(data,'存在しない語',true).length,0);
});
test('unsupported games never inherit another game archive',()=>{
 assert.equal(archiveFor('not-a-game'),undefined);
 assert.equal(archiveFor(archives[0].eventId)?.name,'ゴツモリ');
});
test('unknown games are rejected before fetching',async()=>{
 await assert.rejects(loadArchive('not-a-game'),/準備中/);
});
