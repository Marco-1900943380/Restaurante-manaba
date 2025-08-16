/*
  RestaurantePro - app.js (separado)
  Single-file app logic moved a separado archivo JS
  Mantener junto a index.html y styles.css
*/

/* ---------- Utility helpers ---------- */
const uid = () => Math.random().toString(36).slice(2,9);
const money = (n, cur='USD') => {
  const fmt = new Intl.NumberFormat('es-ES', { style:'currency', currency: cur, maximumFractionDigits:2});
  return fmt.format(n);
}
const todayISO = (d=new Date()) => d.toISOString().slice(0,10);

/* ---------- App state & persistence ---------- */
const STORAGE_KEY = 'restaurantepro_v1';
let state = {
  settings: {name: 'Mi Restaurante', currency:'USD'},
  menu: [],
  inventory: [],
  tables: [],
  staff: [],
  orders: [],
};
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); updateUI(); }
function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){ try{ state = JSON.parse(raw); }catch(e){ console.error('load error',e);}
  } else { seedDemo(); saveState(); }
}

/* ---------- Demo seed data ---------- */
function seedDemo(){
  state.settings = {name:'Restaurante Pro', currency:'USD'};
  state.menu = [
    {id:uid(), name:'Pizza Margherita', price:8.5, stock:10, category:'Pizzas'},
    {id:uid(), name:'Ensalada César', price:5.0, stock:20, category:'Ensaladas'},
    {id:uid(), name:'Ceviche clásico', price:7.5, stock:8, category:'Entradas'},
    {id:uid(), name:'Papas fritas', price:3.0, stock:50, category:'Acompañamientos'},
    {id:uid(), name:'Limonada', price:1.8, stock:100, category:'Bebidas'},
  ];
  state.inventory = [
    {id:uid(), name:'Harina', qty:20, unit:'kg', min:5},
    {id:uid(), name:'Tomate', qty:12, unit:'kg', min:4},
    {id:uid(), name:'Papas', qty:30, unit:'kg', min:10},
  ];
  state.tables = Array.from({length:8}).map((_,i)=>({id:uid(), number:i+1, capacity:4, status:'free'}));
  state.staff = [
    {id:uid(), name:'Ana López', role:'mesero', phone:'099-111-222'},
    {id:uid(), name:'Carlos Ruiz', role:'cajero', phone:'099-222-333'},
  ];
  state.orders = [
    {id:uid(), tableId: state.tables[0].id, items:[{productId: state.menu[0].id, q:2, price:8.5}], status:'open', staffId: state.staff[0].id, createdAt:new Date().toISOString(), completedAt:null}
  ];
}

/* ---------- DOM helpers & references ---------- */
const views = [...document.querySelectorAll('.view')];
const navButtons = [...document.querySelectorAll('.nav button')];
const titleView = document.getElementById('titleView');
const subtitleView = document.getElementById('subtitleView');
const nowDate = document.getElementById('nowDate');
document.getElementById('nowDate').innerText = new Date().toLocaleString();
const badgeOrders = document.getElementById('badgeOrders');
const globalSearch = document.getElementById('globalSearch');

/* ---------- View navigation ---------- */
navButtons.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    navButtons.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const view = btn.dataset.view;
    showView(view);
  });
});
function showView(view){
  views.forEach(v=> v.style.display = v.id===view ? 'block' : 'none');
  titleView.innerText = ({dashboard:'Panel',orders:'Pedidos',menu:'Menú',inventory:'Inventario',tables:'Mesas',staff:'Personal',reports:'Reportes',settings:'Ajustes'})[view] || view;
  subtitleView.innerText = ({dashboard:'Resumen rápido',orders:'Gestiona pedidos',menu:'Gestiona platos',inventory:'Gestiona insumos',tables:'Diseña el plano',staff:'Gestiona el personal',reports:'Análisis y reportes',settings:'Configuración'})[view] || '';
  updateUI();
}

/* ---------- UI update: list rendering ---------- */
function updateUI(){
  // badge
  badgeOrders.innerText = state.orders.filter(o=>o.status==='open').length;

  // KPI calculations
  const today = todayISO();
  const salesToday = state.orders.filter(o => o.status==='done' && o.completedAt && o.completedAt.slice(0,10)===today)
    .reduce((s,o)=> s + o.items.reduce((si,it)=> si + it.price*it.q,0), 0);
  document.getElementById('kpiSales').innerText = money(salesToday, state.settings.currency);
  document.getElementById('kpiOrders').innerText = state.orders.filter(o=>o.status==='done' && o.completedAt && o.completedAt.slice(0,10)===today).length;
  document.getElementById('kpiTables').innerText = `${state.tables.filter(t=>t.status==='occupied').length} / ${state.tables.length}`;
  const crit = state.inventory.filter(i=> i.qty <= i.min).length;
  document.getElementById('kpiInventory').innerText = `${crit} ítems`;

  // latest orders
  const latest = [...state.orders].sort((a,b)=> new Date(b.createdAt)-new Date(a.createdAt)).slice(0,6);
  const latestOrders = document.getElementById('latestOrders'); latestOrders.innerHTML='';
  latest.forEach(o=>{
    const tr = document.createElement('div'); tr.style.display='flex'; tr.style.justifyContent='space-between'; tr.style.marginBottom='8px';
    const items = o.items.map(it=> {
      const m = state.menu.find(x=>x.id===it.productId); return `${m?m.name:'?'} x${it.q}`
    }).join(', ');
    const table = state.tables.find(t=>t.id===o.tableId);
    tr.innerHTML = `<div><strong>#${o.id.slice(-4)}</strong> <span class="muted-small">Mesa ${table?table.number:'-'}</span><div class="muted-small">${items}</div></div>
                    <div style="text-align:right"><div class="muted-small">${o.status}</div><div style="font-weight:700">${money(o.items.reduce((s,i)=>s+i.price*i.q,0), state.settings.currency)}</div></div>`;
    latestOrders.appendChild(tr);
  });

  // floormap (tables)
  const floormap = document.getElementById('floormap'); floormap.innerHTML='';
  state.tables.forEach(t=>{
    const el = document.createElement('div');
    el.className = `table-card ${t.status === 'occupied' ? 'occupied':'free'}`;
    el.dataset.id = t.id;
    el.innerHTML = `<div style="font-weight:700">Mesa ${t.number}</div><div class="muted-small">${t.capacity} pax</div>`;
    el.addEventListener('click', ()=> {
      document.querySelector('.nav button[data-view="orders"]').click();
      setTimeout(()=> {
        const tableSelect = document.getElementById('orderTableSelect');
        tableSelect.value = t.id;
      },50);
    });
    floormap.appendChild(el);
  });

  // orders table
  const ordersTbody = document.querySelector('#ordersTable tbody'); ordersTbody.innerHTML='';
  state.orders.forEach(o=>{
    const tr = document.createElement('tr');
    const table = state.tables.find(t=>t.id===o.tableId);
    const itemsDesc = o.items.map(it=> {
      const m = state.menu.find(x=>x.id===it.productId); return `${m?m.name:'?'} x${it.q}`
    }).join(', ');
    const total = o.items.reduce((s,i)=> s + i.price*i.q,0);
    tr.innerHTML = `<td>${o.id.slice(-6)}</td><td>${table?table.number:'-'}</td><td class="muted-small">${itemsDesc}</td><td>${money(total,state.settings.currency)}</td>
                    <td><span class="status ${o.status==='open'?'open':o.status==='done'?'done':'cancel'}">${o.status}</span></td>
                    <td>
                      <button class="btn ghost" data-action="view" data-id="${o.id}">Ver</button>
                      <button class="btn" data-action="toggle" data-id="${o.id}">${o.status==='open'?'Completar':'Reabrir'}</button>
                      <button class="btn ghost" data-action="cancel" data-id="${o.id}">Cancelar</button>
                    </td>`;
    ordersTbody.appendChild(tr);
  });

  // menu table
  const menuTbody = document.querySelector('#menuTable tbody'); menuTbody.innerHTML='';
  state.menu.forEach(m=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${m.name}</td><td>${money(m.price,state.settings.currency)}</td><td>${m.stock}</td><td>${m.category}</td>
                    <td>
                      <button class="btn ghost" data-action="edit-menu" data-id="${m.id}">Editar</button>
                      <button class="btn danger" data-action="del-menu" data-id="${m.id}" style="background:transparent;border:0;color:var(--danger)">🗑</button>
                    </td>`;
    menuTbody.appendChild(tr);
  });

  // inventory table
  const invTbody = document.querySelector('#inventoryTable tbody'); invTbody.innerHTML='';
  state.inventory.forEach(it=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${it.name}</td><td>${it.qty}</td><td>${it.unit}</td><td>${it.min}</td>
                    <td>
                      <button class="btn" data-action="add-stock" data-id="${it.id}">+</button>
                      <button class="btn ghost" data-action="edit-stock" data-id="${it.id}">Editar</button>
                      <button class="btn danger" data-action="del-stock" data-id="${it.id}" style="background:transparent;border:0;color:var(--danger)">🗑</button>
                    </td>`;
    invTbody.appendChild(tr);
  });

  // tables list
  const tablesList = document.getElementById('tablesList'); tablesList.innerHTML='';
  state.tables.forEach(t=>{
    const el = document.createElement('div');
    el.className = `table-card ${t.status==='occupied'?'occupied':'free'}`;
    el.innerHTML = `<div style="font-weight:700">Mesa ${t.number}</div><div class="muted-small">${t.capacity} pax</div>
      <div style="margin-top:8px;display:flex;gap:6px">
        <button class="btn ghost" data-action="toggle-table" data-id="${t.id}">${t.status==='occupied'?'Liberar':'Ocupar'}</button>
        <button class="btn danger" data-action="del-table" data-id="${t.id}" style="background:transparent;border:0;color:var(--danger)">🗑</button>
      </div>`;
    tablesList.appendChild(el);
  });

  // staff table
  const staffTbody = document.querySelector('#staffTable tbody'); staffTbody.innerHTML='';
  state.staff.forEach(s=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${s.name}</td><td>${s.role}</td><td>${s.phone}</td>
      <td>
        <button class="btn ghost" data-action="edit-staff" data-id="${s.id}">Editar</button>
        <button class="btn danger" data-action="del-staff" data-id="${s.id}" style="background:transparent;border:0;color:var(--danger)">🗑</button>
      </td>`;
    staffTbody.appendChild(tr);
  });

  // order form selects
  const orderTableSelect = document.getElementById('orderTableSelect'); orderTableSelect.innerHTML='';
  state.tables.forEach(t=> {
    const opt = document.createElement('option'); opt.value=t.id; opt.text = `Mesa ${t.number}`;
    orderTableSelect.appendChild(opt);
  });
  const orderStaffSelect = document.getElementById('orderStaffSelect'); orderStaffSelect.innerHTML='';
  state.staff.forEach(s=> {
    const opt = document.createElement('option'); opt.value=s.id; opt.text = `${s.name} (${s.role})`; orderStaffSelect.appendChild(opt);
  });
  const orderProductSelect = document.getElementById('orderProductSelect'); orderProductSelect.innerHTML='';
  state.menu.forEach(m=>{
    const opt = document.createElement('option'); opt.value=m.id; opt.text = `${m.name} - ${money(m.price, state.settings.currency)} (${m.stock})`;
    orderProductSelect.appendChild(opt);
  });

  // settings
  document.getElementById('settingName').value = state.settings.name;
  document.getElementById('settingCurrency').value = state.settings.currency;

  // simple sales chart
  drawSalesChart();
}

/* ---------- Event handlers: global ---------- */
document.getElementById('btnExport').addEventListener('click', ()=>{
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'restaurantepro_data.json'; a.click(); URL.revokeObjectURL(url);
});
document.getElementById('btnImport').addEventListener('click', ()=>{
  const input = document.createElement('input'); input.type='file'; input.accept='application/json';
  input.onchange = e => {
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try{
        const parsed = JSON.parse(ev.target.result);
        state = parsed; saveState(); alert('Datos importados');
      } catch(err){ alert('Archivo inválido'); }
    };
    reader.readAsText(file);
  };
  input.click();
});
document.getElementById('roleSelect').addEventListener('change', (e)=> {
  document.getElementById('currentUser').innerText = e.target.value;
});
globalSearch.addEventListener('keyup', (e)=>{
  const q = e.target.value.trim().toLowerCase();
  if(!q) { updateUI(); return; }
  document.querySelector('.nav button[data-view="dashboard"]').click();
  const results = state.menu.filter(m=> m.name.toLowerCase().includes(q));
  const latestOrders = document.getElementById('latestOrders'); latestOrders.innerHTML='';
  if(results.length){
    results.forEach(r=>{
      const el = document.createElement('div'); el.style.marginBottom='8px';
      el.innerHTML = `<div><strong>${r.name}</strong> — ${money(r.price,state.settings.currency)} <div class="muted-small">Stock: ${r.stock}</div></div>`;
      latestOrders.appendChild(el);
    });
  } else {
    latestOrders.innerHTML = '<div class="muted-small">No hay coincidencias</div>';
  }
});

/* ---------- Orders form logic ---------- */
let editingOrder = null;
let orderDraft = {items:[]};
function resetOrderForm(){
  editingOrder = null; orderDraft = {items:[]};
  document.querySelector('#orderItemsTable tbody').innerHTML = '';
  document.getElementById('orderTotal').innerText = money(0, state.settings.currency);
}
document.getElementById('btnNewOrder').addEventListener('click', ()=>{
  document.querySelector('.nav button[data-view="orders"]').click();
  resetOrderForm();
});
document.getElementById('btnAddItem').addEventListener('click', ()=>{
  const pid = document.getElementById('orderProductSelect').value;
  const qty = Number(document.getElementById('orderQty').value) || 1;
  const prod = state.menu.find(m=>m.id===pid);
  if(!prod) return alert('Producto no encontrado');
  if(prod.stock < qty) {
    if(!confirm('Stock insuficiente. Agregar de todos modos?')) return;
  }
  const exists = orderDraft.items.find(it=> it.productId===pid);
  if(exists) exists.q += qty; else orderDraft.items.push({productId:pid, q:qty, price:prod.price});
  renderOrderDraft();
});
function renderOrderDraft(){
  const tbody = document.querySelector('#orderItemsTable tbody'); tbody.innerHTML='';
  let total=0;
  orderDraft.items.forEach((it, idx)=>{
    const prod = state.menu.find(m=>m.id===it.productId);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${prod?prod.name:'?'}</td><td>${it.q}</td><td>${money(it.q*it.price, state.settings.currency)}</td>
      <td><button class="btn ghost" data-idx="${idx}" data-action="remove-draft">Quitar</button></td>`;
    tbody.appendChild(tr);
    total += it.q*it.price;
  });
  document.getElementById('orderTotal').innerText = money(total, state.settings.currency);
}
document.querySelector('#orderItemsTable tbody').addEventListener('click', (e)=>{
  if(e.target.dataset.action==='remove-draft'){
    const idx = Number(e.target.dataset.idx);
    orderDraft.items.splice(idx,1);
    renderOrderDraft();
  }
});
document.getElementById('btnClearOrder').addEventListener('click', resetOrderForm);
document.getElementById('btnSaveOrder').addEventListener('click', ()=>{
  const tableId = document.getElementById('orderTableSelect').value;
  const staffId = document.getElementById('orderStaffSelect').value;
  if(!orderDraft.items.length) return alert('Agrega al menos un item');
  if(!tableId) return alert('Selecciona una mesa');
  if(editingOrder){
    const ord = state.orders.find(o=>o.id===editingOrder);
    ord.items = orderDraft.items;
    ord.tableId = tableId;
    ord.staffId = staffId;
  } else {
    const newOrder = {id:uid(), tableId, items:orderDraft.items, status:'open', staffId, createdAt:new Date().toISOString(), completedAt:null};
    state.orders.push(newOrder);
  }
  orderDraft.items.forEach(it=>{
    const m = state.menu.find(x=>x.id===it.productId); if(m) m.stock = Math.max(0, m.stock - it.q);
  });
  const table = state.tables.find(t=>t.id===tableId); if(table) table.status='occupied';
  saveState(); resetOrderForm();
});

/* Orders table action handlers */
document.querySelector('#ordersTable tbody').addEventListener('click', (e)=>{
  const btn = e.target;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if(!action || !id) return;
  if(action==='view'){
    const ord = state.orders.find(o=>o.id===id);
    if(!ord) return;
    editingOrder = ord.id; orderDraft = { items: JSON.parse(JSON.stringify(ord.items)) };
    document.getElementById('orderTableSelect').value = ord.tableId || '';
    document.getElementById('orderStaffSelect').value = ord.staffId || '';
    renderOrderDraft();
  } else if(action==='toggle'){
    const ord = state.orders.find(o=>o.id===id);
    if(!ord) return;
    if(ord.status==='open'){
      ord.status = 'done'; ord.completedAt = new Date().toISOString();
      const t = state.tables.find(x=>x.id===ord.tableId); if(t) t.status='free';
    } else {
      ord.status = 'open'; ord.completedAt = null;
      const t = state.tables.find(x=>x.id===ord.tableId); if(t) t.status='occupied';
    }
    saveState();
  } else if(action==='cancel'){
    if(!confirm('Confirmar cancelar pedido?')) return;
    const idx = state.orders.findIndex(o=>o.id===id); if(idx>=0){ state.orders[idx].status='canceled'; saveState(); }
  }
});

/* ---------- Menu handlers ---------- */
document.getElementById('btnAddMenu').addEventListener('click', ()=>{
  document.getElementById('menuName').value=''; document.getElementById('menuPrice').value=''; document.getElementById('menuStock').value=''; document.getElementById('menuCategory').value='';
  editingMenu = null;
});
let editingMenu = null;
document.getElementById('btnSaveMenu').addEventListener('click', ()=>{
  const name = document.getElementById('menuName').value.trim();
  const price = Number(document.getElementById('menuPrice').value) || 0;
  const stock = Number(document.getElementById('menuStock').value) || 0;
  const category = document.getElementById('menuCategory').value.trim() || 'General';
  if(!name) return alert('Nombre requerido');
  if(editingMenu){
    const m = state.menu.find(x=>x.id===editingMenu);
    m.name=name; m.price=price; m.stock=stock; m.category=category;
  } else {
    state.menu.push({id:uid(), name, price, stock, category});
  }
  saveState(); document.getElementById('btnClearMenu').click();
});
document.getElementById('btnClearMenu').addEventListener('click', ()=>{ editingMenu=null; document.getElementById('menuName').value=''; document.getElementById('menuPrice').value=''; document.getElementById('menuStock').value=''; document.getElementById('menuCategory').value=''; });

document.querySelector('#menuTable tbody').addEventListener('click', (e)=>{
  const action = e.target.dataset.action; const id = e.target.dataset.id;
  if(action==='edit-menu'){
    const m = state.menu.find(x=>x.id===id); if(!m) return;
    editingMenu = m.id; document.getElementById('menuName').value = m.name; document.getElementById('menuPrice').value = m.price; document.getElementById('menuStock').value = m.stock; document.getElementById('menuCategory').value = m.category;
  } else if(action==='del-menu'){
    if(!confirm('Eliminar plato?')) return;
    state.menu = state.menu.filter(x=>x.id!==id); saveState();
  }
});

/* ---------- Inventory handlers ---------- */
document.getElementById('btnAddStock').addEventListener('click', ()=>{
  const name = prompt('Nombre del insumo:'); if(!name) return;
  const qty = Number(prompt('Cantidad inicial:', '0')) || 0;
  const unit = prompt('Unidad (kg, l, uds):','kg') || 'kg';
  const min = Number(prompt('Mínimo de seguridad:', '0')) || 0;
  state.inventory.push({id:uid(), name, qty, unit, min});
  saveState();
});
document.querySelector('#inventoryTable tbody').addEventListener('click',(e)=>{
  const id = e.target.dataset.id; const action = e.target.dataset.action;
  const item = state.inventory.find(x=>x.id===id);
  if(!item) return;
  if(action==='add-stock'){
    const q = Number(prompt('Añadir cantidad:', '1')) || 0;
    item.qty += q; saveState();
  } else if(action==='edit-stock'){
    const name = prompt('Nombre:', item.name); if(!name) return;
    const qty = Number(prompt('Cantidad:', item.qty)) || 0;
    const unit = prompt('Unidad:', item.unit) || item.unit;
    const min = Number(prompt('Min:', item.min)) || 0;
    item.name=name; item.qty=qty; item.unit=unit; item.min=min; saveState();
  } else if(action==='del-stock'){
    if(confirm('Eliminar insumo?')){ state.inventory = state.inventory.filter(x=>x.id!==id); saveState(); }
  }
});

/* ---------- Tables handlers ---------- */
document.getElementById('btnAddTable').addEventListener('click', ()=>{
  const number = Number(prompt('Número de mesa:', state.tables.length+1)) || state.tables.length+1;
  const cap = Number(prompt('Capacidad:', 4)) || 4;
  state.tables.push({id:uid(), number, capacity:cap, status:'free'}); saveState();
});
document.getElementById('tablesList').addEventListener('click', (e)=>{
  const action = e.target.dataset.action; const id = e.target.dataset.id;
  if(!action || !id) return;
  const t = state.tables.find(x=>x.id===id);
  if(action==='toggle-table'){
    t.status = t.status==='occupied' ? 'free' : 'occupied'; saveState();
  } else if(action==='del-table'){
    if(confirm('Eliminar mesa?')){ state.tables = state.tables.filter(x=>x.id!==id); saveState(); }
  }
});

/* ---------- Staff handlers ---------- */
document.getElementById('btnAddStaff').addEventListener('click', ()=>{ document.getElementById('staffName').value=''; document.getElementById('staffPhone').value=''; document.getElementById('staffRole').value='mesero'; });
let editingStaff = null;
document.getElementById('btnSaveStaff').addEventListener('click', ()=>{
  const name = document.getElementById('staffName').value.trim();
  const phone = document.getElementById('staffPhone').value.trim();
  const role = document.getElementById('staffRole').value;
  if(!name) return alert('Nombre requerido');
  if(editingStaff){
    const s = state.staff.find(x=>x.id===editingStaff); s.name=name; s.phone=phone; s.role=role;
  } else {
    state.staff.push({id:uid(), name, phone, role});
  }
  saveState(); document.getElementById('btnClearStaff').click();
});
document.getElementById('btnClearStaff').addEventListener('click', ()=>{ editingStaff=null; document.getElementById('staffName').value=''; document.getElementById('staffPhone').value=''; document.getElementById('staffRole').value='mesero'; });

document.querySelector('#staffTable tbody').addEventListener('click', (e)=>{
  const action = e.target.dataset.action; const id = e.target.dataset.id;
  if(action==='edit-staff'){ const s = state.staff.find(x=>x.id===id); if(!s) return; editingStaff = s.id; document.getElementById('staffName').value=s.name; document.getElementById('staffPhone').value=s.phone; document.getElementById('staffRole').value=s.role; }
  if(action==='del-staff'){ if(confirm('Eliminar miembro?')){ state.staff = state.staff.filter(x=>x.id!==id); saveState(); } }
});

/* ---------- Reports ---------- */
document.getElementById('btnGenReport').addEventListener('click', ()=>{
  const from = document.getElementById('reportFrom').value || '1970-01-01';
  const to = document.getElementById('reportTo').value || '9999-12-31';
  const orders = state.orders.filter(o=> o.status==='done' && o.completedAt && o.completedAt.slice(0,10) >= from && o.completedAt.slice(0,10) <= to);
  const total = orders.reduce((s,o)=> s + o.items.reduce((si,it)=> si + it.price*it.q,0), 0);
  const byProduct = {};
  orders.forEach(o=> o.items.forEach(it=> { byProduct[it.productId] = (byProduct[it.productId]||0) + it.q; }));
  const best = Object.entries(byProduct).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([pid,q])=> { const m = state.menu.find(x=>x.id===pid); return `${m?m.name:'?'} x${q}`; });
  const results = document.getElementById('reportResults');
  results.innerHTML = `<div class="muted-small">Pedidos: ${orders.length}</div><div style="font-weight:800;margin-top:6px">Total ventas: ${money(total,state.settings.currency)}</div>
    <div style="margin-top:8px"><strong>Top productos</strong><div class="muted-small">${best.join('<br>') || 'Ninguno'}</div></div>`;
  drawSalesChart(orders);
});

/* ---------- Simple sales chart (canvas) ---------- */
function drawSalesChart(ordersForChart = null){
  const canvas = document.getElementById('salesChart'); if(!canvas) return;
  const ctx = canvas.getContext('2d'); ctx.clearRect(0,0,canvas.width,canvas.height);
  const days = [];
  for(let i=6;i>=0;i--){ const d = new Date(); d.setDate(d.getDate()-i); days.push(todayISO(d)); }
  const sums = days.map(day => {
    const orders = (ordersForChart || state.orders).filter(o=> o.status==='done' && o.completedAt && o.completedAt.slice(0,10)===day);
    return orders.reduce((s,o)=> s + o.items.reduce((si,it)=> si + it.price*it.q,0), 0);
  });
  const w = canvas.width, h = canvas.height, pad = 20;
  const max = Math.max(...sums,1);
  const barW = (w - pad*2) / sums.length - 8;
  ctx.fillStyle = '#082131';
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<sums.length;i++){
    const x = pad + i*(barW+8);
    const bh = (sums[i]/max) * (h - pad*2);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(x, h-pad-bh, barW, bh);
    ctx.fillStyle = '#9fb4c9';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(days[i].slice(5), x, h-pad+12);
  }
}

/* ---------- Settings ---------- */
document.getElementById('btnSaveSettings').addEventListener('click', ()=>{
  state.settings.name = document.getElementById('settingName').value.trim() || state.settings.name;
  state.settings.currency = document.getElementById('settingCurrency').value.trim() || state.settings.currency;
  saveState(); alert('Ajustes guardados');
});
document.getElementById('btnResetData').addEventListener('click', ()=>{
  if(confirm('Resetear todos los datos a valores iniciales?')) { localStorage.removeItem(STORAGE_KEY); loadState(); saveState(); }
});

/* ---------- Init ---------- */
loadState();
showView('dashboard');
saveState();

/* ---------- Accessibility: keyboard shortcuts ---------- */
document.addEventListener('keydown', (e)=>{
  if(e.key==='/' && document.activeElement !== globalSearch){ e.preventDefault(); globalSearch.focus(); }
});
