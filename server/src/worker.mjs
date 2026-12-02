const statuses = ['To do', 'In progress', 'In review', 'Done'];
const roles = ['Admin', 'Developer', 'Viewer'];
const types = ['Feature', 'Bug', 'Task'];
const priorities = ['High', 'Medium', 'Low'];
const issueSeed = [
  ['Design webhook retry policy','Feature','High',5,0,1],
  ['Add API key rotation controls','Feature','Medium',3,0,2],
  ['Handle duplicate event deliveries','Bug','High',5,1,2],
  ['Implement webhook event endpoint','Feature','High',5,1,3],
  ['Add delivery attempt logging','Task','Medium',3,2,1],
  ['Update integration test coverage','Task','Medium',3,2,3],
  ['Define event payload contracts','Feature','High',5,3,2],
  ['Set up delivery queue and worker','Task','Medium',3,3,1],
  ['Document integration onboarding','Task','Low',2,0,0],
  ['Create test workspace fixtures','Task','Medium',3,0,3],
  ['Surface failed deliveries in settings','Feature','Medium',5,0,2]
];
function seed(actor) {
  const members = [
    {id:'owner', name:'Nikhilesh Singh', email:actor.email, identity:actor.id, role:'Admin'},
    {id:'m1', name:'Nikki Kharkwal', email:'', role:'Developer'},
    {id:'m2', name:'Prx Something', email:'', role:'Developer'},
    {id:'m3', name:'WBG Suk', email:'', role:'Developer'}
  ];
  const sprints = [
    {id:'s12',name:'Sprint 12 · Platform Integrations',goal:'Ship reliable webhook delivery and API key management.',start:'2026-11-30',end:'2026-12-11',status:'Active'},
    {id:'s13',name:'Sprint 13 · Delivery Health',goal:'Make integration failures easier to diagnose.',start:'2026-12-14',end:'2026-12-25',status:'Planned'},
    {id:'s11',name:'Sprint 11 · API Foundations',goal:'Prepare the integration API for delivery workflows.',start:'2026-11-16',end:'2026-11-27',status:'Completed'}
  ];
  const issues = issueSeed.map(([title,type,priority,points,state,member],i) => ({
    id:i+41,title,type,priority,points,status:statuses[state],assignee:member?'m'+member:'',
    sprint:i<8?'s12':'',description:''
  }));
  issues.push({id:39,title:'Publish internal API reference',type:'Task',priority:'Medium',points:5,status:'Done',assignee:'m1',sprint:'s11',description:''});
  return {members,sprints,issues,nextIssue:52,log:[{id:'initial',at:new Date().toISOString(),actor:'Nikhilesh Singh',message:'Initialized the workspace with sample data.'}]};
}
class RequestError extends Error {
  constructor(message,code=400) { super(message); this.code=code; }
}
function requireThat(condition,message,code) {
  if (!condition) throw new RequestError(message,code);
}
function clean(value,max) {
  return typeof value==='string' ? value.trim().slice(0,max) : '';
}
function isDate(value) {
  const date = new Date(value+'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(+date) && date.toISOString().slice(0,10)===value;
}
function apply(data,role,action,p) {
  requireThat(role!=='Viewer','Viewer access is read-only.',403);
  if (action==='move') {
    const issue=data.issues.find(i=>i.id===p.id);
    requireThat(issue,'Issue not found.',404);
    requireThat(statuses.includes(p.status),'Select a valid status.');
    requireThat(data.sprints.find(s=>s.id===issue.sprint)?.status!=='Completed','Completed sprint issues are locked.');
    if (issue.status===p.status) return null;
    issue.status=p.status;
    return 'Moved DT-'+issue.id+' to '+p.status+'.';
  }
  if (action==='issue') {
    const issue=data.issues.find(i=>i.id===p.id);
    requireThat(p.id==null || issue,'Issue not found.',404);
    const title=clean(p.title,120);
    const points=Number(p.points);
    requireThat(title && statuses.includes(p.status) && types.includes(p.type) && priorities.includes(p.priority) && Number.isInteger(points) && points>=0 && points<=100,'Check the issue fields and estimate.');
    requireThat(!p.assignee || data.members.some(m=>m.id===p.assignee && (m.role!=='Viewer' || issue?.assignee===m.id)),'Select an assignable team member.');
    const sprint=data.sprints.find(s=>s.id===p.sprint);
    requireThat(!p.sprint || (sprint && sprint.status!=='Completed'),'Select an open sprint or the backlog.');
    requireThat(!issue || data.sprints.find(s=>s.id===issue.sprint)?.status!=='Completed','Completed sprint issues are locked.');
    const fields={title,points,type:p.type,priority:p.priority,status:p.status,assignee:p.assignee||'',sprint:p.sprint||'',description:clean(p.description,3000)};
    if (issue) Object.assign(issue,fields);
    else data.issues.push({id:data.nextIssue++,...fields});
    return (issue?'Updated':'Created')+' DT-'+(issue?.id??data.nextIssue-1)+' · '+title+'.';
  }
  requireThat(role==='Admin','Admin access is required.',403);
  if (action==='sprint') {
    const name=clean(p.name,90);
    requireThat(name && isDate(p.start) && isDate(p.end) && p.end>=p.start,'Enter a sprint name and valid dates.');
    data.sprints.unshift({id:crypto.randomUUID(),name,goal:clean(p.goal,500),start:p.start,end:p.end,status:'Planned'});
    return 'Planned '+name+'.';
  }
  if (action==='transition') {
    const sprint=data.sprints.find(s=>s.id===p.id);
    requireThat(sprint,'Sprint not found.',404);
    if (sprint.status==='Planned') {
      requireThat(!data.sprints.some(s=>s.status==='Active'),'Complete the active sprint first.');
      sprint.status='Active';
      return 'Started '+sprint.name+'.';
    }
    requireThat(sprint.status==='Active','Only a planned or active sprint can change state.');
    sprint.status='Completed';
    const unfinished=data.issues.filter(i=>i.sprint===sprint.id && i.status!=='Done');
    unfinished.forEach(i=>{i.sprint='';});
    return 'Completed '+sprint.name+' and returned '+unfinished.length+' unfinished issues to the backlog.';
  }
  if (action==='member') {
    const name=clean(p.name,80);
    const email=clean(p.email,254).toLowerCase();
    requireThat(name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && roles.includes(p.role),'Enter a name, valid email address, and role.');
    requireThat(!data.members.some(m=>m.email===email),'This email already has a workspace entry.');
    data.members.push({id:crypto.randomUUID(),name,email,role:p.role});
    return 'Granted '+p.role+' workspace access to '+name+'.';
  }
  if (action==='role') {
    const member=data.members.find(m=>m.id===p.id);
    requireThat(member && member.id!=='owner' && roles.includes(p.role),'Select a valid member role. The owner retains Admin access.');
    member.role=p.role;
    return 'Changed '+member.name+' to '+p.role+'.';
  }
  throw new RequestError('Unknown action.');
}
function json(body,status=200) {
  return Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
}
async function api(request,env) {
  const id=request.headers.get('oai-authenticated-user-id');
  const email=(request.headers.get('oai-authenticated-user-email')||'').toLowerCase();
  requireThat(id,'Sign in to open DevTracker.',401);
  let name=request.headers.get('oai-authenticated-user-full-name')||email||'Workspace owner';
  if (request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8') {
    try {name=decodeURIComponent(name);} catch {name=email||'Workspace owner';}
  }
  const actor={id,email,name};
  const query='SELECT revision, data FROM workspace WHERE id=1';
  let row=await env.DB.prepare(query).first();
  if (!row) {
    await env.DB.prepare('INSERT OR IGNORE INTO workspace VALUES (1,0,?)').bind(JSON.stringify(seed(actor))).run();
    row=await env.DB.prepare(query).first();
  }
  const data=JSON.parse(row.data);
  const roster={owner:'Nikhilesh Singh',m1:'Nikki Kharkwal',m2:'Prx Something',m3:'WBG Suk'};
  for (const person of data.members) {
    if (!Object.hasOwn(roster,person.id) || person.name===roster[person.id]) continue;
    for (const entry of data.log) {
      if (entry.actor===person.name) entry.actor=roster[person.id];
      if (entry.message.startsWith('Changed '+person.name+' to ')) entry.message=entry.message.replace('Changed '+person.name+' to ','Changed '+roster[person.id]+' to ');
    }
    person.name=roster[person.id];
  }
  const member=data.members.find(m=>m.identity===id || (!m.identity && email && m.email===email));
  requireThat(member,'Your account does not have workspace access.',403);
  const preview=request.headers.get('x-devtracker-preview');
  const role=member.role==='Admin' && ['Developer','Viewer'].includes(preview)?preview:member.role;
  if (request.method==='POST') {
    requireThat(request.headers.get('origin')===new URL(request.url).origin,'Cross-origin writes are blocked.',403);
    const length=Number(request.headers.get('content-length'));
    requireThat(length<=18000,'Request is too large.',413);
    let input;
    try {input=JSON.parse(await request.text());} catch {throw new RequestError('Invalid request.');}
    requireThat(input && typeof input.payload==='object' && input.payload,'Invalid request.');
    requireThat(input.revision===row.revision,'The workspace changed. Reloaded the latest version.',409);
    const message=apply(data,role,input.action,input.payload);
    if (message) {
      data.log.unshift({id:crypto.randomUUID(),at:new Date().toISOString(),actor:member.name,message});
      data.log=data.log.slice(0,250);
      const changed=await env.DB.prepare('UPDATE workspace SET revision=revision+1, data=? WHERE id=1 AND revision=?').bind(JSON.stringify(data),row.revision).run();
      requireThat(changed.meta.changes===1,'The workspace changed. Reloaded the latest version.',409);
      row.revision++;
    }
  } else requireThat(request.method==='GET','Method not allowed.',405);
  return json({
    ...data,revision:row.revision,role,actualRole:member.role,account:member.name,
    members:data.members.map(({id,name,email,role:memberRole})=>({id,name,role:memberRole,sample:!email && id!=='owner',email:role==='Admin'?email:undefined}))
  });
}
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if (path==='/api/workspace') {
      try {return await api(request,env);}
      catch (error) {
        if (error instanceof RequestError) return json({error:error.message},error.code);
        console.error(error);
        return json({error:'The workspace could not be opened. Try again shortly.'},500);
      }
    }
    const content=assets[path];
    if (typeof content!=='string' || !['GET','HEAD'].includes(request.method)) return new Response('Not found',{status:404});
    const contentType=path==='/'?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
    return new Response(request.method==='HEAD'?null:content,{headers:{'content-type':contentType+'; charset=utf-8','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'"}});
  }
};
