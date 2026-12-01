/* AppCOR — gestão da pesquisa de satisfação. Exclusivo do perfil admin.
   Respostas são coletadas pelo FotonWeb; nenhuma informação é enviada à Unimed.
   O servidor revalida Supabase Auth + usuarios.ativo + usuarios.role=admin.
   Números sem respostas ficam Não apurado. Erro de rede nunca vira zero.
*/
(function(){
  'use strict';
  var PAGE='satisfacao', BASE='https://exames.corsm.com.br/api/appcor/satisfacao/';
  var state={publico:'paciente',mes:new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).slice(0,7),report:null,error:'',loading:false,request:0};
  function admin(){return typeof CU!=='undefined' && CU && CU.role==='admin';}
  function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e;}
  function root(){return document.getElementById('pgSat');}
  function pct(v){return v==null?'Não apurado':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';}
  function reset(){state.request++;state.report=null;state.error='';state.loading=false;var r=root();if(r)r.replaceChildren();var d=document.getElementById('sat-action-dialog');if(d)d.remove();}
  async function api(path,body){
    if(!admin())throw new Error('Acesso restrito à administração.');
    var session=await supa.auth.getSession();var token=session&&session.data&&session.data.session&&session.data.session.access_token;
    if(!token)throw new Error('Entre novamente no AppCOR.');
    var controller=new AbortController(), timer=setTimeout(function(){controller.abort();},18000);
    try{
      var r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit'});
      var data=await r.json().catch(function(){return {};});
      if(!r.ok)throw new Error(typeof data.detail==='string'?data.detail:'Não foi possível concluir a operação.');
      if(!admin())throw new Error('Sessão encerrada.');return data;
    }finally{clearTimeout(timer);}
  }
  function btn(text,fn){var b=el('button',text,'sat-btn');b.type='button';b.addEventListener('click',fn);return b;}
  function table(head,rows){
    var t=el('table',null,'sat-table'),thead=el('thead'),tr=el('tr');head.forEach(function(h){tr.appendChild(el('th',h));});thead.appendChild(tr);t.appendChild(thead);
    var tbody=el('tbody');rows.forEach(function(row){var r=el('tr');row.forEach(function(cell){var c=el('td');if(cell instanceof Node)c.appendChild(cell);else c.textContent=String(cell==null?'—':cell);r.appendChild(c);});tbody.appendChild(r);});t.appendChild(tbody);return t;
  }
  function formField(form,label,input){var wrap=el('label',label);wrap.appendChild(input);form.appendChild(wrap);return input;}
  function input(type,value,required){var i=el('input');i.type=type;i.value=value||'';if(required)i.required=true;return i;}
  function actionDialog(item){
    if(!admin()||!state.report)return;
    var d=el('dialog',null,'sat-dialog');d.id='sat-action-dialog';d.setAttribute('aria-label','Plano de melhoria');
    d.appendChild(el('h2',item?'Acompanhar melhoria':'Registrar melhoria'));
    var form=el('form'),q=item||{};d.appendChild(form);
    var tema=formField(form,'Aspecto a melhorar',input('text',q.tema,true));tema.maxLength=120;
    var desc=el('textarea');desc.rows=3;desc.value=q.acao||'';desc.required=true;desc.maxLength=2000;formField(form,'Ação escolhida',desc);
    var owner=formField(form,'Responsável',input('text',q.responsavel,true));owner.maxLength=120;
    var due=formField(form,'Prazo (opcional)',input('date',q.prazo,false));
    var status=el('select');[['planejada','Planejada'],['em_andamento','Em andamento'],['concluida','Concluída']].forEach(function(x){var o=el('option',x[1]);o.value=x[0];status.appendChild(o);});status.value=q.situacao||'planejada';formField(form,'Situação',status);
    var result=el('textarea');result.rows=3;result.maxLength=2000;result.value=q.acompanhamento||'';formField(form,'Acompanhamento e resultado observado',result);
    var error=el('p','','sat-error');error.setAttribute('role','alert');form.appendChild(error);
    var buttons=el('div',null,'sat-controls');buttons.appendChild(btn('Cancelar',function(){d.close();d.remove();}));
    var save=el('button','Salvar melhoria','sat-btn');save.type='submit';buttons.appendChild(save);form.appendChild(buttons);
    var audience=state.publico,period=state.mes;
    form.addEventListener('submit',async function(e){
      e.preventDefault();if(!form.reportValidity()||save.disabled)return;save.disabled=true;error.textContent='';
      try{await api('acoes',{id:q.id||null,mes:period,publico:audience,tema:tema.value,acao:desc.value,responsavel:owner.value,prazo:due.value||null,situacao:status.value,acompanhamento:result.value});d.close();d.remove();load();}
      catch(err){error.textContent=err.name==='AbortError'?'Tempo de conexão excedido. Confira a conexão e tente novamente.':err.message;}
      finally{save.disabled=false;}
    });d.addEventListener('close',function(){d.remove();});document.body.appendChild(d);d.showModal();
  }
  function render(){
    var r=root();if(!r)return;r.replaceChildren();
    if(!admin()){r.appendChild(el('p','Acesso restrito à administração do COR.'));return;}
    r.appendChild(el('h2','Pesquisa de satisfação'));
    r.appendChild(el('p','Uso interno COR · Respostas voluntárias · Nenhum envio automático à Unimed','sat-sub'));
    var controls=el('div',null,'sat-controls sat-no-print');
    var audience=el('select');audience.setAttribute('aria-label','Público');[['paciente','Pacientes · atendimentos 2026'],['dentista','Dentistas']].forEach(function(x){var o=el('option',x[1]);o.value=x[0];audience.appendChild(o);});audience.value=state.publico;audience.addEventListener('change',function(){state.publico=audience.value;load();});controls.appendChild(audience);
    var month=input('month',state.mes,true);month.setAttribute('aria-label','Mês de referência');month.addEventListener('change',function(){if(month.value){state.mes=month.value;load();}});controls.appendChild(month);
    controls.appendChild(btn('Atualizar',load));
    if(state.report)controls.appendChild(btn('Imprimir para conferência',function(){document.body.classList.add('sat-printing');try{window.print();}finally{document.body.classList.remove('sat-printing');}}));
    r.appendChild(controls);
    if(state.loading){r.appendChild(el('p','Carregando resultados…'));return;}
    if(state.error){r.appendChild(el('p',state.error,'sat-error'));return;}
    if(!state.report)return;
    var data=state.report;
    r.appendChild(el('h3',(state.publico==='paciente'?'Pacientes':'Dentistas')+' — '+state.mes));
    var cards=el('div',null,'sat-cards');
    [[String(data.respostas),'Respostas recebidas'],[pct(data.perguntas[5].satisfacao),'Satisfação geral'],[String(data.perguntas[5].validas),'Respostas válidas para a nota geral']].forEach(function(c){var box=el('div',null,'sat-card');box.appendChild(el('strong',c[0]));box.appendChild(el('span',c[1]));cards.appendChild(box);});r.appendChild(cards);
    r.appendChild(el('p',data.criterio,'sat-sub'));
    if(!data.respostas)r.appendChild(el('p','Ainda não há respostas neste período. Não há resultado de satisfação apurado.'));
    r.appendChild(table(['Aspecto avaliado','Respostas válidas','N/A','Notas 1–2','Notas 4–5'],data.perguntas.map(function(q){return [q.pergunta,q.validas,q.na,Number(q.notas['1']||0)+Number(q.notas['2']||0),pct(q.satisfacao)];})));
    r.appendChild(el('p','Os resultados representam quem respondeu à pesquisa. Comentários e notas orientam a análise; não substituem a investigação de eventuais ocorrências assistenciais.','sat-sub'));
    r.appendChild(el('h3','Evolução mensal'));
    if(data.evolucao.length)r.appendChild(table(['Mês','Respostas','Satisfação geral'],data.evolucao.map(function(x){return [x.mes,x.respostas,pct(x.satisfacao)];})));
    else r.appendChild(el('p','A evolução será exibida quando houver respostas.'));
    r.appendChild(el('h3','Últimos comentários do período'));
    r.appendChild(el('p','Até 100 comentários mais recentes, apresentados somente à administração.','sat-sub'));
    if(data.comentarios.length)data.comentarios.forEach(function(x){var box=el('div',null,'sat-comment');box.appendChild(el('small',x.data));box.appendChild(el('p',x.comentario));r.appendChild(box);});
    else r.appendChild(el('p','Nenhum comentário registrado neste período.'));
    r.appendChild(el('h3','Ações de melhoria'));
    var add=btn('Registrar melhoria',function(){actionDialog();});add.classList.add('sat-no-print');r.appendChild(add);
    if(data.acoes.length)r.appendChild(table(['Tema e ação','Responsável','Prazo','Situação','Acompanhamento',''],data.acoes.map(function(a){var b=btn('Acompanhar',function(){actionDialog(a);});b.classList.add('sat-no-print');return [a.tema+' — '+a.acao,a.responsavel,a.prazo,a.situacao.replace('_',' '),a.acompanhamento,b];})));
    else r.appendChild(el('p','Nenhuma ação registrada para este público e mês.'));
  }
  async function load(){
    if(!admin()){reset();render();return;}
    var id=++state.request;state.loading=true;state.error='';state.report=null;render();
    try{var data=await api('relatorio?publico='+encodeURIComponent(state.publico)+'&mes='+encodeURIComponent(state.mes));if(id!==state.request||!admin())return;state.report=data;}
    catch(e){if(id!==state.request||!admin())return;state.error=e.name==='AbortError'?'A conexão demorou. Os dados não foram carregados; tente atualizar.':e.message;}
    finally{if(id===state.request&&admin()){state.loading=false;render();}}
  }
  function install(){
    if(typeof PERMS==='undefined'||typeof navTo!=='function')return;
    PERMS.admin[PAGE]=1;
    var menu=document.getElementById('navAdminMenu');if(!menu)return;
    var b=btn('Pesquisa de satisfação',function(e){e.stopPropagation();window.navTo(PAGE);});b.dataset.p=PAGE;b.style.display='none';menu.appendChild(b);
    var page=el('div',null,'page');page.id='page-'+PAGE;var content=el('div',null,'pi pg-scroll');content.id='pgSat';page.appendChild(content);
    var ref=document.querySelector('.page');if(!ref||!ref.parentNode)return;ref.parentNode.appendChild(page);
    var css=el('style');css.textContent='.sat-controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0}.sat-btn{cursor:pointer;padding:9px 14px;border:1px solid #3a6046;border-radius:8px;background:#183c27;color:#e7f8e8}.sat-controls input,.sat-controls select,.sat-dialog input,.sat-dialog select,.sat-dialog textarea{padding:9px;border-radius:7px;border:1px solid #6b7280;background:#152131;color:#fff;font:inherit}.sat-sub{opacity:.75;font-size:13px;line-height:1.5}.sat-error{color:#ff998d}.sat-cards{display:flex;gap:12px;flex-wrap:wrap;margin:20px 0}.sat-card{display:flex;flex-direction:column;gap:6px;padding:18px;min-width:190px;border:1px solid #43556c;border-radius:12px}.sat-card strong{font-size:28px}.sat-card span{font-size:13px}.sat-table{width:100%;border-collapse:collapse;margin:14px 0}.sat-table th,.sat-table td{border-bottom:1px solid #415068;padding:10px;text-align:left;vertical-align:top;overflow-wrap:anywhere}.sat-table th{font-size:12px;opacity:.8}.sat-comment{border-left:3px solid #4ab848;padding:8px 14px;margin:10px 0}.sat-comment p{white-space:pre-wrap;margin:6px 0}.sat-dialog{background:#152131;color:#fff;border:1px solid #718096;border-radius:14px;width:520px;max-width:calc(100% - 24px);max-height:85vh;padding:22px}.sat-dialog::backdrop{background:#0009}.sat-dialog form>label{display:grid;gap:6px;margin:12px 0}.sat-dialog textarea{width:100%;box-sizing:border-box}@media(max-width:600px){.sat-table{font-size:12px}.sat-table th,.sat-table td{padding:7px 4px}.sat-card{min-width:130px}}@media print{body.sat-printing *{visibility:hidden}body.sat-printing #page-satisfacao,body.sat-printing #page-satisfacao *{visibility:visible;color:#000!important;background:#fff!important}body.sat-printing #page-satisfacao{position:absolute;top:0;left:0;width:100%;display:block!important}body.sat-printing .sat-no-print{display:none!important}body.sat-printing #pgSat{overflow:visible!important;height:auto!important}}';document.head.appendChild(css);
    var nav=window.navTo;window.navTo=function(p){if(p===PAGE&&!admin())return;var r=nav.apply(this,arguments);if(p===PAGE)load();return r;};
    var apply=window.applyNav;window.applyNav=function(){var r=apply.apply(this,arguments);b.style.display=admin()?'':'none';if(!admin())reset();return r;};
    ['doLogout','doLogoutSupa'].forEach(function(name){if(typeof window[name]!=='function')return;var fn=window[name];window[name]=function(){reset();return fn.apply(this,arguments);};});
    if(admin())b.style.display='';
    window.CORSatisfacao={abrir:function(){window.navTo(PAGE);},limpar:reset};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
