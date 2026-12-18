// Sinjeon Canada • public inquiry, application and NDA. Keep confidential files in memory.
(() => {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbxjqosY23kJFdwCAwZA36-zVOt_xL6xw9gfXtNEgyWXTMDcHz9VPm0H07ZR3u8jDhOowg/exec';
  const $ = id => document.getElementById(id);
  const quick = $('form-franchise');
  const form = quick || $('step1-form') || $('step2-form') || $('official-franchise-form');
  const zone = $('upload-zone');
  if (!form && !zone) return;
  const step = zone ? 3 : quick || $('step1-form') ? 1 : 2;
  const button = zone ? $('btn-submit-step3') : form.querySelector('[type=submit]');
  const fileInput = $('pof_file');
  const controls = Array.from((form || document).querySelectorAll('input:not([type=hidden]), select, textarea'));
  const field = id => $(id)?.value.trim() || '';
  const label = button.innerHTML;
  let busy = false, done = false, selected = null, choosing = false, fileVersion = 0;
  let pending, generation = 0;
  const sessionKey = 'sinjeon_intake_21';
  const pageKey = 'sj_draft_'+(form?.id || 'nda');
  const retryKey = pageKey+'_retry';
  const networkMessage = '서버 접수 여부를 확인하지 못했습니다. 입력을 유지했습니다. 연결 후 같은 내용으로 다시 시도해 주세요.\nUnable to confirm receipt. Retry with the same details.';
  const message = (s) => quick && typeof showToast==='function' ? showToast(s,'error') : alert(s);
  function get(key) { try { return JSON.parse(sessionStorage.getItem(key)) || null; } catch (_) { return null; } }
  function put(key,value) { try { if(value==null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value)); } catch (_) {} }
  function local(key) { try { return localStorage.getItem(key) || ''; } catch (_) { return ''; } }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const a=crypto.getRandomValues(new Uint8Array(16));
    a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
    const hex=Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
    return hex.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/,'$1-$2-$3-$4-$5');
  }
  function splitName(s) {
    const words=s.trim().split(/\s+/);
    const last_name=words.length>1?words.pop():'';
    return {first_name:words.join(' '),last_name};
  }
  function loadProfile() {
    const active=get(sessionKey);
    if(active?.applicationId) return active;
    const saved={};
    for(const key of ['name','first_name','last_name','phone','email','target_city','applicationId'])saved[key]=local('sj_'+key);
    if(!saved.name)saved.name=[saved.first_name,saved.last_name].filter(Boolean).join(' ');
    return saved;
  }
  const profile = step>1 ? loadProfile() : {};
  function commitProfile(data,applicationId) {
    const fullName=data.name || data.franchisee;
    const p = { ...profile, applicationId, name:fullName, email:data.email };
    if(step!==3) Object.assign(p,{phone:data.phone,target_city:data.location});
    if(!quick && step!==3) Object.assign(p,{first_name:field('first_name'),last_name:field('last_name')});
    else if(quick || fullName!==profile.name)Object.assign(p,splitName(fullName));
    put(sessionKey,p);
    try { for(const [key,value] of Object.entries(p))localStorage.setItem('sj_'+key,value || ''); } catch (_) {}
  }
  function restorable(el) {
    return !['file','checkbox','hidden'].includes(el.type) && el.id!=='applicant_sign';
  }
  function saveDraft() {
    if(done || busy) return;
    const values={};
    for(const el of controls) if(restorable(el) && (el.type!=='radio' || el.checked)) values[el.name||el.id]=el.value;
    put(pageKey,{applicationId:profile.applicationId||'',values});
  }
  function restore() {
    const draft=get(pageKey);
    const saved=draft && draft.applicationId===(profile.applicationId||'') ? draft.values : {};
    const prefill=step===3?{applicant_name:profile.name,applicant_email:profile.email}:profile;
    for(const el of controls) {
      if(!restorable(el)) continue;
      const key=el.name||el.id;
      const value=saved?.[key] ?? prefill[key];
      if(typeof value!=='string') continue;
      if(el.type==='radio')el.checked=el.value===value;
      else el.value=value;
    }
  }
  function invalid(el,text) {
    el.setCustomValidity(text);el.focus();el.reportValidity();
    el.addEventListener('input',()=>el.setCustomValidity(''),{once:true});
    el.addEventListener('change',()=>el.setCustomValidity(''),{once:true});
    return false;
  }
  function validate() {
    if(zone && !selected) {
      zone.focus();
      message(choosing?'파일을 확인하고 있습니다. 잠시 후 제출해 주세요.':'은행 잔고증명서를 첨부해 주세요. Please attach proof of funds.');
      return false;
    }
    for(const el of controls) {
      if (el.type==='file') continue;
      el.setCustomValidity('');
      if (['text','textarea','tel','email'].includes(el.type)) {
        el.value=el.value.trim();
        if (el.required && !el.value) return invalid(el,'공백 외의 내용을 입력해 주세요. Please complete this field.');
        if (el.type==='email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value))
          return invalid(el,'이메일 주소를 확인해 주세요. Check the email address.');
        if (el.type==='tel' && (!/^[+()\d .-]+$/.test(el.value) || !/^\d{7,15}$/.test(el.value.replace(/\D/g,''))))
          return invalid(el,'전화번호를 확인해 주세요. Check the phone number.');
        const max=el.type==='textarea'?30000:el.type==='email'?254:el.type==='tel'?60:el.id==='fran-budget'?200:['first_name','last_name'].includes(el.id)?120:el.id==='address'||el.id==='linkedin'?1200:240;
        if (el.value.length>max)return invalid(el,'최대 '+max+'자까지 입력해 주세요. Maximum '+max+' characters.');
      }
      if(!el.reportValidity())return false;
    }
    if(zone) {
      const key=s=>s.normalize('NFC').replace(/\s+/g,' ').toLowerCase();
      if(key(field('applicant_sign'))!==key(field('applicant_name')))
        return invalid($('applicant_sign'),'신청인과 같은 이름을 입력해 주세요. Type your legal name as entered above.');
    }
    return true;
  }

  function displayFile(item) {
    selected=item;
    $('upload-default').style.display=item?'none':'';
    $('upload-success').style.display=item?'block':'none';
    $('file-name-text').textContent=item?item.file.name:'';
    zone.classList.toggle('success',!!item);
  }
  async function selectFiles(files) {
    if(!files?.length || busy || done)return;
    const seq=++fileVersion;
    const file=files[0], count=files.length;
    fileInput.value='';
    displayFile(null);
    choosing=true;
    try {
      if(count!==1)throw Error('잔고증명서 파일 한 개만 선택해 주세요. Select one file.');
      if(!file.size || file.size>10*1024*1024)throw Error('파일은 0바이트보다 크고 10MB 이하여야 합니다. Empty or oversized file.');
      const ext=file.name.split('.').pop().toLowerCase();
      const type={pdf:'application/pdf',jpeg:'image/jpeg',jpg:'image/jpeg',png:'image/png'}[ext];
      if(!file.name.includes('.') || file.name.length>300 || typeof type!=='string' || (file.type && file.type!=='application/octet-stream' && file.type.replace('image/jpg','image/jpeg')!==type))
        throw Error('PDF, PNG, JPG 파일만 첨부할 수 있습니다. Use PDF, PNG or JPG.');
      const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
      const ending=String.fromCharCode(...new Uint8Array(await file.slice(-2048).arrayBuffer()));
      const starts=(...list)=>list.every((v,i)=>bytes[i]===v);
      const valid=file.size>15 && (ext==='pdf'?starts(37,80,68,70,45)&&ending.includes('%%EOF'):
        ext==='png'?starts(137,80,78,71,13,10,26,10)&&ending.includes('IEND'):starts(255,216,255)&&ending.includes('\u00ff\u00d9'));
      if(!valid)throw Error('파일 형식이 일치하지 않거나 내용이 손상되었습니다. Check the file format and contents.');
      if(seq===fileVersion)displayFile({file,type});
    } catch(e) { if(seq===fileVersion)message(e.message); }
    finally { if(seq===fileVersion)choosing=false; }
  }
  function encode(file) {
    return new Promise((resolve,reject)=>{
      const r=new FileReader();
      r.onload=()=>resolve(r.result.split(',')[1]);
      r.onerror=r.onabort=()=>reject(Error('첨부파일을 다시 선택해 주세요. Please choose the file again.'));
      r.readAsDataURL(file);
    });
  }
  async function collect() {
    if(zone) return {franchisee:field('applicant_name'),email:field('applicant_email'),ndaSignature:field('applicant_sign'),
      fileName:selected.file.name,mimeType:selected.type,fileBase64:await encode(selected.file)};
    if(quick) return {name:field('fran-name'),phone:field('fran-phone'),email:field('fran-email'),location:field('fran-loc'),
      budget:field('fran-budget'),source:'Website - Quick Inquiry',message:field('fran-msg')};
    const common={name:field('first_name')+' '+field('last_name'),phone:field('phone'),email:field('email'),location:field('target_city')};
    if(step===1) return {...common,source:field('source'),message:field('message')||'내용 없음'};
    const v=Object.fromEntries(new FormData(form));
    const lines=[
      '[추가 인적 사항 (ADDITIONAL PROFILE)]','주소: '+v.address,
      ...(v.linkedin!==undefined?['링크드인: '+(v.linkedin||'N/A')]:[]),
      ...(v.current_occupation?['현재 직업: '+v.current_occupation]:[]),
      '','[상권 및 매장 계획 (BUSINESS PLAN)]','희망 개점 시기: '+v.timeline,
      ...(v.store_format?['희망 매장 형태: '+v.store_format,'상가 확보 여부: '+v.have_lease,'운영 계획: '+v.role]:[]),
      '외식업 경험: '+v.experience,'','[자금 조달 계획 (FINANCIALS & LEGAL)]',
      '가용 현금: '+v.liquid_capital,'총 순자산: '+v.net_worth,'자금 조달 방식: '+v.financing,
      ...(v.legal_issue?['법적/파산 이력 유무: '+v.legal_issue]:[]),
      '개인정보 수집 및 확인 동의: '+(v.privacy_consent?'Yes':'No'),'','[자기소개 및 비전 (EXECUTIVE SUMMARY)]',v.motivation
    ];
    return {...common,message:lines.join('\n'),timeline:v.timeline,privacyConsent:!!v.privacy_consent};
  }
  async function identify(data) {
    const content=JSON.stringify([profile.applicationId||'',data]);
    const fingerprint=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content)))).join('-'):content;
    const old=pending || (crypto.subtle && get(retryKey));
    if(old?.fingerprint===fingerprint && old.requestId && old.applicationId)return old;
    const requestId=uuid();
    const identity={fingerprint,requestId,applicationId:profile.applicationId||requestId,timestamp:new Date().toISOString()};
    if(crypto.subtle)put(retryKey,identity);
    return identity;
  }
  async function send(data) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),75000);
    try {
      const response=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',
        headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(data),signal:controller.signal});
      if(!response.ok || response.type==='opaque')throw Error();
      const r=await response.json();
      if(r?.ok!==true || r.status!=='success' || r.apiVersion!=='2' || r.requestId!==data.requestId || r.action!==data.action ||
         r.receiptId!=='STEP'+step+'-'+data.requestId)throw Error();
    } finally {clearTimeout(timer);}
  }
  function finish() {
    if(quick) {
      if(typeof showModalMessage==='function') showModalMessage('Application Received',document.getElementById('franchise-success').innerHTML,true);
      setTimeout(()=>location.assign('step2_apply.html'),1800);
      return;
    }
    const modal=$('success-modal');
    modal.classList.add('active');
    modal.setAttribute('aria-hidden','false');modal.setAttribute('aria-modal','true');
    document.body.style.overflow='hidden';
    const next=modal.querySelector('a');
    next?.focus();
    modal.addEventListener('keydown',event=>{if(event.key==='Tab'){event.preventDefault();next?.focus();}});
  }
  function lock(value) {
    busy=value;
    button.disabled=value || done;
    button.innerHTML=value?'<i class="fas fa-spinner fa-spin"></i> 접수 확인 중... SUBMITTING...':label;
    controls.forEach(el=>el.disabled=value);
    if(zone)zone.setAttribute('aria-disabled',String(value));
  }
  async function submit(event) {
    event.preventDefault();
    if (busy||done||!validate())return;
    if (navigator.onLine===false) {message('인터넷 연결을 확인해 주세요. You are offline.');return;}
    saveDraft();
    const n=++generation;
    const collecting=collect();
    lock(true);
    try {
      const data=await collecting;
      pending=await identify(data);
      const {requestId,timestamp,applicationId}=pending;
      await send({...data,apiVersion:'2',action:'STEP'+step+'_SUBMIT',requestId,timestamp,applicationId});
      if(generation!==n)return;
      done=true;
      commitProfile(data,applicationId);
      put(pageKey,null);put(retryKey,null);
      if(step===1){put('sj_draft_step2-form',null);put('sj_draft_nda',null);}
      if(step===2)put('sj_draft_nda',null);
      form?.reset();
      if(zone){displayFile(null);$('applicant_sign').value='';}
      finish();
    } catch (_) {
      if (done) { location.assign(['','step2_apply.html','step3_nda.html','step4_contract.html'][step]);return; }
      if(generation===n)message(networkMessage+(pending?'\n요청번호 '+pending.requestId:''));
    } finally {if(generation===n)lock(false);}
  }
  if(zone) {
    zone.addEventListener('click',e=>{if(e.target!==fileInput&&!busy&&!done)fileInput.click();});
    zone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zone.click();}});
    fileInput.addEventListener('change',()=>selectFiles(fileInput.files));
    for(const ev of ['dragover','dragenter','dragleave','drop'])zone.addEventListener(ev,e=>{
      e.preventDefault();e.stopPropagation();
      zone.classList.toggle('dragover',!busy && (ev==='dragover'||ev==='dragenter'));
      if(ev==='drop')selectFiles(e.dataTransfer.files);
    });
    document.addEventListener('dragover',e=>e.preventDefault());
    document.addEventListener('drop',e=>e.preventDefault());
    button.addEventListener('click',submit);
  } else form.addEventListener('submit',submit);
  for(const el of controls) {
    if(el.id && !el.labels?.length) {
      const lbl=el.parentElement.querySelector('label');
      if(lbl && !lbl.htmlFor && !lbl.querySelector('input'))lbl.htmlFor=el.id;
    }
    el.addEventListener('input',()=>{if(restorable(el))saveDraft();});
    el.addEventListener('change',()=>{if(restorable(el))saveDraft();});
  }
  restore();
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return;
    ++generation;done=false;lock(false);
    const modal=quick?$('dynamic-modal'):$('success-modal');
    modal?.classList.remove('active');modal?.setAttribute('aria-hidden','true');
    document.body.classList.remove('lock-scroll');document.body.style.overflow='';
    if(step>1)Object.assign(profile,loadProfile());
    restore();
  });
})();
