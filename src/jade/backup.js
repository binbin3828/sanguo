import {previewBackup} from '../game/CampaignBackup.js';

export function downloadSave(filename,data){
  if(window.AndroidSaveFiles?.exportSave){
    window.AndroidSaveFiles.exportSave(filename,data);
    return false;
  }
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  return true;
}

export const backupTools=`<section class="rq-backups"><strong>换机备份</strong>
  <p>包含手动档、可用自动档、历代图鉴和统一纪事。单局可在上方分别导出。</p>
  <div><button data-action="export-backup">完整备份</button><button data-action="import-backup">恢复备份</button></div></section>`;

export function confirmBackup(app,text,safe,done){
  const plan=previewBackup(text);
  const dialog=document.createElement('dialog');
  dialog.className='rq-backups rq-backup-dialog';
  dialog.setAttribute('aria-labelledby','rq-backup-title');
  const rows=plan.entries.map(e=>{
    const title=(e.i<3?'存档 '+(e.i+1):'自动档')+' · '+safe(e.player)+' · '+e.year+' 年 '+e.month+' 月';
    if(e.conflict&&e.i<3)return '<label><input type="checkbox" value="'+e.i+'"><span>替换存档 '+(e.i+1)+' · '+safe(e.previous)+'<br>换为 '+safe(e.player)+' · '+e.year+' 年 '+e.month+' 月</span></label>';
    return '<p>'+title+'<b>'+(e.same?'已存在':e.conflict?'保留本机':'写入空位')+'</b></p>';
  }).join('');
  dialog.innerHTML='<h2 id="rq-backup-title">恢复换机备份</h2><small>'+safe(new Date(plan.savedAt).toLocaleString('zh-CN'))+'</small>'+
    '<section><p>图鉴新增 '+plan.addedPeople+' 人、'+plan.addedItems+' 件宝物，新增纪事 '+plan.addedRecords+' 卷。</p>'+
    '<p>只替换勾选的手动档。已有自动档时保留本机两代进度。重复纪事保留本机版本。</p>'+rows+'</section>'+
    '<output role="status"></output><div><button type="button" autofocus>取消</button><button type="button" data-restore>确认恢复</button></div>';
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.querySelector('[data-restore]').onclick=()=>{
    try{plan.restore([...dialog.querySelectorAll(':checked')].map(e=>Number(e.value)));}
    catch(error){
      dialog.querySelector('output').textContent=error.name==='QuotaExceededError'?'本机空间不足，未恢复。':error.message;
      return;
    }
    dialog.close();done();
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  app.append(dialog);dialog.showModal();
}
