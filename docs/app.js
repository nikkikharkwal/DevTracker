import {seed,apply} from './model.js';
const icons={
 layers:'m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',board:'M3 4h18v16H3zM9 4v16M15 4v16',
 backlog:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',calendar:'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16',chart:'M4 4v16h16M8 16v-3m5 3V8m5 8V5',
 team:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8',
 activity:'M3 12h4l3-7 4 14 3-7h4',plus:'M12 5v14M5 12h14',check:'m5 12 4 4L19 6',clock:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',close:'m6 6 12 12M18 6 6 18'
};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[n]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
const $=q=>document.querySelector(q);
const view=$('#view'), dialog=$('#dialog'), toast=$('#toast');
const statuses=['To do','In progress','In review','Done'], types=['Feature','Bug','Task'], priorities=['High','Medium','Low'], roles=['Admin','Developer','Viewer'];
const pages={board:'Sprint board',backlog:'Backlog',sprints:'Sprints',reports:'Reports',team:'Team & access',activity:'Activity log'};
let data, preview='', sprintId='', dragged=null, timer, busy=false;
const filters={query:'',priority:'',assignee:''};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const options=(items,value)=>items.map(item=>{
  const [key,label]=Array.isArray(item)?item:[item,item];
  return '<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>';
}).join('');
const initials=name=>name.split(/[\s@._-]+/).slice(0,2).map(n=>n[0]||'').join('').toUpperCase();
const avatar=(name,tone=0)=>'<span class="avatar" title="'+esc(name)+'" data-tone="'+tone+'">'+esc(initials(name))+'</span>';
const member=id=>data.members.find(m=>m.id===id);
const date=value=>new Date(value+'T12:00:00Z').toLocaleDateString('en-IN',{month:'short',day:'numeric',timeZone:'UTC'});
const range=s=>date(s.start)+' – '+date(s.end);
const sum=issues=>issues.reduce((total,i)=>total+i.points,0);
const percent=(amount,total)=>total?Math.round(amount/total*100):0;
const canWrite=()=>data.role!=='Viewer';
const isAdmin=()=>data.role==='Admin';
const page=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'board';
const sprint=()=>data.sprints.find(s=>s.id===sprintId)||data.sprints.find(s=>s.status==='Active')||data.sprints[0];
const button=(label,action,attrs='',klass='')=>'<button class="button '+klass+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const heading=(title,subtitle,extra='',eyebrow='')=>'<div class="heading"><div>'+(eyebrow?'<p class="eyebrow">'+eyebrow+'</p>':'')+'<h1>'+title+'</h1><p class="subtitle">'+subtitle+'</p></div>'+extra+'</div>';
function notify(message) {
  toast.textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>{toast.textContent='';},3600);
}
async function request(action,payload) {
  const key='devtracker-portfolio-v1';
  const saved=sessionStorage.getItem(key);
  const state=saved?JSON.parse(saved):seed({id:'demo',email:''});
  const role=preview||'Admin';
  if (action) {
    const message=apply(state,role,action,payload);
    if (message) state.log.unshift({id:crypto.randomUUID(),at:new Date().toISOString(),actor:'Nikhilesh Singh',message});
  }
  sessionStorage.setItem(key,JSON.stringify(state));
  data={...state,role,actualRole:'Admin',account:'Nikhilesh Singh'};
}
async function mutate(action,payload,success) {
  if (busy) return;
  busy=true;
  const submit=dialog.querySelector('[type=submit]');
  if (submit) submit.disabled=true;
  try {
    await request(action,payload);
    if (dialog.open) dialog.close();
    render();
    notify(success);
  } catch (error) {
    if (error.code===409) {
      try {await request();render();} catch {notify('Reload to get the latest workspace data.');}
    }
    const errorBox=dialog.open && dialog.querySelector('.error');
    if (errorBox) errorBox.textContent=error.message;
    else notify(error.message);
  } finally {
    busy=false;
    if (submit) submit.disabled=false;
  }
}
function render() {
  if (!data) return;
  const current=page();
  $('#breadcrumb').textContent=pages[current];
  $('#account').innerHTML=esc(data.account)+'<small>'+data.role+(preview?' preview':'')+'</small>';
  $('#account-avatar').textContent=initials(data.account);
  $('#new-issue').hidden=!canWrite();
  document.title='DevTracker · '+pages[current];
  document.querySelectorAll('[data-nav]').forEach(link=>{
    const active=link.dataset.nav===current;
    link.classList.toggle('active',active);
    if (active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  view.innerHTML={board,backlog,sprints,reports,team,activity}[current]();
}
function filterMarkup() {
  return '<div class="filters"><input id="issue-search" type="search" aria-label="Search issues" placeholder="Search issues…" value="'+esc(filters.query)+'"><select id="priority-filter" aria-label="Filter by priority">'+options([['','All priorities'],...priorities],filters.priority)+'</select><select id="assignee-filter" aria-label="Filter by assignee">'+options([['','All assignees'],['none','Unassigned'],...data.members.map(m=>[m.id,m.name])],filters.assignee)+'</select></div>';
}
function filtered(issues) {
  const query=filters.query.trim().toLowerCase();
  return issues.filter(i=>(!query||('dt-'+i.id+' '+i.title).toLowerCase().includes(query))&&
    (!filters.priority||i.priority===filters.priority)&&(!filters.assignee||(i.assignee||'none')===filters.assignee));
}
function card(i,editable) {
  const person=member(i.assignee);
  return '<button class="card" draggable="'+editable+'" data-action="open-issue" data-id="'+i.id+'"><span class="card-top"><span>DT-'+i.id+'</span><span class="tag" data-type="'+i.type+'">'+i.type+'</span></span><strong>'+esc(i.title)+'</strong><span class="card-foot"><span class="priority" data-priority="'+i.priority+'">'+i.priority+'</span><span>· '+i.points+' pts</span>'+(person?avatar(person.name,data.members.indexOf(person)%4):'<span class="avatar" title="Unassigned">–</span>')+'</span></button>';
}
function boardItems() {
  const s=sprint(), editable=canWrite() && s.status!=='Completed';
  const issues=filtered(data.issues.filter(i=>i.sprint===s.id));
  return statuses.map(status=>{
    const cards=issues.filter(i=>i.status===status);
    return '<section class="lane" data-status="'+status+'" aria-label="'+status+'"><div class="lane-head"><span class="dot"></span>'+status+' <span class="count">'+cards.length+'</span>'+
      (editable?button(icon('plus'),'lane-new','aria-label="Add issue to '+status+'" data-status="'+status+'"','quiet'):'')+'</div>'+
      (cards.length?cards.map(i=>card(i,editable)).join(''):'<p class="empty">No issues</p>')+'</section>';
  }).join('');
}
function board() {
  const s=sprint(), issues=data.issues.filter(i=>i.sprint===s.id), done=issues.filter(i=>i.status==='Done');
  const completion=percent(sum(done),sum(issues));
  const stats=[['Total issues',issues.length,'backlog'],['In progress',issues.filter(i=>i.status==='In progress').length,'clock'],['Completed',done.length,'check'],['Story points',sum(issues),'chart']];
  return heading('Sprint board','Plan, track, and deliver work across your team.','<select id="sprint-select" aria-label="Select sprint">'+options(data.sprints.map(s=>[s.id,s.name]),s.id)+'</select>','Delivery workspace')+
    '<section class="sprint"><div><span class="badge">'+esc(s.status)+' sprint</span><h2>'+esc(s.name)+'</h2><p>'+esc(s.goal)+'</p><p class="dates">'+icon('calendar')+' '+range(s)+'</p></div><div class="progress"><div><span>Sprint progress</span><b>'+completion+'%</b></div><div class="track" role="progressbar" aria-label="Sprint progress" aria-valuenow="'+completion+'"><div class="fill" style="width:'+completion+'%"></div></div><p>'+sum(done)+' of '+sum(issues)+' points completed</p></div></section>'+
    '<div class="stats">'+stats.map(([name,value,symbol])=>'<div class="stat"><span class="stat-icon">'+icon(symbol)+'</span><div><small>'+name+'</small><b>'+value+'</b></div></div>').join('')+
    '</div><div class="toolbar"><h2>Sprint issues</h2>'+filterMarkup()+'</div><div class="board" id="issue-results">'+boardItems()+'</div>';
}
function backlogItems() {
  const issues=filtered(data.issues.filter(i=>!i.sprint));
  if (!issues.length) return '<p class="empty">No backlog issues match your filters.</p>';
  return '<table><thead><tr><th>Issue</th><th>Type</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Points</th></tr></thead><tbody>'+
    issues.map(i=>'<tr><td><button class="link" data-action="open-issue" data-id="'+i.id+'">DT-'+i.id+' · '+esc(i.title)+'</button></td><td>'+i.type+'</td><td>'+i.priority+'</td><td>'+i.status+'</td><td>'+esc(member(i.assignee)?.name||'Unassigned')+'</td><td>'+i.points+'</td></tr>').join('')+'</tbody></table>';
}
function backlog() {
  return heading('Backlog','Prioritize incoming issues and assign work to upcoming sprints.')+
    '<div class="toolbar">'+filterMarkup()+'</div><section class="panel table-wrap" id="issue-results">'+backlogItems()+'</section>';
}
function sprints() {
  return heading('Sprints','Define sprint goals, review scope, and manage delivery dates.',isAdmin()?button(icon('plus')+' Plan sprint','new-sprint','','primary'):'')+
    data.sprints.map(s=>{
      const issues=data.issues.filter(i=>i.sprint===s.id);
      return '<section class="panel"><div class="row"><div><span class="badge">'+s.status+'</span><h2 style="margin-top:8px">'+esc(s.name)+'</h2><p class="subtitle">'+esc(s.goal)+'</p><p class="subtitle">'+range(s)+' · '+issues.length+' issues · '+sum(issues)+' points</p></div><div class="actions">'+
        button('View board','view-sprint','data-id="'+esc(s.id)+'"')+
        (isAdmin()&&s.status!=='Completed'?button(s.status==='Active'?'Complete sprint':'Start sprint','transition','data-id="'+esc(s.id)+'"','primary'):'')+'</div></div></section>';
    }).join('');
}
function reports() {
  const active=sprint(), current=data.issues.filter(i=>i.sprint===active.id);
  const bar=(label,amount,total)=>'<div class="row"><span>'+esc(label)+'</span><strong>'+amount+'</strong></div><div class="bar" role="meter" aria-label="'+esc(label)+'" aria-valuenow="'+amount+'" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'"><span style="width:'+percent(amount,total)+'%"></span></div>';
  const completed=data.sprints.filter(s=>s.status==='Completed').sort((a,b)=>b.end.localeCompare(a.end));
  const velocity=completed.map(s=>[s.name,sum(data.issues.filter(i=>i.sprint===s.id&&i.status==='Done'))]);
  const max=Math.max(0,...velocity.map(v=>v[1]));
  return heading('Reports','Review sprint progress, completed points, and remaining team workload.',button('Export issues CSV','export'))+
    '<section class="panel"><h2>'+esc(active.name)+'</h2><p class="subtitle">Story points by status</p>'+statuses.map(status=>bar(status,sum(current.filter(i=>i.status===status)),sum(current))).join('')+'</section>'+
    '<section class="panel"><h2>Sprint velocity</h2><p class="subtitle">Completed story points per closed sprint</p>'+(velocity.length?velocity.map(([name,points])=>bar(name,points,max)).join(''):'<p class="empty">Complete a sprint to see velocity.</p>')+'</section>'+
    '<section class="panel"><h2>Open workload</h2><p class="subtitle">Unfinished story points in '+esc(active.name)+'</p>'+[['','Unassigned'],...data.members.map(m=>[m.id,m.name])].map(([id,name])=>bar(name,sum(current.filter(i=>i.assignee===id&&i.status!=='Done')),sum(current.filter(i=>i.status!=='Done')))).join('')+'</section>';
}
function team() {
  return heading('Team &amp; access','Manage workspace roles and inspect their permissions.',isAdmin()?button(icon('plus')+' Add member','add-member','','primary'):'')+
    (data.actualRole==='Admin'?'<section class="panel row"><div><h2>Role preview</h2><p class="subtitle">Preview reduced permissions on this workspace. Demo edits stay in this browser tab.</p></div><label>Preview as<select id="role-preview">'+options([['','Admin'],...roles.slice(1)],preview)+'</select></label></section>':'')+
    '<section class="panel"><h2>Workspace members</h2>'+data.members.map((m,i)=>'<div class="row"><div class="row">'+avatar(m.name,i%4)+'<div><strong>'+esc(m.name)+'</strong><small class="subtitle">'+esc(m.email||(m.id==='owner'?'Workspace owner':m.sample?'Sample assignee':'Team member'))+'</small></div></div>'+
      (isAdmin()&&m.id!=='owner'?'<select data-member-role="'+esc(m.id)+'" aria-label="Role for '+esc(m.name)+'">'+options(roles,m.role)+'</select>':'<span class="badge">'+m.role+'</span>')+'</div>').join('')+'</section>'+
    '<section class="panel table-wrap"><h2>Permissions</h2><table><thead><tr><th>Capability</th><th>Admin</th><th>Developer</th><th>Viewer</th></tr></thead><tbody><tr><td>View workspace and export reports</td><td>Yes</td><td>Yes</td><td>Yes</td></tr><tr><td>Create, edit, assign, and move issues</td><td>Yes</td><td>Yes</td><td>—</td></tr><tr><td>Plan and manage sprint lifecycle</td><td>Yes</td><td>—</td><td>—</td></tr><tr><td>Manage workspace membership</td><td>Yes</td><td>—</td><td>—</td></tr></tbody></table></section>';
}
function activity() {
  return heading('Activity log','Review recent issue, sprint, and access changes.')+
    '<section class="panel">'+data.log.map(entry=>'<div class="row"><div><strong>'+esc(entry.message)+'</strong><p class="subtitle">'+esc(entry.actor)+'</p></div><time class="subtitle" datetime="'+esc(entry.at)+'">'+esc(new Date(entry.at).toLocaleString())+'</time></div>').join('')+'</section>';
}
const select=(label,name,values,current)=>'<label>'+label+'<select name="'+name+'">'+options(values,current)+'</select></label>';
function modal(title,body,action,onSubmit) {
  dialog.innerHTML='<div class="row"><h2 id="dialog-title">'+esc(title)+'</h2><button class="button quiet" data-action="close" aria-label="Close">'+icon('close')+'</button></div>'+
    (onSubmit?'<form>'+body+'<p class="error" role="alert"></p><div class="actions">'+button('Cancel','close','type="button"')+'<button type="submit" class="button primary">'+action+'</button></div></form>':body);
  if (onSubmit) dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    onSubmit(Object.fromEntries(new FormData(event.currentTarget)));
  });
  dialog.showModal();
}
function issueDialog(issue,status='To do') {
  const issueSprint=issue && data.sprints.find(s=>s.id===issue.sprint);
  if (issue && (!canWrite()||issueSprint?.status==='Completed')) {
    modal('DT-'+issue.id+' · '+issue.title,'<p class="subtitle">'+esc(issue.description||'No description')+'</p><p class="subtitle">'+issue.status+' · '+issue.priority+' priority · '+issue.points+' points</p><p class="subtitle">'+esc(member(issue.assignee)?.name||'Unassigned')+' · '+esc(issueSprint?.name||'Backlog')+'</p>');
    return;
  }
  const defaultSprint=page()==='board' && sprint().status!=='Completed'?sprint().id:'';
  const fields='<label>Title<input name="title" maxlength="120" required value="'+esc(issue?.title)+'"></label>'+
    '<label>Description<textarea name="description" maxlength="3000">'+esc(issue?.description)+'</textarea></label>'+
    '<div class="fields">'+select('Status','status',statuses,issue?.status||status)+select('Priority','priority',priorities,issue?.priority||'Medium')+
    select('Type','type',types,issue?.type||'Task')+'<label>Story points<input name="points" type="number" min="0" max="100" required value="'+(issue?.points??0)+'"></label>'+
    select('Assignee','assignee',[['','Unassigned'],...data.members.filter(m=>m.role!=='Viewer'||m.id===issue?.assignee).map(m=>[m.id,m.name])],issue?.assignee||'')+
    select('Sprint','sprint',[['','Backlog'],...data.sprints.filter(s=>s.status!=='Completed').map(s=>[s.id,s.name])],issue?.sprint??defaultSprint)+'</div>';
  modal(issue?'DT-'+issue.id:'New issue',fields,issue?'Save changes':'Create issue',payload=>mutate('issue',{id:issue?.id,...payload},issue?'Issue updated.':'Issue created.'));
}
function exportIssues() {
  const rows=[['Issue','Title','Description','Type','Priority','Status','Story points','Assignee','Sprint'],...data.issues.map(i=>['DT-'+i.id,i.title,i.description,i.type,i.priority,i.status,i.points,member(i.assignee)?.name||'',data.sprints.find(s=>s.id===i.sprint)?.name||'Backlog'])];
  const cell=value=>{
    const string=String(value);
    return '"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(string)?"'"+string:string).replaceAll('"','""')+'"';
  };
  const url=URL.createObjectURL(new Blob([rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='devtracker-issues.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  notify('Issue export prepared.');
}
$('#new-issue').addEventListener('click',()=>{if (data&&canWrite()) issueDialog();});
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]');
  if (!target || !data) return;
  const {action,id,status}=target.dataset;
  if (action==='close') dialog.close();
  if (action==='lane-new') issueDialog(null,status);
  if (action==='open-issue') issueDialog(data.issues.find(i=>i.id===Number(id)));
  if (action==='view-sprint') {
    sprintId=id;
    location.hash='board';
  }
  if (action==='export') exportIssues();
  if (action==='new-sprint') modal('Plan sprint','<label>Sprint name<input name="name" maxlength="90" required></label><label>Sprint goal<textarea name="goal" maxlength="500"></textarea></label><div class="fields"><label>Start date<input name="start" type="date" required></label><label>End date<input name="end" type="date" required></label></div>','Plan sprint',p=>mutate('sprint',p,'Sprint planned.'));
  if (action==='add-member') modal('Add member','<label>Name<input name="name" maxlength="80" required></label><label>Sign-in email<input name="email" maxlength="254" type="email" required></label>'+select('Role','role',roles,'Developer')+'<p class="subtitle">This sample member is saved in your demo session.</p>','Add member',p=>mutate('member',p,'Member added.'));
  if (action==='transition') {
    const s=data.sprints.find(s=>s.id===id);
    const start=s.status==='Planned';
    const label=start?'Start sprint':'Complete sprint';
    modal(label,'<p class="subtitle">'+esc(s.name)+'</p>'+(start?'':'<p class="subtitle">Unfinished issues will return to the backlog. Completed issues will be locked in sprint history.</p>'),label,()=>{
      if (start) sprintId=id;
      mutate('transition',{id},start?'Sprint started.':'Sprint completed.');
    });
  }
});
function updateIssueResults() {
  $('#issue-results').innerHTML=page()==='board'?boardItems():backlogItems();
}
view.addEventListener('input',event=>{
  if (event.target.id==='issue-search') {filters.query=event.target.value;updateIssueResults();}
});
view.addEventListener('change',async event=>{
  const el=event.target;
  if (el.id==='sprint-select') {sprintId=el.value;render();}
  if (el.id==='priority-filter') {filters.priority=el.value;updateIssueResults();}
  if (el.id==='assignee-filter') {filters.assignee=el.value;updateIssueResults();}
  if (el.dataset.memberRole) {
    const person=member(el.dataset.memberRole), role=el.value;
    el.value=person.role;
    modal('Change member role','<p class="subtitle">Change '+esc(person.name)+' from '+person.role+' to '+role+'?</p>','Change role',()=>mutate('role',{id:person.id,role},'Role updated.'));
  }
  if (el.id==='role-preview'&&!busy) {
    const previous=preview;
    preview=el.value;
    busy=true;
    try {await request();render();notify(preview?'Previewing '+preview+' permissions.':'Admin access restored.');}
    catch (error) {preview=previous;render();notify(error.message);}
    finally {busy=false;}
  }
});
view.addEventListener('dragstart',event=>{
  const card=event.target.closest('.card[draggable=true]');
  if (!card) return;
  dragged=Number(card.dataset.id);
  event.dataTransfer.setData('text/plain',String(dragged));
  event.dataTransfer.effectAllowed='move';
});
view.addEventListener('dragover',event=>{
  const lane=event.target.closest('.lane');
  if (dragged===null || !lane) return;
  event.preventDefault();
  document.querySelectorAll('.lane').forEach(el=>el.classList.toggle('drag-over',el===lane));
});
function clearDrag() {
  dragged=null;
  document.querySelectorAll('.drag-over').forEach(el=>el.classList.remove('drag-over'));
}
view.addEventListener('dragend',clearDrag);
view.addEventListener('drop',event=>{
  const lane=event.target.closest('.lane');
  if (!lane||dragged===null) return;
  event.preventDefault();
  const id=dragged;
  clearDrag();
  if (data.issues.find(i=>i.id===id)?.status!==lane.dataset.status) mutate('move',{id,status:lane.dataset.status},'Issue moved.');
});
window.addEventListener('hashchange',()=>{render();if (data) view.focus({preventScroll:true});});
request().then(render).catch(error=>{
  $('#new-issue').hidden=true;
  view.innerHTML=heading('Open DevTracker',esc(error.message),error.code===401?'<a class="button primary" href="/signin-with-chatgpt?returnTo=%2F" target="_top">Sign in</a>':'<button class="button" id="retry">Retry</button>');
  $('#retry')?.addEventListener('click',()=>location.reload());
});
